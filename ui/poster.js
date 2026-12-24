import { grade } from './model.js'
import { sayings } from '../src/sayings.js'
import { language, format as interpolate } from './i18n.js'
import art from './flame.svg'

export const formats = {
  portrait: { height: 1350 },
  square: { height: 1080 },
  story: { height: 1920 },
}

// Draw from summary fields only, never from the DOM or the list of matched terms.
export async function drawPoster(
  canvas,
  {
    range,
    total,
    hits,
    strict,
    undated,
    demo,
    year,
    score,
    comparison,
    tokens,
    insultMessages,
    sayingId,
  },
  format,
  lang = 'zh-Hans',
) {
  const { t, n: number, pct: percent, compact } = language(lang)
  const fallbacks = {
    'zh-Hans': '"PingFang SC","Microsoft YaHei","Hiragino Sans GB","Noto Sans CJK SC"',
    'zh-Hant': '"PingFang TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC"',
    ko: '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR"',
    ja: '"Hiragino Sans","Yu Gothic","Noto Sans CJK JP"',
  }
  const height = formats[format].height
  canvas.width = 1080
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const ink = '#211e1b',
    paper = '#faf7ed',
    red = '#ef4524',
    yellow = '#ffce45'
  const square = format === 'square',
    story = format === 'story'
  function label(text, x, y, size, weight = 800, color = ink, align = 'center', max = 910) {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font =
      Math.min(900, Math.round(weight / 100) * 100) +
      ' ' +
      size +
      'px "Avenir Next","Helvetica Neue",' +
      (fallbacks[lang] || 'Arial') +
      ',"PingFang SC","Microsoft YaHei","Hiragino Sans GB","Apple SD Gothic Neo","Hiragino Sans","Noto Sans CJK SC",sans-serif'
    ctx.fillText(text, x, y, max)
  }
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const image = new Image()
  image.src = art
  await image.decode()
  rect(0, 0, 1080, height, paper)
  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.strokeRect(30, 30, 1020, height - 60)
  const top = story ? 60 : square ? 0 : 26
  const brand = lang.startsWith('zh') ? t.brand + ' MaDe' : t.brand
  rect(78, 99 + top, lang.startsWith('zh') ? 278 : 173, 20, yellow)
  label(brand, 80, 113 + top, 48, 900, ink, 'left', 300)
  label(
    year ? interpolate(t.annualTitle, { year }) : t.title,
    998,
    110 + top,
    41,
    800,
    ink,
    'right',
    608,
  )
  rect(80, 151 + top, 920, 4, ink)
  const issue = (demo ? t.demo + '  /  ' : '') + range + (undated ? ' · ' + t.includes : '')
  label(issue, 540, 202 + top, 28, 650, ink)
  // Use a split cover for square/portrait and a stacked cover on tall stories.
  const width = story ? 805 : square ? 514 : 570
  const x = story ? 540 : 285
  const base = story ? 1130 : square ? 440 : 539
  ctx.drawImage(
    image,
    story ? (1080 - width) / 2 : 1016 - width,
    story ? 314 : square ? 224 : 289,
    width,
    width * 0.62,
  )
  label(t.score, x, base - (story ? 224 : square ? 159 : 185), story ? 48 : 33)
  label(number(score), x, base, story ? 278 : square ? 194 : 225, 950, red, 'center', story ? 700 : 375)
  const badgeWidth = story ? 670 : 396
  const badgeY = base + (story ? 36 : 24)
  const badgeH = story ? 107 : square ? 67 : 84
  rect(x - badgeWidth / 2 + 5, badgeY + 6, badgeWidth, badgeH, ink)
  rect(x - badgeWidth / 2, badgeY, badgeWidth, badgeH, yellow)
  ctx.lineWidth = 4
  ctx.strokeRect(x - badgeWidth / 2, badgeY, badgeWidth, badgeH)
  label(
    t['rank' + grade(score)],
    x,
    badgeY + badgeH * 0.73,
    badgeH * 0.62,
    900,
    ink,
    'center',
    badgeWidth - 38,
  )
  const divider = story ? 1397 : square ? 624 : 777
  const summary = comparison
    ? interpolate(t.comparison, {
        pct: percent(comparison.lower, comparison.months),
        n: number(comparison.months),
      })
    : interpolate(t.outOf, { n: number(total), agent: t.ai }).replace(/，$/, '')
  label(summary, 540, divider - (square ? 26 : 41), square ? 30 : 36, 750)
  rect(80, divider, 920, 4, ink)
  const metrics = [
    [tokens === null ? t.unknown : compact(tokens), t.recorded],
    [number(insultMessages), t.insultCount],
    [percent(hits, total), t.rate],
  ]
  const depth = square ? 142 : 188
  metrics.forEach(([value, title], i) => {
    const center = 232 + i * 308
    label(value, center, divider + depth * 0.5, square ? 49 : 59, 900, ink, 'center', 273)
    label(title, center, divider + depth * 0.79, square ? 27 : 30, 550, ink, 'center', 277)
    if (i < 2) rect(center + 154, divider + 24, 2, depth - 48, ink)
  })
  rect(80, divider + depth, 920, 4, ink)
  const line = sayings[sayingId]
  const sentiment = score < 30 ? t.lowLine : score < 70 ? t.midLine : t.highLine
  const slogan = t.lead + (lang.startsWith('zh') ? '' : ' ') + t.hook.replaceAll('*', '')
  const middle = divider + depth
  const bottom = height - (square ? 60 : 75)
  const gap = bottom - middle
  const quotation = lang.startsWith('zh') ? '「' + line + '」' : '“' + line + '”'
  label(line ? quotation : slogan, 540, middle + gap * 0.35, square ? 40 : 49, 850)
  label(sentiment, 540, middle + gap * 0.67, square ? 39 : 47, 850, red)
  label(strict ? t.strict : t.allTypes, 80, bottom - 5, square ? 23 : 26, 500, ink, 'left', 595)
  label(
    t.hits + '  ' + number(hits) + ' / ' + number(total),
    1000,
    bottom - 5,
    square ? 23 : 26,
    650,
    ink,
    'right',
    307,
  )
}
