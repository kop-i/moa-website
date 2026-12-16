// uqr 0.1.3 (MIT, vendor/uqr-LICENSE.txt) · 그림을 요청할 때만 불러와 이 기기에서 QR을 그린다.
import { encode } from './vendor/uqr.mjs'
import { rotation, settingsLink } from './rotation.mjs'

// 현재 경기 설정으로 다시 계산한다. 이름이 들어갈 수 있는 화면 글자는 그림의 입력으로 사용하지 않는다.
export function cardData(settings) {
  const link = new URL(settingsLink(settings))
  link.searchParams.set('src', 'card')
  const { rounds, counts, consecutive } = rotation(settings)
  const rows = counts.map((played, i) => ({
    number: i + 1,
    marks: rounds.map((round, q) => round.keeper === i + 1 ? 'G' : round.rest.includes(i + 1) ? '–' : String(q + 1)),
    minutes: played * settings.minutes,
  }))
  return { link: link.href, rows, consecutive, absent: counts.filter(n => n === 0).length }
}

// 화면과 같은 순번을 쓴다. 30명·8쿼터까지 글씨를 줄이지 않고 세로로 확장한다.
export async function makeCard(settings, logo) {
  const { size, total, periods, minutes } = settings
  const { rows, link, absent, consecutive } = cardData(settings)
  const qr = encode(link, { ecc: 'M', border: 4 })
  const rowHeight = total <= 10 ? 92 : 76
  const tableTop = 330
  const tableEnd = tableTop + total * rowHeight
  const footer = tableEnd + (absent || consecutive ? 88 : 24)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = footer + 280
  const ctx = canvas.getContext('2d')
  const ink = '#0f172a'
  const mint = '#6ee7b7'
  const gold = '#fcd34d'
  const muted = '#cbd5e1'
  function box(x, y, width, height, color, radius = 0) {
    ctx.fillStyle = color
    if (!radius) return ctx.fillRect(x, y, width, height)
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, radius)
    ctx.fill()
  }
  function text(str, x, y, px, color = 'white', align = 'center', weight = 700) {
    ctx.font = weight + ' ' + px + 'px system-ui, -apple-system, sans-serif'
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(str, x, y)
  }
  box(0, 0, 1080, canvas.height, ink)
  if (logo?.naturalWidth) ctx.drawImage(logo, 44, 36, 76, 76)
  text('moa', logo?.naturalWidth ? 141 : 44, 71, 52, 'white', 'left')
  text(size + '인제  ' + total + '명 출전표', 1036, 72, 56, 'white', 'right')
  text(minutes + '분 × ' + periods + '쿼터', 48, 183, 44, mint, 'left')
  text('G  골키퍼', 505, 183, 38, gold)
  text('숫자  필드', 747, 183, 38, mint)
  text('–  휴식', 969, 183, 38, muted)
  const colWidth = 700 / periods
  const colX = n => 180 + colWidth * (n + .5)
  box(32, 250, 1016, 80, '#334155', 16)
  text('순번', 108, 290, 38)
  for (let q = 0; q < periods; q++) text(q + 1 + 'Q', colX(q), 290, 38)
  text('출전', 954, 290, 38)
  for (const [i, row] of rows.entries()) {
    const top = tableTop + rowHeight * i
    const y = top + rowHeight / 2
    if (i % 2 === 0) box(32, top, 1016, rowHeight, '#1e293b')
    if (i && i % 5 === 0) box(32, top - 1, 1016, 2, '#64748b')
    text(row.number + '번', 108, y, 42)
    for (const [q, mark] of row.marks.entries()) {
      const x = colX(q)
      if (mark === '–') {
        text('–', x, y, 48, muted)
      } else {
        const keeper = mark === 'G'
        box(x - 32, y - 28, 64, 56, keeper ? gold : '#064e3b', 14)
        text(mark, x, y, 40, keeper ? ink : mint)
      }
    }
    text(row.minutes + '분', 954, y, 40, row.minutes ? 'white' : gold)
  }
  if (absent || consecutive) {
    const notes = [absent && '출전 없는 선수 ' + absent + '명', consecutive && '두 쿼터 연속 휴식 있음']
    text(notes.filter(Boolean).join('   ·   '), 48, tableEnd + 44, 36, gold, 'left')
  }
  box(32, footer, 1016, 2, '#475569')
  text('번호는 명단에 적은 순서예요', 48, footer + 71, 44, 'white', 'left')
  text('QR로 이 교대표 열기', 48, footer + 142, 40, mint, 'left')
  text('앱에서 포지션까지  ·  ‘모아 축구’ 검색', 48, footer + 210, 36, muted, 'left', 600)
  const scale = Math.floor(228 / qr.size)
  const span = scale * qr.size
  const left = 1036 - span
  const top = footer + Math.floor((280 - span) / 2)
  box(left, top, span, span, 'white')
  qr.data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) box(left + x * scale, top + y * scale, scale, scale, 'black')
  }))
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('출전표 이미지를 만들지 못했습니다.')
  return blob
}
