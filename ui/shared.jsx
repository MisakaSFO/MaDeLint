import { marks } from './brands.js'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { language, locales, names, preferredLanguage } from './i18n.js'

const Locale = createContext(null)
export const useLocale = () => useContext(Locale)
export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem('madelint.lang')
      if (Object.hasOwn(locales, saved)) return saved
    } catch {
      /* Storage is optional in private windows. */
    }
    return preferredLanguage(navigator.languages?.length ? navigator.languages : [navigator.language])
  })
  const value = useMemo(() => ({ ...language(lang), setLang }), [lang])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = value.t.brand + ' · ' + value.t.title
  }, [value])
  return <Locale.Provider value={value}>{children}</Locale.Provider>
}

const icons = {
  scan: 'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20',
  shield: 'M4 5q3 0 8-3 5 3 8 3v6q0 6-8 11-8-5-8-11ZM8.5 11.5l2.3 2.3 4.7-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  refresh: 'M20 10a8 8 0 1 0-2 8m2-14v6h-6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  chevron: 'm6 9 6 6 6-6',
  check: 'm4 12 5 5L20 6',
  external: 'M5 19 19 5M6 5h13v13',
}
export function Icon({ name }) {
  return (
    <svg aria-hidden="true" className="icon" viewBox="0 0 24 24">
      <path d={icons[name]} />
    </svg>
  )
}

export function Agent({ name }) {
  const src = marks.get(name)
  return (
    <span className="rname" title={name}>
      {src ? (
        <img src={src} width="20" height="20" alt="" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3 4h18v13H8l-5 4Z"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span>{name}</span>
    </span>
  )
}

const languages = Object.keys(names)
function LanguagePicker() {
  const { lang, setLang, t } = useLocale()
  const [active, setActive] = useState(null)
  const open = active !== null
  const root = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setActive(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  useLayoutEffect(() => {
    if (open) document.getElementById('lang-' + active)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open])

  function choose(next) {
    setActive(null)
    trigger.current.focus({ preventScroll: true })
    setLang(next)
    try {
      localStorage.setItem('madelint.lang', next)
    } catch {
      /* In-memory selection still works. */
    }
  }

  function navigate(event) {
    const { key } = event
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return
    const index = languages.indexOf(active ?? lang)
    const at = (offset) => languages[(index + offset + languages.length) % languages.length]
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      setActive(open ? at(key === 'ArrowDown' ? 1 : -1) : lang)
    } else if (key === 'Home' || key === 'End') {
      setActive(key === 'Home' ? languages[0] : languages.at(-1))
    } else if (open && key === 'Escape') {
      setActive(null)
    } else if (key === 'Enter' || key === ' ') {
      if (!event.repeat) {
        if (open) choose(active)
        else setActive(lang)
      }
    } else if (key.length === 1) {
      const match = languages
        .map((_, i) => at(i + 1))
        .find((id) => names[id].toLowerCase().startsWith(key.toLowerCase()))
      if (!match) return
      setActive(match)
    } else return
    event.preventDefault()
  }

  return (
    <div className="language-picker" ref={root}>
      <button
        id="language"
        type="button"
        ref={trigger}
        role="combobox"
        aria-label={t.lang + ' · ' + names[lang]}
        aria-expanded={open}
        aria-controls="language-options"
        aria-activedescendant={open ? 'lang-' + active : undefined}
        onClick={() => {
          trigger.current.focus({ preventScroll: true })
          setActive(open ? null : lang)
        }}
        onKeyDown={navigate}
        onBlur={() => setActive(null)}
      >
        <Icon name="globe" />
        {names[lang]}
        <Icon name="chevron" />
      </button>
      <ul
        id="language-options"
        role="listbox"
        aria-label={t.lang}
        hidden={!open}
        onMouseDown={(event) => event.preventDefault()}
      >
        {languages.map((id) => (
          <li
            key={id}
            id={'lang-' + id}
            lang={id}
            role="option"
            aria-selected={id === lang}
            data-active={id === active}
            onPointerMove={(event) => {
              if (event.pointerType === 'mouse') setActive(id)
            }}
            onClick={() => choose(id)}
          >
            {names[id]}
            {id === lang && <Icon name="check" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Header({ children }) {
  const { lang, t } = useLocale()
  return (
    <header className="wrap bar">
      <div className="brand">
        <svg width="40" height="40" viewBox="0 0 42 42" aria-hidden="true">
          <path
            d="M21 2C25 12 8 10 13 22L6 16Q-4 33 14 38Q41 44 38 19L32 23Q33 7 21 2Z"
            stroke="#211e1b"
            fill="#ff542f"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M13 25l6 3m11-3-6 3" stroke="#211e1b" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
        {t.brand}
        {lang.startsWith('zh') && <span>MaDe</span>}
      </div>
      <LanguagePicker />
      <div className="actions">
        <span className="privacy">
          <Icon name="shield" />
          {t.local}
        </span>
        {children}
      </div>
    </header>
  )
}

export function Footer({ notice }) {
  const { t } = useLocale()
  return (
    <footer className="wrap">
      {notice ? (
        <span className="local">
          <Icon name="shield" />
          {notice}
        </span>
      ) : (
        <span>
          <strong>{t.brand}</strong> · {t.footer}
        </span>
      )}
      <span className="copyright">
        © {new Date().getFullYear()}{' '}
        <a href="https://github.com/MisakaSFO" target="_blank" rel="noopener noreferrer">
          MisakaSFO
          <Icon name="external" />
        </a>
      </span>
    </footer>
  )
}

export function Segments({ items, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="seg">
      {Object.entries(items).map(([id, name]) => (
        <button key={id} aria-pressed={id === value} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
  )
}
