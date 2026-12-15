export const sizes = [5, 6, 7, 8, 9, 10, 11]

const gameExamples = {
  futsal8: { size: 5, total: 8, periods: 4, minutes: 15, keepers: 1 },
  futsal10: { size: 6, total: 10, periods: 5, minutes: 12, keepers: 0 },
  soccer16: { size: 11, total: 16, periods: 4, minutes: 15, keepers: 2 },
}

export function presetSettings(team, minutes) {
  const example = Object.hasOwn(gameExamples, team) ? gameExamples[team] : gameExamples.futsal8
  return { ...example, minutes: minutes ?? example.minutes, offset: 0 }
}

// 인쇄본과 같은 순서로 시작한다. 숫자는 전담 골키퍼를 제외한 선수의 휴식 번호다.
const examples = {
  '5/8/1/4': [[6,7,8], [2,3,4], [5,7,8], [3,4,6]],
  '11/16/2/4': [[4,5,6,7], [3,8,9,10], [4,11,12,13], [3,14,15,16]],
}

export function parseNames(text) {
  const clean = text.trim()
  return clean.split(/[,\n\r\t，]/.test(clean) ? /[,\n\r\t，]+/ : /\s+/)
    .map(name => name.trim()).filter(Boolean)
}

function validRotation({ size, total, keepers, periods, offset }) {
  return [size, total, keepers, periods, offset].every(Number.isInteger) &&
    sizes.includes(size) && total >= size && total <= 30 && [0,1,2].includes(keepers) &&
    total - keepers >= (keepers ? size - 1 : size) && periods >= 2 && periods <= 8 &&
    offset >= 0 && offset < total - keepers
}

function validSettings(options) {
  return validRotation(options) && Number.isInteger(options.minutes) && options.minutes >= 1 && options.minutes <= 45
}

// 명단이나 기존 주소의 매개변수는 복사하지 않는다. 경기 설정은 서버에 전달되지 않는 조각에만 담는다.
export function settingsLink(options) {
  if (!validSettings(options)) throw new RangeError('경기 설정을 확인해 주세요.')
  const { size, total, periods, minutes, keepers, offset } = options
  return 'https://www.moaplay.co.kr/rotation.html?src=team#r1=' +
    [size, total, periods, minutes, keepers, offset].join('-')
}

export function readSettings(hash) {
  if (!/^#r1=\d{1,2}(-\d{1,2}){5}$/.test(hash)) return null
  const [size, total, periods, minutes, keepers, offset] = hash.slice(4).split('-').map(Number)
  const options = { size, total, periods, minutes, keepers, offset }
  return validSettings(options) ? options : null
}

// 선수 번호는 1부터 시작한다. keepers가 0이면 전원이 돌아가며 골키퍼를 맡는다.
export function rotation({ size, total, keepers, periods, offset = 0 }) {
  if (!validRotation({ size, total, keepers, periods, offset })) throw new RangeError('경기 설정을 확인해 주세요.')
  const poolSize = total - keepers
  const slots = keepers ? size - 1 : size

  const squad = Array.from({ length: total }, (_, i) => i + 1)
  const pool = squad.slice(keepers)
  const at = i => pool[(i + offset) % poolSize]
  const example = examples[[size, total, keepers, periods].join('/')]
  const counts = Array(total).fill(0)
  const keeperCounts = Array(total).fill(0)
  const rounds = []
  let consecutive = false

  for (let i = 0; i < periods; i++) {
    // 한 줄로 번호를 돌려 배정하면 출전 횟수 차이는 최대 1이다.
    // 두 쿼터의 자리가 전체 인원 이상일 때는 연속 휴식도 생기지 않는다.
    const bench = example?.[i].map(id => at(id - keepers - 1))
    const active = bench ? pool.filter(id => !bench.includes(id))
      : Array.from({ length: slots }, (_, j) => at(i * slots + j))
    const keeper = keepers ? 1 + (i % keepers) : active.reduce((best, id) =>
      keeperCounts[id - 1] < keeperCounts[best - 1] ? id : best)
    keeperCounts[keeper - 1]++
    const field = active.filter(id => id !== keeper).sort((a, b) => a - b)
    const rest = squad.filter(id => id !== keeper && !field.includes(id))
    if (i && rest.some(id => rounds[i - 1].rest.includes(id))) consecutive = true
    for (const id of [keeper, ...field]) counts[id - 1]++
    rounds.push({ keeper, field, rest })
  }
  return { rounds, counts, consecutive }
}

// 표에 표시한 실제 배정에서 읽는다. 이름이 들어간 문자열은 요약에 쓰지 않는다.
export function rotationSummary({ size, total, periods, minutes, keepers }, { rounds, counts }) {
  const { rest, keeper } = rounds[0]
  const first = !rest.length ? '1Q 전원 출전'
    : '1Q 휴식 ' + (rest.length <= 5 ? rest.join('·') + '번' : rest.length + '명')
  const bench = total === size ? '매 쿼터 전원이 뛰어요.' : '매 쿼터 ' + (total - size) + '명이 쉬어요.'
  const goal = [
    '출전 선수끼리 골키퍼를 맡아요.',
    '1번이 골키퍼로 ' + counts[0] * minutes + '분을 뛰어요.',
    '골키퍼 1번은 ' + counts[0] * minutes + '분, 2번은 ' + counts[1] * minutes + '분을 뛰어요.',
  ][keepers]

  const pool = counts.slice(keepers)
  const low = Math.min(...pool)
  const high = Math.max(...pool)
  const higher = pool.filter(n => n === high).length
  const duration = n => n + '쿼터(' + n * minutes + '분)'
  let play = (keepers ? '필드 선수 ' : '') + pool.length + '명'
  if (low === high) {
    play += ' 모두 ' + duration(high) + '씩 뛰어요.'
  } else {
    play += ' 중 ' + higher + '명은 ' + duration(high) + (low ? ', ' : ' 뛰고, ') +
      (pool.length - higher) + '명은 ' + (low ? duration(low) + ' 뛰어요.' : '출전하지 못해요.')
  }
  return {
    first, keeper: '골키퍼 ' + keeper + '번',
    title: size + '인제 · ' + total + '명이 ' + periods + '쿼터를 나누면',
    detail: [bench, goal, play].join(' '),
  }
}
