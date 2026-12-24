import { useMemo, useState } from 'react'
import { format } from './i18n.js'
import { summarize, addDays } from './model.js'
import { Trend, Ranking, Vocabulary, Coverage } from './Charts.jsx'
import { Score, ScoreGuide, Facts } from './Score.jsx'
import { Share } from './Share.jsx'
import { Header, Footer, Icon, useLocale } from './shared.jsx'
import art from './flame.svg'

function Summary({ result, hasHistory, agent }) {
  const { hits, total, range, count, agents, demo } = result
  const { t, n, pct } = useLocale()
  const [prefix, suffix] = t.outOf.split('{n}').map((s) => format(s, { agent: agent || t.ai }))
  const [before, after] = t.lit.split('{n}')
  return (
    <section className="hero">
      <div className="intro">
        <div className="issue">
          <span className="kicker">
            {result.year ? format(t.annualTitle, { year: result.year }) : t.title}
          </span>
          {demo && <small>{t.demo}</small>}
          <span id="range">{range}</span>
        </div>
        {total > 0 && <Score result={result} />}
        <div id="headline" aria-live="polite">
          {total > 0 && (
            <p>
              {prefix}
              <strong>{n(total)}</strong>
              {suffix}
            </p>
          )}
          {!total ? (
            <h1>{hasHistory ? t.noRange : t.empty}</h1>
          ) : !hits ? (
            <span>{t.none}</span>
          ) : (
            <span>
              {before}
              <b>{n(hits)}</b>
              {after}
            </span>
          )}
        </div>
        {total > 0 ? (
          <div id="summary">
            <span>
              {t.rate}
              <b>{pct(hits, total)}</b>
            </span>
            <span>
              {t.occurrences}
              <b>{n(count)}</b>
            </span>
            <span>
              {t.agents}
              <b>{n(agents.length)}</b>
            </span>
          </div>
        ) : (
          <p>{!hasHistory ? t.checkSources : t.adjust}</p>
        )}
      </div>
      <div id="art">
        <img src={art} alt={t.art} />
      </div>
    </section>
  )
}

function Filters({ agents, filters, setFilters, years }) {
  const { t, n } = useLocale()
  const bind = (name) => ({
    value: filters[name],
    onChange: (e) => setFilters({ ...filters, [name]: e.target.value }),
  })
  return (
    <section id="controls" aria-label={t.filters}>
      <div className="filters">
        <select aria-label={t.agent} {...bind('agent')}>
          <option value="">{t.allAgents}</option>
          {agents.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label={t.range} {...bind('period')}>
          <option value="all">{t.all}</option>
          {[7, 30, 90].map((days) => (
            <option key={days} value={days}>
              {format(t.last, { n: n(days) })}
            </option>
          ))}
          {years.map((y) => (
            <option key={y} value={'year:' + y}>
              {format(t.annualTitle, { year: y })}
            </option>
          ))}
          <option value="custom">{t.custom}</option>
        </select>
        {filters.period === 'custom' && (
          <div id="custom">
            <input aria-label={t.from} type="date" min="2000-01-01" max={filters.to} {...bind('from')} />{' '}
            – <input aria-label={t.to} type="date" min={filters.from} max="2100-12-31" {...bind('to')} />
          </div>
        )}
      </div>
      <label className="switch">
        <input
          type="checkbox"
          checked={filters.strict}
          onChange={(e) => setFilters({ ...filters, strict: e.target.checked })}
        />
        {t.strict}
      </label>
    </section>
  )
}

export function Dashboard({ report, onScan }) {
  const { t, n } = useLocale()
  const years = useMemo(
    () =>
      [...new Set(report.rows.filter((r) => r.d && r.d <= report.today).map((r) => r.d.slice(0, 4)))]
        .sort()
        .reverse(),
    [report],
  )
  const [filters, setFilters] = useState(() => ({
    agent: '',
    strict: false,
    period: years[0] === report.today.slice(0, 4) ? 'year:' + years[0] : 'all',
    from: addDays(report.today, -29),
    to: report.today,
  }))
  const result = useMemo(() => summarize(report, filters, t), [report, filters, t])
  const agents = report.coverage.filter((c) => c.total > 0).map((c) => c.name)
  return (
    <>
      <Header>
        <button onClick={onScan}>
          <Icon name="refresh" />
          {t.rescan}
        </button>
        <Share result={result} today={report.today} />
      </Header>
      <main className="wrap">
        <Summary result={result} hasHistory={!!agents.length} agent={filters.agent} />
        {!!agents.length && (
          <Filters years={years} agents={agents} filters={filters} setFilters={setFilters} />
        )}
        {result.invalid && <p className="note">{t.invalid}</p>}
        {result.undated > 0 && <p className="note">{format(t.undated, { n: n(result.undated) })}</p>}
        {result.total > 0 && <Facts result={result} />}
        {result.total > 0 && (
          <div id="panels">
            <Trend result={result} />
            <Ranking agents={result.agents} />
            <Vocabulary result={result} />
          </div>
        )}
        <ScoreGuide result={result} />
        <Coverage data={report.coverage} />
        <details>
          <summary>{t.read}</summary>
          <div className="about">
            <p>{t.counting}</p>
            <p>{t.severityHelp}</p>
            <p>{t.limits}</p>
            <p>{format(t.scanned, { date: report.today, zone: report.zone })}</p>
          </div>
        </details>
      </main>
      <Footer />
    </>
  )
}
