import { formats } from './lineup.mjs'

async function artwork(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

// 한 장에 담기는 정보는 현재 선발과 포메이션뿐이다. QR은 인원별 빈 연습판으로 연결한다.
export async function createCard(board, rows) {
  const [logo, code] = await Promise.all([
    artwork('images/icon-192.png'), artwork('images/lineup-' + board.id + '.svg')
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const text = (str, x, y, size, color, align = 'center', weight = 700, maxWidth = 1080) => {
    ctx.font = weight + ' ' + size + 'px system-ui, -apple-system, sans-serif'
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(str, x, y, maxWidth)
  }
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }
  const rounded = (x, y, width, height, radius, color) => {
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, radius)
    ctx.fillStyle = color
    ctx.fill()
  }
  rect(0, 0, 1080, 1350, '#0f172a')
  ctx.drawImage(logo, 40, 32, 80, 80)
  text('moa', 132, 70, 54, 'white', 'left')
  text(formats[board.id].title + ' 선발', 540, 70, 44, 'white')
  text(board.shape, 1028, 70, 52, '#6ee7b7', 'right')

  const top = 144
  const height = 978
  ctx.save()
  rounded(36, top, 1008, height, 32, '#074c40')
  ctx.clip()
  for (let i = 0; i < 12; i += 2) rect(36, top + i * height/12, 1008, height/12, '#0e5746')
  ctx.strokeStyle = '#d1fae580'
  ctx.lineWidth = 3
  ctx.strokeRect(68, top + 32, 944, height - 64)
  rect(68, top + height/2 - 1.5, 944, 3, '#d1fae580')
  for (const sign of [-1,1]) {
    const edge = sign === 1 ? top + 32 : top + height - 32
    ctx.strokeRect(274, edge, 532, sign * 134)
    ctx.strokeRect(436, edge, 208, sign * 52)
  }
  ctx.beginPath()
  ctx.arc(540, top + height/2, 100, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  const shirt = new Path2D('M-70 -34 L-24 -56 L-14 -46 L14 -46 L24 -56 L70 -34 L56 -1 L42 -8 L42 56 L-42 56 L-42 -8 L-56 -1 Z')
  // 다섯 줄 배치는 앞뒤 선수의 이름과 유니폼이 겹치지 않게 조금 줄인다.
  const scale = rows.length > 4 ? .9 : 1
  rows.forEach((row, r) => {
    const room = Math.min(218, 936 / row.length / scale - 10)
    const y = top + height - 32 - (height - 64) * (r + 0.5) / rows.length
    row.forEach(({number,label}, i) => {
      const x = 72 + 936 * (i + 0.5) / row.length
      ctx.save()
      ctx.translate(x, y - 32)
      ctx.scale(scale, scale)
      ctx.fillStyle = r === 0 ? '#fcd34d' : '#f8fafc'
      ctx.fill(shirt)
      text(String(number), 0, 5, 52, '#0f172a')
      ctx.font = '700 38px system-ui, -apple-system, sans-serif'
      const width = Math.min(room, Math.max(128, Math.ceil(ctx.measureText(label).width) + 36))
      rounded(-width/2, 68, width, 62, 16, '#0f172af2')
      text(label, 0, 99, 38, 'white', 'center', 700, width - 20)
      ctx.restore()
    })
  })
  text('우리 팀 라인업도 만들어 보세요', 52, 1207, 42, 'white', 'left')
  text('moaplay.co.kr/lineup.html', 52, 1274, 36, '#6ee7b7', 'left', 600)
  ctx.drawImage(code, 864, 1154, 164, 164)
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG를 만들 수 없습니다.')
  return blob
}
