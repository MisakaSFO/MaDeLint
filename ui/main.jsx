import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { Dashboard } from './Dashboard.jsx'
import { format } from './i18n.js'
import { Header, Footer, Agent, Icon, LanguageProvider, useLocale } from './shared.jsx'
import art from './flame.svg'
import './style.css'

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false, networkMode: 'always' },
    mutations: { retry: false, networkMode: 'always' },
  },
})
const key = ['local-report']
async function request(endpoint, method = 'GET') {
  const res = await fetch('./api/' + endpoint, {
    method,
    headers: { 'X-Madelint': 'local' },
    cache: 'no-store',
  })
  if (!res.ok) throw Error('Local request failed')
  return res.json()
}

function Landing({ state, onScan, disabled }) {
  const { t, n, lang } = useLocale()
  const [before, emphasis, after] = t.hook.split('*')
  const { demo, catalog } = state
  const highlights =
    lang === 'zh-Hans'
      ? ['DeepSeek Harness', 'WorkBuddy', 'GLM Code']
      : ['Gemini CLI', 'Copilot CLI', 'OpenCode']
  const featured = [...new Set(['Codex', 'Claude Code', 'Cursor', ...highlights, ...catalog])]
    .filter((name) => catalog.includes(name))
    .slice(0, 6)
  return (
    <>
      <Header>
        <button className="plain" onClick={() => document.getElementById('method').showModal()}>
          {t.method}
        </button>
      </Header>
      <main className="wrap landing">
        <section className="welcome">
          <div>
            <span className="kicker">{demo ? t.demo : t.title}</span>
            <h1>
              {t.lead}
              <br />
              {before}
              <em>{emphasis}</em>
              {after}
            </h1>
            <p>{demo ? t.sample : t.intro}</p>
            <button className="cta" disabled={disabled} onClick={onScan}>
              <Icon name="scan" />
              {demo ? t.demoScan : t.scan}
              <Icon name="arrow" />
            </button>
          </div>
          <img src={art} alt={t.art} />
        </section>
        {!demo && (
          <section className="scope">
            <h2>{t.scope}</h2>
            <div className="logos">
              {featured.map((name) => (
                <Agent key={name} name={name} />
              ))}
            </div>
            <details>
              <summary>{format(t.sources, { n: n(catalog.length) })}</summary>
              <div className="agent-list">
                {catalog.map((name) => (
                  <Agent key={name} name={name} />
                ))}
              </div>
            </details>
          </section>
        )}
      </main>
      <Footer notice={demo ? t.safe : t.privacy} />
      <dialog id="method" aria-labelledby="method-title">
        <div className="title">
          <h2 id="method-title">{t.method}</h2>
          <button
            className="close"
            aria-label={t.close}
            onClick={(e) => e.currentTarget.closest('dialog').close()}
          >
            ×
          </button>
        </div>
        <p>{t.lookup}</p>
        <p>{t.methodText}</p>
        <p>{t.limits}</p>
        <p>{t.memory}</p>
      </dialog>
    </>
  )
}

function Status({ progress, error, retry }) {
  const { t, n } = useLocale()
  return (
    <>
      <Header />
      <main className="wrap status" role="status" aria-live="polite">
        <img src={art} alt="" />
        {error ? (
          <>
            <h1>{error}</h1>
            <p>{t.verify}</p>
            <button onClick={retry} className="dark">
              {t.retry}
            </button>
          </>
        ) : (
          <>
            <h1>{t.scanning}</h1>
            {progress ? (
              <p>
                {progress.name} · {t.files} · {n(progress.done)} / {n(progress.total)}
              </p>
            ) : (
              <p>{t.finding}</p>
            )}
            <progress aria-label={t.progress} max={progress?.total} value={progress?.done} />
          </>
        )}
      </main>
      <Footer />
    </>
  )
}

function App() {
  const { t } = useLocale()
  const query = useQuery({
    queryKey: key,
    queryFn: () => request('report'),
    refetchInterval: (q) => (q.state.data?.status === 'scanning' && !q.state.error ? 600 : false),
    refetchIntervalInBackground: true,
  })
  const scan = useMutation({
    mutationFn: () => request('scan', 'POST'),
    onSuccess: (next) => client.setQueryData(key, next),
  })
  const state = query.data
  if (query.isError || scan.isError)
    return (
      <Status
        error={t.connection}
        retry={() => {
          scan.reset()
          query.refetch()
        }}
      />
    )
  if (!state)
    return (
      <>
        <Header />
        <p className="connecting" role="status">
          {t.connecting}
        </p>
        <Footer />
      </>
    )
  const onScan = () => scan.mutate()
  if (scan.isPending || state.status === 'scanning') return <Status progress={state.progress} />
  if (state.status === 'failed') return <Status error={t.failed} retry={onScan} />
  if (state.status === 'idle') return <Landing state={state} onScan={onScan} />
  return <Dashboard report={state.report} onScan={onScan} />
}

createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={client}>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </QueryClientProvider>,
)
