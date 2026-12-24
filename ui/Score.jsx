import { useState } from 'react'
import { useLocale } from './shared.jsx'
import { format } from './i18n.js'
import { bands, grade } from './model.js'

export function Score({ result }) {
  const { t, n, pct } = useLocale()
  const { score, comparison } = result
  return (
    <>
      <h1 className="made">
        <span className="points">
          <span>{t.score}</span>
          <strong>{n(score)}</strong>
          <small>/ 100</small>
        </span>
        <span className="badge">{t['rank' + grade(score)]}</span>
      </h1>
      {comparison && (
        <div className="relative">
          {format(t.comparison, {
            pct: pct(comparison.lower, comparison.months),
            n: n(comparison.months),
          })}
        </div>
      )}
    </>
  )
}

function Favorite({ item }) {
  const { t, n } = useLocale()
  const [line, setLine] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  async function reveal() {
    if (line) return setLine(null)
    setLoading(true)
    setError(false)
    try {
      const response = await fetch('./api/phrase/' + item.id, {
        method: 'GET',
        headers: { 'X-Madelint': 'local' },
        cache: 'no-store',
      })
      if (!response.ok) throw Error()
      setLine((await response.json()).line)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="favorite">
      <span>
        {t.favorite} <strong>× {n(item.count)}</strong>
      </span>
      <button className="plain" disabled={loading} onClick={reveal} aria-expanded={!!line}>
        {error ? t.retry : line ? t.hideLine : t.reveal}
      </button>
      {line && <q dir="auto">{line}</q>}
    </div>
  )
}

export function Facts({ result }) {
  const { t, n, compact } = useLocale()
  const { tokens, insultMessages, tokenSources, favorite } = result
  return (
    <div className="facts">
      <div>
        <span>{t.insultCount}</span>
        <b>{format(t.messages, { n: n(insultMessages) })}</b>
      </div>
      <div title={tokens === null ? t.unknown : n(tokens)}>
        <span>{t.recorded}</span>
        <b>{tokens === null ? t.unknown : compact(tokens)}</b>
      </div>
      {favorite && <Favorite key={favorite.id} item={favorite} />}
      <details>
        <summary>
          {t.recorded} · {tokens === null ? t.unknown : n(tokens)}
        </summary>
        <p>{t.tokenNote}</p>
        {[...tokenSources].map(([name, count]) => (
          <span key={name}>
            {name} <b>{n(count)}</b>
          </span>
        ))}
      </details>
    </div>
  )
}

export function ScoreGuide({ result }) {
  const { t, n } = useLocale()
  const {
    insults: [mild, medium, severe],
    profanity,
    score,
    total,
  } = result
  return (
    <details className="guide">
      <summary>{t.scoring}</summary>
      <div className="about">
        <p>{t.weights}</p>
        {total > 0 && (
          <p className="formula">
            {n(score)} ≈ max(0, 100 × [1 − ({n(profanity)} + 2 × {n(mild)} + 4 × {n(medium)} + 8 ×{' '}
            {n(severe)}) / ({n(total)} + 10)])
          </p>
        )}
      </div>
      <ol>
        {bands.map((min, i) => (
          <li key={min} aria-current={grade(score) === i ? 'true' : undefined}>
            <strong>{t['rank' + i]}</strong>
            {min}–{i ? bands[i - 1] - 1 : 100}
          </li>
        ))}
      </ol>
      <p className="caption">{t.localRank}</p>
    </details>
  )
}
