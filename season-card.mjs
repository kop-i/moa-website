// uqr 0.1.3 (MIT, vendor/uqr-LICENSE.txt) · 그림을 요청할 때만 불러와 이 기기에서 QR을 그린다.
import { encode } from './vendor/uqr.mjs'
import { closing } from './season.mjs'

// QR에는 팀 이름이나 고른 약속을 넣지 않는다. 팀원이 설치와 참여 방법을 보는 고정 주소다.
export const joinLink = 'https://www.moaplay.co.kr/team-guide.html?src=season'

// 띄어쓰기에서 먼저 줄을 나누고, 한 낱말이 폭보다 길면 글자 단위로 나눈다.
export function wrap(measure, text, width) {
  const rows = []
  let row = ''
  for (const word of text.split(' ')) {
    const next = row ? row + ' ' + word : word
    if (measure(next) <= width) {
      row = next
      continue
    }
    if (row) rows.push(row)
    row = ''
    for (const char of Array.from(word)) {
      if (row && measure(row + char) > width) {
        rows.push(row)
        row = ''
      }
      row += char
    }
  }
  if (row) rows.push(row)
  return rows
}

const W = 1080
const M = 64
const TEXT_X = 168
const ink = '#0f172a'
const mint = '#6ee7b7'
const gold = '#fcd34d'
const muted = '#cbd5e1'
const font = (px, weight = 700) => weight + ' ' + px + 'px system-ui, -apple-system, sans-serif'

// 인스타그램 4:5 비율(1080×1350)을 기본으로 하고, 글이 길면 아래로 늘린다.
export async function makeSeasonCard(notice, logo) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = 10
  let ctx = canvas.getContext('2d')
  const measure = style => str => {
    ctx.font = style
    return ctx.measureText(str).width
  }
  const [first, second] = notice.name ? [notice.name, notice.year + ' 시즌 약속'] : [notice.year + ' 시즌', '우리 팀 약속']
  const titleRows = wrap(measure(font(76, 800)), first, W - M * 2)
  const subRows = wrap(measure(font(64, 800)), second, W - M * 2)
  const itemRows = notice.items.map(item => wrap(measure(font(46)), item, W - TEXT_X - M))
  const closingRows = wrap(measure(font(42)), closing, W - M * 2)

  let y = 236
  const titleAt = titleRows.map((_, i) => y + i * 92)
  y = titleAt[titleAt.length - 1] + 92
  const subAt = subRows.map((_, i) => y + i * 80)
  y = subAt[subAt.length - 1] + 72
  const divider = y
  y += 72
  const itemAt = itemRows.map(rows => {
    const top = y
    y += rows.length * 64 + 34
    return top
  })
  y += 6
  const closingAt = closingRows.map((_, i) => y + i * 58)
  const footerHeight = notice.moa ? 300 : 120
  canvas.height = Math.max(1350, closingAt[closingAt.length - 1] + 64 + footerHeight)
  ctx = canvas.getContext('2d')
  const footer = canvas.height - footerHeight

  function text(str, x, at, px, color = 'white', align = 'left', weight = 700) {
    ctx.font = font(px, weight)
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(str, x, at)
  }
  function box(x, top, width, height, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, top, width, height)
  }

  box(0, 0, W, canvas.height, ink)
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.22)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(930, 30, 250, 0, Math.PI * 2)
  ctx.stroke()
  if (logo?.naturalWidth) ctx.drawImage(logo, M, 52, 76, 76)
  text('moa', logo?.naturalWidth ? M + 94 : M, 92, 52)
  text('새 시즌 공지', W - M, 92, 36, mint, 'right')

  titleRows.forEach((row, i) => text(row, M, titleAt[i], 76, 'white', 'left', 800))
  subRows.forEach((row, i) => text(row, M, subAt[i], 64, mint, 'left', 800))
  box(M, divider, W - M * 2, 2, '#334155')

  itemRows.forEach((rows, i) => {
    const top = itemAt[i]
    ctx.fillStyle = '#064e3b'
    ctx.beginPath()
    ctx.arc(M + 34, top, 32, 0, Math.PI * 2)
    ctx.fill()
    text(String(i + 1), M + 34, top + 1, 38, mint, 'center', 800)
    rows.forEach((row, r) => text(row, TEXT_X, top + r * 64, 46))
  })
  closingRows.forEach((row, i) => text(row, M, closingAt[i], 42, gold))

  box(M, footer, W - M * 2, 2, '#475569')
  if (notice.moa) {
    const qr = encode(joinLink, { ecc: 'M', border: 4 })
    const scale = Math.floor(228 / qr.size)
    const span = scale * qr.size
    const left = W - M - span
    const top = footer + Math.floor((footerHeight - span) / 2)
    text('팀원은 QR로 참여 방법을 봐요', M, footer + 92, 40, mint)
    text('moa · 축구·풋살 팀 운영', M, footer + 160, 36)
    text('‘모아 축구’ 검색', M, footer + 222, 32, muted, 'left', 600)
    box(left, top, span, span, 'white')
    qr.data.forEach((row, qy) => row.forEach((dark, qx) => {
      if (dark) box(left + qx * scale, top + qy * scale, scale, scale, 'black')
    }))
  } else {
    text('moa로 만든 팀 공지 · moaplay.co.kr', M, footer + 62, 32, muted, 'left', 600)
  }

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('공지 그림을 만들지 못했습니다.')
  return blob
}
