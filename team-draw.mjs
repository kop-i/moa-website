function parseList(raw, label) {
  const parts = String(raw).trim().split(/[\s,，]+/).filter(Boolean)
  if (!parts.length || parts.some(x => !/^\d{1,2}$/.test(x))) {
    throw new RangeError(label + '는 0~99 사이 숫자로 적고 공백이나 쉼표로 구분해 주세요.')
  }
  const values = parts.map(Number)
  const repeat = values.find((n,i) => values.indexOf(n) !== i)
  if (repeat !== undefined) throw new RangeError(label + '에 ' + repeat + '번이 두 번 이상 있어요.')
  return values
}

// 단체 대화방에서 붙여넣은 명단. 줄이나 쉼표가 없을 때만 띄어쓰기로 나누고, 앞에 붙은 순번과 글머리표는 뺀다.
const unseen = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g
function splitNames(raw) {
  const text = String(raw).normalize('NFC').replace(/\r\n?/g,'\n').trim()
  return text.split(/[\n,，\t]/.test(text) ? /[\n,，\t]+/ : /\s+/)
    .map(s => s.replace(unseen,'').trim().replace(/^(?:\d{1,3}\s*[.)]|[-*•·])\s*/,'').replace(/\s+/g,' '))
    .filter(Boolean)
}
const onlyNumbers = raw => String(raw).split(/[\s,，]+/).filter(Boolean).every(s => /^\d+$/.test(s))

function prepareNames(teams, roster, keepers) {
  const names = splitNames(roster)
  if (names.length < teams * 2 || names.length > 36) {
    throw new RangeError('지금 ' + names.length + '명이에요. ' + teams * 2 + '~36명으로 맞춰 주세요.')
  }
  const long = names.findIndex(name => [...name].length > 12)
  if (long !== -1) throw new RangeError((long+1) + '번째 이름을 12자 이내로 줄여 주세요.')
  const repeat = names.find((name,i) => names.indexOf(name) !== i)
  if (repeat !== undefined) throw new RangeError('‘' + repeat + '’ 이름이 두 번 이상 있어요. ‘' + repeat + 'A’처럼 구분해 주세요.')
  const whole = String(keepers).normalize('NFC').trim().replace(/\s+/g,' ')
  const wanted = !whole ? [] : names.includes(whole) ? [whole] : [...new Set(splitNames(keepers))]
  if (wanted.length > teams) throw new RangeError('골키퍼는 최대 ' + teams + '명까지 따로 나눌 수 있어요.')
  const outside = wanted.find(name => !names.includes(name))
  if (outside !== undefined) throw new RangeError('골키퍼 ‘' + outside + '’ 이름이 명단에 없어요.')
  // 추첨과 교환은 번호로 계산하고, 이름은 보여 줄 때만 붙인다.
  return { teams, players:names.map((_,i) => i+1), keepers:wanted.map(name => names.indexOf(name)+1), names }
}

export function prepare({teams, count, numbers, roster, keepers = ''}) {
  if (!/^[23]$/.test(String(teams))) throw new RangeError('두 팀 또는 세 팀을 선택해 주세요.')
  teams = Number(teams)
  if (roster !== undefined) {
    if (!onlyNumbers(roster) || !String(roster).trim()) return prepareNames(teams, roster, keepers)
    numbers = roster
  }
  const invalidCount = '참가자는 ' + teams * 2 + '~36명으로 맞춰 주세요.'
  let players
  if (numbers === undefined) {
    if (!/^\d{1,2}$/.test(String(count))) throw new RangeError(invalidCount)
    players = Array.from({length:Number(count)}, (_,i) => i+1)
  } else {
    players = parseList(numbers,'등번호')
  }
  if (players.length < teams * 2 || players.length > 36) throw new RangeError(invalidCount)
  const fixed = String(keepers).trim() ? parseList(keepers,'골키퍼 번호') : []
  if (fixed.length > teams) throw new RangeError('골키퍼는 최대 ' + teams + '명까지 따로 나눌 수 있어요.')
  const outside = fixed.find(k => !players.includes(k))
  if (outside !== undefined) throw new RangeError('골키퍼 ' + outside + '번이 참가 번호에 없어요.')
  return { teams, players, keepers:fixed }
}

function shuffle(values, rng) {
  const result = values.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i+1))
    const current = result[i]
    result[i] = result[j]
    result[j] = current
  }
  return result
}
const sorted = members => members.sort((a,b) => a - b)

export function draw({ teams, players, keepers }, rng = Math.random) {
  const groups = Array.from({length:teams}, () => [])
  // 남는 한두 자리와 골키퍼를 받을 팀은 각각 따로 추첨한다.
  const indexes = groups.map((_,i) => i)
  const extra = shuffle(indexes, rng).slice(0,players.length % teams)
  const order = shuffle(indexes, rng)
  keepers.forEach((player,i) => groups[order[i]].push(player))
  const rest = shuffle(players.filter(n => !keepers.includes(n)), rng)
  groups.forEach((team,i) => {
    const size = Math.floor(players.length / teams) + Number(extra.includes(i))
    while (team.length < size) team.push(rest.pop())
    sorted(team)
  })
  return groups
}

export function exchange(groups, keepers, first, second) {
  const one = groups.findIndex(team => team.includes(first))
  const two = groups.findIndex(team => team.includes(second))
  if (one < 0 || two < 0 || one === two) throw new RangeError('다른 팀 선수를 선택해 주세요.')
  const next = groups.map(team => sorted(team.map(n => n === first ? second : n === second ? first : n)))
  if (next.some(team => team.filter(n => keepers.includes(n)).length > 1)) {
    throw new RangeError('골키퍼 두 명이 한 팀에 모여요. 다른 선수를 선택해 주세요.')
  }
  return next
}

export const teamName = i => 'ABC'[i] + '팀'
export const labelOf = (n, names) => names ? names[n-1] : n + '번'
export function announcement(groups, keepers, names) {
  const lines = groups.map((team,i) => {
    const members = team.map(n => labelOf(n,names) + (keepers.includes(n) ? '(골키퍼)' : ''))
    return teamName(i) + ' (' + team.length + '명) · ' + members.join(', ')
  })
  return ['팀 편성 · ' + groups.flat().length + '명', ...lines].join('\n')
}
