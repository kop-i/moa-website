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

// 쿼터 수가 홀수면 1번은 골키퍼로만 평균보다 더 뛸 수 있다.
// 이미 받을 몫이 정해진 선수는 한 쿼터 더 뛸 순번에서 뺀다.
function fixedCount({ size, total, keepers, periods, keeperField }) {
  if (!keeperField || total >= 2 * size || size * periods % total === 0) return keepers
  return Math.ceil(periods / 2) > Math.floor(size * periods / total) ? 1 : 0
}

export function rotationSteps(options) {
  return options.total - fixedCount(options)
}

// 직전 순번만 기억한다. 명단과 경기 설정은 비교 상태에 복사하지 않는다.
export function nextOrder(settings) {
  const offset = (settings.offset + 1) % rotationSteps(settings)
  return { offset, alternate: settings.offset, restored: false }
}

export function toggleOrder({ offset, alternate, restored }) {
  if (alternate === undefined) return { offset }
  return { offset: alternate, alternate: offset, restored: !restored }
}

function validRotation(options) {
  const { size, total, keepers, periods, offset, keeperField = false } = options
  return [size, total, keepers, periods, offset].every(Number.isInteger) &&
    sizes.includes(size) && total >= size && total <= 30 && [0,1,2].includes(keepers) &&
    typeof keeperField === 'boolean' && (keeperField ? keepers === 2 : keepers !== 2 || total > size) &&
    periods >= 2 && periods <= 8 && offset >= 0 && offset < rotationSteps(options)
}

function validSettings(options) {
  return validRotation(options) && Number.isInteger(options.minutes) && options.minutes >= 1 && options.minutes <= 45
}

// 명단이나 기존 주소의 매개변수는 복사하지 않는다. 경기 설정은 서버에 전달되지 않는 조각에만 담는다.
export function settingsLink(options) {
  if (!validSettings(options)) throw new RangeError('경기 설정을 확인해 주세요.')
  const { size, total, periods, minutes, keepers, offset } = options
  return 'https://www.moaplay.co.kr/rotation.html?src=team#r1=' +
    [size, total, periods, minutes, keepers, offset].join('-') + (options.keeperField ? '-1' : '')
}

export function readSettings(hash) {
  if (!/^#r1=\d{1,2}(-\d{1,2}){5}(-1)?$/.test(hash)) return null
  const [size, total, periods, minutes, keepers, offset, pair] = hash.slice(4).split('-').map(Number)
  const options = { size, total, periods, minutes, keepers, offset }
  if (pair) options.keeperField = true
  return validSettings(options) ? options : null
}

function pairFields(options, squad) {
  const { size, periods, total, offset } = options
  const fixed = fixedCount(options)
  const queue = squad.slice(fixed + offset).concat(squad.slice(fixed, fixed + offset))
  const pool = queue.filter(id => id > 2)
  const turns = Math.floor(size * periods / total)
  const extra = size * periods % total
  const bonus = queue.slice(0, Math.max(0, extra - fixed))
  const target = id => turns + Number(extra > 0 && (id <= fixed || bonus.includes(id)))
  // 인원이 두 팀 이상이면 두 선수는 골키퍼만으로 자기 몫을 채운다.
  const first = total >= 2 * size ? 0 : target(1) - Math.ceil(periods / 2)
  const second = total >= 2 * size ? 0 : target(2) - Math.floor(periods / 2)
  let cursor = 0
  return Array.from({ length: periods }, (_, i) => {
    // 필드 겸임은 앞뒤부터 채워 연속한 두 쿼터의 필드 자리 부족을 피한다.
    const field = []
    if (i % 2 === 0 && i / 2 < second) field.push(2)
    if (i % 2 === 1 && (i - 1) / 2 >= Math.floor(periods / 2) - first) field.push(1)
    while (field.length < size - 1) field.push(pool[cursor++ % pool.length])
    return field
  })
}

// 선수 번호는 1부터 시작한다. keepers가 0이면 전원이 돌아가며 골키퍼를 맡는다.
export function rotation({ size, total, keepers, periods, offset = 0, keeperField = false }) {
  const options = { size, total, keepers, periods, offset, keeperField }
  if (!validRotation(options)) throw new RangeError('경기 설정을 확인해 주세요.')
  const poolSize = total - keepers
  const slots = keepers ? size - 1 : size

  const squad = Array.from({ length: total }, (_, i) => i + 1)
  const paired = keeperField ? pairFields(options, squad) : null
  const pool = squad.slice(keepers)
  const at = i => pool[(i + offset) % poolSize]
  const example = keeperField ? null : examples[[size, total, keepers, periods].join('/')]
  const counts = Array(total).fill(0)
  const keeperCounts = Array(total).fill(0)
  const rounds = []
  let consecutive = false

  for (let i = 0; i < periods; i++) {
    // 한 줄로 번호를 돌려 배정하면 출전 횟수 차이는 최대 1이다.
    // 두 쿼터의 자리가 전체 인원 이상일 때는 연속 휴식도 생기지 않는다.
    const bench = example?.[i].map(id => at(id - keepers - 1))
    const active = paired?.[i] ?? (bench ? pool.filter(id => !bench.includes(id))
      : Array.from({ length: slots }, (_, j) => at(i * slots + j)))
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

function pairSummary(rounds, counts, minutes) {
  const describe = id => {
    const goal = rounds.filter(r => r.keeper === id).length
    const field = counts[id - 1] - goal
    return '골키퍼 ' + goal + '쿼터' + (field ? ', 필드 ' + field + '쿼터' : '') +
      '로 총 ' + counts[id - 1] * minutes + '분'
  }
  const one = describe(1)
  const two = describe(2)
  return (one === two ? '1·2번은 각각 ' + one + '씩' : '1번은 ' + one + ', 2번은 ' + two) + ' 뛰어요.'
}

// 표에 표시한 실제 배정에서 읽는다. 이름이 들어간 문자열은 요약에 쓰지 않는다.
export function rotationSummary({ size, total, periods, minutes, keepers, keeperField }, { rounds, counts }) {
  const { rest, keeper } = rounds[0]
  const first = !rest.length ? '1Q 전원 출전'
    : '1Q 휴식 ' + (rest.length <= 5 ? rest.join('·') + '번' : rest.length + '명')
  const bench = total === size ? '매 쿼터 전원이 뛰어요.' : '매 쿼터 ' + (total - size) + '명이 쉬어요.'
  const goal = keeperField ? pairSummary(rounds, counts, minutes) : [
    '출전 선수끼리 골키퍼를 맡아요.',
    '1번이 골키퍼로 ' + counts[0] * minutes + '분을 뛰어요.',
    '골키퍼 1번은 ' + counts[0] * minutes + '분, 2번은 ' + counts[1] * minutes + '분을 뛰어요.',
  ][keepers]

  const pool = counts.slice(keepers)
  const low = Math.min(...pool)
  const high = Math.max(...pool)
  const higher = pool.filter(n => n === high).length
  const duration = n => n + '쿼터(' + n * minutes + '분)'
  let play = (keeperField ? '나머지 ' : keepers ? '필드 선수 ' : '') + pool.length + '명'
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
