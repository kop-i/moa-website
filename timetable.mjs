import { rotation, rotationSummary, settingsLink } from './rotation.mjs'

const pad = n => String(n).padStart(2, '0')
const clock = minute => pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60)

function interval(from, to) {
  const next = '다음 날 '
  if (from >= 1440) return next + clock(from) + '~' + clock(to)
  return clock(from) + '~' + (to >= 1440 ? next : '') + clock(to)
}

// 한 구장을 균등한 길이의 경기로 나눈다. 마지막 경기 뒤에는 중간 휴식이 없다.
export function timeSlots({ start, booking, periods, rest, prep, cleanup }) {
  if (typeof start !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) {
    throw new RangeError('대관 시작 시각을 확인해 주세요.')
  }
  if (!Number.isInteger(booking) || booking < 1 || booking > 360) {
    throw new RangeError('대관 시간은 1분부터 360분까지 정수로 입력해 주세요.')
  }
  if (!Number.isInteger(periods) || periods < 1 || periods > 12) {
    throw new RangeError('경기 수를 확인해 주세요.')
  }
  if (![rest, prep, cleanup].every(n => Number.isInteger(n) && n >= 0 && n <= 360)) {
    throw new RangeError('준비·휴식·정리 시간은 0분부터 360분까지 정수로 입력해 주세요.')
  }

  const [hour, minute] = start.split(':').map(Number)
  const begin = hour * 60 + minute
  const breaks = rest * (periods - 1)
  const minutes = Math.floor((booking - prep - cleanup - breaks) / periods)
  if (minutes < 1) {
    throw new RangeError('뛸 시간이 부족해요. 준비·휴식·정리 시간을 줄이거나 대관 시간을 늘려 보세요.')
  }
  const play = minutes * periods
  const finish = booking - prep - play - breaks
  const rounds = Array.from({ length: periods }, (_, i) => {
    const first = begin + prep + i * (minutes + rest)
    return interval(first, first + minutes)
  })
  return { minutes, play, breaks, finish, rounds, interval: interval(begin, begin + booking) }
}

export function timetable(options) {
  const { periods, rest, prep } = options
  if (!Number.isInteger(periods) || periods < 2 || periods > 8) {
    throw new RangeError('쿼터 수는 2개부터 8개까지 고를 수 있어요.')
  }
  const slots = timeSlots(options)
  const { minutes, rounds, finish, interval: range } = slots
  const heading = minutes + '분씩 ' + periods + '쿼터'
  const pause = rest ? '중간 휴식 ' + rest + '분씩' : '휴식 없음'
  const question = '몇 쿼터부터 뛸 수 있는지 알려 주세요.'
  const notice = [
    '[경기 시간표] ' + range,
    heading + ' · ' + pause,
    prep && '준비 ' + prep + '분',
    ...rounds.map((span, i) => (i + 1) + '쿼터 ' + span),
    finish && '정리 ' + finish + '분',
    question,
  ].filter(Boolean).join('\n')
  return { ...slots, notice, heading, question }
}

// 교대표의 기존 범위(1~45분)를 벗어나는 시간표도 공지로는 보낼 수 있다.
export function teamRotation({ minutes, rounds }, size, total) {
  if (minutes > 45) return null
  const settings = { size, total, minutes, periods: rounds.length, keepers: 0, offset: 0 }
  const url = new URL(settingsLink(settings))
  const summary = rotationSummary(settings, rotation(settings))
  return { href: url.pathname + url.search + url.hash, summary: summary.detail }
}
