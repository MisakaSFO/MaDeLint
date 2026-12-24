import { useMemo, useState, useEffect, useRef } from 'react'
import { getCoreRowModel, getSortedRowModel, useReactTable, flexRender } from '@tanstack/react-table'
import { Agent, Segments, useLocale } from './shared.jsx'
import { format } from './i18n.js'
import { series } from './model.js'

export function Trend({ result }) {
  const { t, n: number, pct: percent } = useLocale()
  const [mode, setMode] = useState('date')
  const [width, setWidth] = useState(580)
  const [hover, setHover] = useState(null)
  const parent = useRef(null)
  useEffect(() => {
    const element = parent.current
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(() => setWidth(Math.max(260, element.clientWidth)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const { list, unit, peak } = useMemo(() => series(result, mode === 'hour'), [result, mode])
  const step = Math.max(1, Math.ceil((peak?.hits || 0) / 4)),
    left = Math.max(width < 420 ? 29 : 42, number(step * 4).length * 7 + 10)
  const column = (width - left - 6) / (list.length || 1),
    bar = Math.min(44, column * 0.64)
  const hint = hover !== null && list[hover]
  return (
    <section className="plot">
      <div className="title">
        <h2>{t.trend}</h2>
        <Segments
          label={t.trend}
          value={mode}
          onChange={setMode}
          items={{ date: t.date, hour: t.hour }}
        />
      </div>
      <p className="caption">
        {t.matches} · {t[unit]}
        {peak?.hits > 0 && (
          <>
            　{t.peak} {peak.key} · {format(t.messages, { n: number(peak.hits) })}
          </>
        )}
      </p>
      <div id="chart" ref={parent}>
        {!list.length ? (
          <div className="empty">{t.noDate}</div>
        ) : (
          <svg viewBox={'0 0 ' + width + ' 225'} aria-label={t.matches} role="group">
            {[0, 1, 2, 3, 4].map((i) => {
              const y = 192 - i * 42
              return (
                <g key={i}>
                  <path
                    d={'M' + left + ' ' + y + 'H' + (width - 3)}
                    stroke={i ? '#d8d2c4' : '#736d61'}
                    strokeDasharray={i ? '3 4' : undefined}
                  />
                  <text x={left - 9} y={y + 4} textAnchor="end">
                    {number(i * step)}
                  </text>
                </g>
              )
            })}
            {list.map((b, i) => {
              const x = left + i * column,
                mid = x + column / 2,
                h = (b.hits * 42) / step
              return (
                <g
                  key={b.key}
                  tabIndex={0}
                  role="img"
                  aria-label={b.key + ' · ' + t.matches + ' ' + number(b.hits) + ' / ' + number(b.total)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                >
                  <rect
                    x={x}
                    y="9"
                    width={column}
                    height="186"
                    className="hoverbg"
                    fill="#ffe0ad"
                    opacity="0"
                  />
                  {h > 0 && (
                    <rect
                      x={mid - bar / 2}
                      y={192 - h}
                      width={bar}
                      height={h}
                      fill={b === peak ? '#ef4524' : '#ff8460'}
                      stroke="#211e1b"
                      strokeWidth={bar < 8 ? 0.7 : 1.5}
                      rx={Math.min(4, bar / 4, h / 2)}
                    />
                  )}
                  {b.hits > 0 && (column > 28 || b === peak) && (
                    <text
                      x={mid}
                      y={184 - h}
                      textAnchor="middle"
                      style={{ fill: '#211e1b', fontWeight: 800 }}
                    >
                      {number(b.hits)}
                    </text>
                  )}
                  {i % Math.ceil(51 / column) === 0 && mid < width - 14 && (
                    <text x={mid} y="215" textAnchor="middle">
                      {b.label}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {hint && (
          <div
            className="tip"
            style={{ left: Math.max(0, Math.min(width - 180, left + column * hover - 65)) }}
          >
            {hint.key} · {number(hint.hits)} / {number(hint.total)}
          </div>
        )}
      </div>
      {list.length > 0 && (
        <details className="sub">
          <summary>{t.detail}</summary>
          <div id="series">
            <table>
              <thead>
                <tr>
                  <th>{t[unit]}</th>
                  <th>{t.total}</th>
                  <th>{t.hits}</th>
                  <th>{t.rate}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.key}>
                    <td>{r.key}</td>
                    <td>{number(r.total)}</td>
                    <td>{number(r.hits)}</td>
                    <td>{percent(r.hits, r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

export function Ranking({ agents }) {
  const { t, n: number, pct: percent } = useLocale()
  const [sort, setSort] = useState('hits')
  const rate = sort === 'rate'
  const value = (r) => (rate ? r.hits / r.total : r.hits)
  const list = [...agents].sort((a, b) => value(b) - value(a) || b.total - a.total)
  return (
    <section>
      <div className="title">
        <h2>{t.ranking}</h2>
        <Segments
          label={t.rankBy}
          value={sort}
          onChange={setSort}
          items={{ hits: t.hits, rate: t.rate }}
        />
      </div>
      <p className="caption">
        {t.matches} {rate ? '÷' : '/'} {t.total}
      </p>
      <div id="ranking">
        {list.map((r, i) => (
          <div
            className="rline"
            key={r.key}
            title={
              r.key + ' · ' + number(r.hits) + ' / ' + number(r.total) + ' · ' + percent(r.hits, r.total)
            }
          >
            <span className="rnum">{String(i + 1).padStart(2, '0')}</span>
            <Agent name={r.key} />
            <div className="track">
              <i style={{ width: (value(r) / (value(list[0]) || 1)) * 100 + '%' }} />
            </div>
            <strong>{rate ? percent(r.hits, r.total) : number(r.hits) + ' / ' + number(r.total)}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

const colors = ['#f34e2d', '#ffcd48', '#2f7762', '#60594e']
export function Vocabulary({ result: { words, groups, count, insults, wordInfo } }) {
  const { t, n: number, pct: percent, levels, group } = useLocale()
  const [masked, setMasked] = useState(false)
  function label(term) {
    const info = wordInfo.get(term)
    const type = group(info.group)
    return info.rank ? type + ' · ' + levels[info.rank - 1] : type
  }
  return (
    <>
      <section>
        <div className="title">
          <h2>{t.phrases}</h2>
          {count > 0 && (
            <button className="plain" aria-pressed={masked} onClick={() => setMasked(!masked)}>
              {masked ? t.show : t.hide}
            </button>
          )}
        </div>
        <p className="caption">
          {t.unique} · {number(words.length)}　{t.occurrences} · {number(count)}
        </p>
        {count ? (
          <div id="terms">
            {words.map(([term, n]) => (
              <span className="term" key={term}>
                <span>{masked ? '•••' : term}</span> <b>× {number(n)}</b>
                <small>{label(term)}</small>
              </span>
            ))}
          </div>
        ) : (
          <div className="empty">{t.noWords}</div>
        )}
      </section>
      <section>
        <h2>{t.groups}</h2>
        <p className="caption">{t.byTerm}</p>
        {!count ? (
          <div className="empty">{t.noWords}</div>
        ) : (
          <>
            <div className="stack">
              {groups.map(([g, n], i) => (
                <i key={g} style={{ flex: n, background: colors[i % 4] }} />
              ))}
            </div>
            {groups.map(([g, n], i) => (
              <div className="group" key={g}>
                <i style={{ background: colors[i % 4] }} />
                {group(g)}
                <strong>{format(t.times, { n: number(n) })}</strong>
                <span>{percent(n, count)}</span>
              </div>
            ))}
            <div className="severity">
              <h3>{t.levels}</h3>
              <p className="caption">{t.highest}</p>
              <dl>
                {levels.map((level, i) => (
                  <div key={level}>
                    <dt>{level}</dt>
                    <dd>{format(t.messages, { n: number(insults[i]) })}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </>
        )}
      </section>
    </>
  )
}

function notes(c, t, n) {
  const items = []
  for (const [value, label] of [
    [c.errors, t.errors],
    [c.invalid, t.bad],
    [c.opaque, t.opaque],
    [c.recovered, t.recovered],
  ]) {
    if (value) items.push(label + ' × ' + n(value))
  }
  if (c.files && !c.total && !c.errors) items.push(t.noText)
  return items.join(' · ') || (c.total ? t.ok : t.missing)
}

export function Coverage({ data }) {
  const { t, n } = useLocale()
  const columns = useMemo(
    () => [
      { header: t.agent, accessorKey: 'name', cell: (info) => <Agent name={info.getValue()} /> },
      { header: t.checked, accessorKey: 'files', cell: (info) => n(info.getValue()) },
      { header: t.total, accessorKey: 'total', cell: (info) => n(info.getValue()) },
      {
        header: t.status,
        id: 'notes',
        cell: (info) => notes(info.row.original, t, n),
        enableSorting: false,
      },
    ],
    [t, n],
  )
  const [sorting, setSorting] = useState([{ id: 'total', desc: true }])
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const sources = data.filter((r) => r.total).length
  const issues = data.filter((r) => r.errors || r.invalid || r.opaque || (r.files && !r.total)).length
  return (
    <details open={!sources || undefined}>
      <summary>
        {t.coverage}{' '}
        <small>
          {t.available} · {n(sources)}
          {issues > 0 && '　' + t.warnings + ' · ' + n(issues)}
        </small>
      </summary>
      <p className="caption">{t.coverageHint}</p>
      <div id="coverage">
        <table>
          <thead>
            {table.getHeaderGroups().map((row) => (
              <tr key={row.id}>
                {row.headers.map((h) => {
                  const order = h.column.getIsSorted()
                  return (
                    <th
                      key={h.id}
                      aria-sort={order ? (order === 'desc' ? 'descending' : 'ascending') : undefined}
                    >
                      {h.column.getCanSort() ? (
                        <button onClick={h.column.getToggleSortingHandler()}>
                          {h.column.columnDef.header}
                          {order === 'desc' ? ' ↓' : order === 'asc' ? ' ↑' : ' ↕'}
                        </button>
                      ) : (
                        h.column.columnDef.header
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
