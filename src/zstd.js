import { zstdDecompressSync } from 'node:zlib'

// A DSH log appends independent Zstandard frames. Some Node versions end a
// decompression stream after the first frame. Find each boundary by reading the
// headers (RFC 8878 §3.1), never by searching for magic bytes inside a payload.
const maxFrame = 128 * 1024 * 1024
function frameSize(data) {
  if (data.length < 8) return 0
  const magic = data.readUInt32LE()
  if (magic >>> 4 === 0x184d2a5) return 8 + data.readUInt32LE(4)
  if (magic !== 0xfd2fb528) throw Error('Invalid Zstandard magic')
  const descriptor = data[4]
  const single = Boolean(descriptor & 32)
  const dict = [0, 1, 2, 4][descriptor & 3]
  const sizeField = [single ? 1 : 0, 2, 4, 8][descriptor >>> 6]
  let offset = 5 + Number(!single) + dict + sizeField
  while (offset + 3 <= data.length) {
    const block = data.readUIntLE(offset, 3)
    const type = (block >>> 1) & 3
    if (type === 3) throw Error('Reserved Zstandard block')
    offset += 3 + (type === 1 ? 1 : block >>> 3)
    if (block & 1) return offset + (descriptor & 4 ? 4 : 0)
  }
  return 0
}

export function frameReader(invalid) {
  return async function* decompress(source) {
    let buffer = Buffer.alloc(0)
    let pending = 0
    for await (const chunk of source) {
      // Grow geometrically so a large frame spanning many reads is copied only O(n) bytes.
      if (pending + chunk.length > buffer.length) {
        const next = Buffer.allocUnsafe(Math.max(buffer.length * 2, pending + chunk.length))
        buffer.copy(next, 0, 0, pending)
        buffer = next
      }
      chunk.copy(buffer, pending)
      let data = buffer.subarray(0, pending + chunk.length)
      while (data.length) {
        const size = frameSize(data)
        if (size > maxFrame || (!size && data.length > maxFrame))
          throw Error('Oversized Zstandard frame')
        if (!size || size > data.length) break
        if (data.readUInt32LE() === 0xfd2fb528)
          yield zstdDecompressSync(data.subarray(0, size), { maxOutputLength: maxFrame })
        data = data.subarray(size)
      }
      pending = data.length
      if (pending && data.byteOffset !== buffer.byteOffset) data.copy(buffer, 0)
    }
    // A session may be open while the final frame is still being written.
    if (pending) invalid()
  }
}
