import simplified from './locales/zh-Hans.json' with { type: 'json' }
import traditional from './locales/zh-Hant.json' with { type: 'json' }
import en from './locales/en.json' with { type: 'json' }
import ko from './locales/ko.json' with { type: 'json' }
import es from './locales/es.json' with { type: 'json' }
import ja from './locales/ja.json' with { type: 'json' }
import de from './locales/de.json' with { type: 'json' }
import ru from './locales/ru.json' with { type: 'json' }
import tr from './locales/tr.json' with { type: 'json' }

export const locales = { 'zh-Hans': simplified, 'zh-Hant': traditional, en, ko, es, ja, de, ru, tr }
export const names = {
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
  en: 'English',
  ko: '한국어',
  es: 'Español',
  ja: '日本語',
  de: 'Deutsch',
  ru: 'Русский',
  tr: 'Türkçe',
}
export function preferredLanguage(languages) {
  for (const code of languages) {
    const [base, ...tags] = code.toLowerCase().split(/[-_]/)
    if (base === 'zh') {
      if (tags.includes('hans')) return 'zh-Hans'
      return tags.some((x) => ['hant', 'tw', 'hk', 'mo'].includes(x)) ? 'zh-Hant' : 'zh-Hans'
    }
    if (Object.hasOwn(locales, base)) return base
  }
  return 'en'
}

export function format(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => values[key])
}

export function language(lang = 'zh-Hans') {
  const t = locales[lang]
  const digits = new Intl.NumberFormat(lang)
  const rate = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 })
  const pct = (a, b) => (!b ? '—' : a && a / b < 0.0001 ? '<' + rate.format(0.0001) : rate.format(a / b))
  const groups = new Map([
    ['骂人', t.insult],
    ['粗口', t.profanity],
    ['吐槽', t.complaint],
    ['自定义', t.own],
  ])
  return {
    lang,
    t,
    n: digits.format,
    pct,
    levels: [t.mild, t.medium, t.severe],
    compact: new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).format,
    group: (key) => groups.get(key) ?? key,
  }
}
