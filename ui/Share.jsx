import { useEffect, useRef, useState } from 'react'
import { drawPoster, formats } from './poster.js'
import { Icon, Segments, useLocale } from './shared.jsx'
import { sayings } from '../src/sayings.js'
import { shareData } from './model.js'

function Preview({ result, format, today, withSaying }) {
  const { t, lang } = useLocale()
  const canvas = useRef(null)
  const [blob, setBlob] = useState(null)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    const el = canvas.current
    drawPoster(el, shareData(result, withSaying), format, lang)
      .then(() =>
        el.toBlob((file) => {
          if (!active) return
          if (file) setBlob(file)
          else setNotice(t.imageError)
        }, 'image/png'),
      )
      .catch(() => {
        if (active) setNotice(t.imageError)
      })
    return () => {
      active = false
    }
  }, [result, format, lang, t, withSaying])

  const name = 'MaDe-' + (result.year ?? today) + '-' + lang + '-' + format + '.png'
  const file = blob && typeof File !== 'undefined' ? new File([blob], name, { type: 'image/png' }) : null
  const canShare = file && navigator.canShare?.({ files: [file] })
  function save() {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  async function share() {
    try {
      if (canShare) await navigator.share({ files: [file] })
      else {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setNotice(t.copied)
      }
    } catch (e) {
      if (e.name !== 'AbortError') setNotice(t.shareError)
    }
  }
  return (
    <>
      <canvas ref={canvas} width="1080" height={formats[format].height} aria-label={t.poster} />
      <p role="status">{notice || '1080 × ' + formats[format].height + ' · ' + t.safe}</p>
      <div className="save-actions">
        {(canShare || (navigator.clipboard?.write && window.ClipboardItem)) && (
          <button disabled={!blob} onClick={share}>
            <Icon name={canShare ? 'arrow' : 'copy'} />
            {canShare ? t.share : t.copy}
          </button>
        )}
        <button className="dark" disabled={!blob} onClick={save}>
          <Icon name="download" />
          {t.save}
        </button>
      </div>
    </>
  )
}

export function Share({ result, today }) {
  const { t, lang } = useLocale()
  const [open, setOpen] = useState(false)
  const [withSaying, setWithSaying] = useState(false)
  const preset = sayings[result.favorite?.publicId]
  const [format, setFormat] = useState('portrait')
  const ref = useRef(null)
  return (
    <>
      <button
        className="dark"
        disabled={!result.total}
        onClick={() => {
          setWithSaying(false)
          setOpen(true)
          ref.current.showModal()
        }}
      >
        <Icon name="download" />
        {t.export}
      </button>
      <dialog ref={ref} id="poster" aria-labelledby="poster-title" onClose={() => setOpen(false)}>
        <div className="title">
          <h2 id="poster-title">{t.poster}</h2>
          <button className="close" aria-label={t.close} onClick={() => ref.current.close()}>
            ×
          </button>
        </div>
        <Segments
          label={t.size}
          value={format}
          onChange={setFormat}
          items={Object.fromEntries(Object.keys(formats).map((k) => [k, t[k]]))}
        />
        {open && preset && (
          <label className="quote-option">
            <input
              type="checkbox"
              checked={withSaying}
              onChange={(e) => setWithSaying(e.target.checked)}
            />
            {t.addQuote}
          </label>
        )}
        {open && (
          <Preview
            key={lang + format + withSaying}
            format={format}
            result={result}
            today={today}
            withSaying={withSaying}
          />
        )}
      </dialog>
    </>
  )
}
