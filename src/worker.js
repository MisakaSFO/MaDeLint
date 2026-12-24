import { parentPort, workerData } from 'node:worker_threads'
import { runReport } from './report.js'

const progress = (info) => parentPort.postMessage({ status: 'scanning', progress: info })
try {
  const privatePhrases = new Map()
  const report = await runReport({ ...workerData, privatePhrases }, progress)
  parentPort.postMessage({ status: 'ready', report, privatePhrases })
} catch {
  // Paths and error details can contain private information.
  parentPort.postMessage({ status: 'failed' })
}
