import { sizes } from './rotation.mjs'
import { timetablePlay } from './starter-links.mjs'
import { timetable, teamRotation } from './timetable.mjs'

const el = id => document.getElementById(id)
const text = (id, value) => { el(id).textContent = value }
const number = id => {
  const value = el(id).value.trim()
  return /^\d{1,3}$/.test(value) ? Number(value) : NaN
}
function choices(id, values, suffix, value) {
  el(id).replaceChildren(...values.map(v => new Option(v + suffix, v)))
  el(id).value = value
}
function totals(total) {
  const size = number('size')
  choices('total', Array.from({ length: 31 - size }, (_, i) => size + i), '명', Math.max(size, total))
}

let plan
let revision = 0

function showRotation() {
  const link = el('open-rotation')
  const view = teamRotation(plan, number('size'), number('total'))
  link.hidden = !view
  el('crew-settings').hidden = !view
  if (view) {
    text('share', view.summary)
    link.setAttribute('href', view.href)
  } else {
    link.removeAttribute('href')
    text('share', '교대표는 한 쿼터에 45분까지 지원해요. 쿼터 수를 늘려 보세요.')
  }
}

// HTML 너비 비율은 입력한 시간만 반영한다. 공지의 분 단위 숫자가 기준이다.
function drawStrip({ prep, rest }) {
  const pieces = []
  const piece = (duration, type) => {
    if (!duration) return
    const segment = document.createElement('span')
    segment.className = type
    segment.style.flexGrow = duration
    pieces.push(segment)
  }
  piece(prep, 'buffer')
  plan.rounds.forEach((_, i) => {
    if (i) piece(rest, 'pause')
    piece(plan.minutes, 'play')
  })
  piece(plan.finish, 'buffer')
  el('strip').replaceChildren(...pieces)
}

function update() {
  revision++
  text('feedback', '')
  el('plain').value = ''
  el('fallback').hidden = true
  const start = el('start').value
  const booking = number('booking')
  const periods = number('periods')
  const rest = number('rest')
  const prep = number('prep')
  const cleanup = number('cleanup')
  text('reserved', Number.isFinite(prep + cleanup) ? '· ' + (prep + cleanup) + '분' : '· 입력 확인')
  try {
    plan = timetable({ start, booking, periods, rest, prep, cleanup })
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    plan = null
    el('jump').hidden = true
    if (!(prep <= 360 && cleanup <= 360) || prep + cleanup >= booking) el('buffer').open = true
    text('warning', error.message)
    el('result').hidden = el('crew').hidden = true
    el('open-rotation').removeAttribute('href')
    return
  }
  text('warning', '')
  el('jump').hidden = false
  drawStrip({ prep, rest })
  text('headline', plan.heading)
  text('interval', plan.interval)
  text('summary', [
    prep && '준비 ' + prep + '분',
    '경기 ' + plan.play + '분',
    rest ? '휴식 ' + rest + '분 × ' + (periods - 1) + '회' : '휴식 없음',
    plan.finish && '정리 ' + plan.finish + '분',
  ].filter(Boolean).join(' · '))
  el('times').replaceChildren(...plan.rounds.map((span, i) => {
    const item = document.createElement('li')
    const label = document.createElement('strong')
    label.textContent = (i + 1) + '쿼터'
    const time = document.createElement('span')
    time.textContent = span
    item.append(label, time)
    return item
  }))
  text('question', plan.question)
  showRotation()
  el('result').hidden = el('crew').hidden = false
}

async function copy() {
  if (!plan) return
  const { notice } = plan
  const current = ++revision
  text('feedback', '')
  el('fallback').hidden = true
  try {
    await navigator.clipboard.writeText(notice)
    if (current === revision) text('feedback', '시간표와 참석 안내를 복사했어요.')
  } catch {
    if (current !== revision) return
    text('feedback', '자동 복사가 막혀 있어요. 아래 공지를 직접 복사하세요.')
    el('plain').value = notice
    el('fallback').hidden = false
    el('plain').focus()
    el('plain').select()
  }
}

choices('periods', [2, 3, 4, 5, 6, 7, 8], '쿼터', 5)
choices('size', sizes, '인제', 6)
totals(10)
el('settings').addEventListener('input', () => {
  el('sample').textContent = '마지막 쿼터 뒤에는 쉬는 시간을 빼지 않아요.'
  update()
})
el('size').addEventListener('change', () => {
  totals(number('total'))
  showRotation()
})
el('total').addEventListener('change', showRotation)
el('copy').addEventListener('click', copy)
el('jump').href = '#result'
text('jump', '공지 보기')
update()
el('builder').hidden = false
el('example').hidden = true

const play = el('play')
if (play) play.href = timetablePlay(location.search, play.href)
