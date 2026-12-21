import { parseNames, presetSettings, readSettings, rotation, nextOrder, toggleOrder, rotationSummary, settingsLink, sizes } from './rotation.mjs'

const byId = id => document.getElementById(id)
const label = (id, message) => { byId(id).textContent = message }
const el = (tag, text, style) => {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (style) node.className = style
  return node
}
const number = id => Number(byId(id).value)
function choices(id, values, suffix, selected) {
  byId(id).replaceChildren(...values.map(n => new Option(n + suffix, String(n))))
  byId(id).value = String(selected)
}
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i)
const query = new URLSearchParams(location.search)
const source = query.get('src')
const fromCard = source === 'card' && query.getAll('src').length === 1
if (['facebook', 'instagram', 'threads', 'home', 'community', 'directory', 'social', 'team', 'video', 'formation', 'lineup', 'blog'].includes(source) ||
    (fromCard && readSettings(location.hash))) {
  const play = new URL(byId('play').href)
  play.searchParams.set('referrer', 'utm_source=moa_' + source + '&utm_medium=referral&utm_campaign=rotation')
  byId('play').href = play.href
}

let cardVersion = 0
let cardUrl
let cardFile
function closeCard() {
  cardVersion++
  if (cardUrl) URL.revokeObjectURL(cardUrl)
  cardUrl = undefined
  cardFile = undefined
  byId('card-image').removeAttribute('src')
  byId('card-save').removeAttribute('href')
  byId('card-save').removeAttribute('download')
  byId('card-panel').hidden = true
  byId('card-share').hidden = true
  byId('make-card').setAttribute('aria-expanded', 'false')
  label('card-label', '번호로 출전표 그림 만들기')
  label('card-status', '')
}

byId('make-card').addEventListener('click', async () => {
  if (cardUrl) return closeCard()
  const current = ++cardVersion
  const game = matchSettings()
  byId('make-card').disabled = true
  label('card-status', '그림을 만들고 있어요.')
  try {
    const { makeCard } = await import('./rotation-card.mjs')
    if (current !== cardVersion) return
    const blob = await makeCard(game, document.querySelector('.brand img'))
    if (current !== cardVersion) return
    const name = 'moa-' + game.size + '-' + game.total + '-' + game.periods + 'Q.png'
    cardUrl = URL.createObjectURL(blob)
    byId('card-image').src = cardUrl
    byId('card-save').href = cardUrl
    byId('card-save').download = name
    if (navigator.share && navigator.canShare && window.File) {
      try {
        const file = new File([blob], name, { type: 'image/png' })
        if (navigator.canShare({ files: [file] })) {
          cardFile = file
          byId('card-share').hidden = false
        }
      } catch {
        // 파일 공유를 지원하지 않는 기기에서도 저장은 유지한다.
      }
    }
    byId('card-panel').hidden = false
    byId('make-card').setAttribute('aria-expanded', 'true')
    label('card-label', '그림 닫기')
    label('card-status', '')
    byId('card-save').focus()
  } catch {
    if (current === cardVersion) {
      closeCard()
      byId('make-card').disabled = false
      label('card-status', '그림을 만들지 못했어요. 위에서 이름 없는 교대표 링크를 복사해 주세요.')
    }
  } finally {
    if (current === cardVersion) byId('make-card').disabled = false
  }
})
byId('card-share').addEventListener('click', async () => {
  if (!cardFile) return
  const current = cardVersion
  label('card-status', '')
  try {
    await navigator.share({ files: [cardFile] })
  } catch (error) {
    if (current === cardVersion && error?.name !== 'AbortError') {
      label('card-status', '공유 창을 열지 못했어요. PNG를 저장해 직접 보내 주세요.')
    }
  }
})

let order = { offset: 0 }
let copyText = ''
let revision = 0
choices('size', sizes, '인제', 5)
choices('periods', range(2, 8), '쿼터', 4)
choices('minutes', range(1, 45), '분', 15)

function updateTotal(total) {
  const size = number('size')
  choices('total', range(size, 30), '명', Math.max(size, total))
  const two = byId('keepers').querySelector('option[value="2"]')
  two.disabled = number('total') === size
  if (two.disabled && number('keepers') === 2) byId('keepers').value = '1'
}

const presets = document.querySelectorAll('button[data-preset]')
// 시간은 직접 선택하거나 링크에서 받은 뒤에만 예시를 바꿔도 유지한다.
let selectedMinutes
function applySettings(settings) {
  byId('size').value = String(settings.size)
  updateTotal(settings.total)
  for (const key of ['periods', 'minutes']) byId(key).value = String(settings[key])
  byId('keepers').value = settings.keeperField ? 'pair' : String(settings.keepers)
  show({ offset: settings.offset })
}

function matchSettings() {
  const keeperField = byId('keepers').value === 'pair'
  return {
    size: number('size'), total: number('total'), periods: number('periods'),
    minutes: number('minutes'), keepers: keeperField ? 2 : number('keepers'), keeperField, offset: order.offset,
  }
}

// 설정이나 명단을 바꾸면 비교를 끝내고 현재 순번만 유지한다.
function show(next = { offset: order.offset }) {
  order = next
  const comparing = order.alternate !== undefined
  byId('compare').hidden = !comparing
  label('compare', order.restored ? '바꾼 표 다시 보기' : '직전 표로 되돌리기')
  revision++
  byId('received').hidden = true
  label('feedback', '')
  byId('fallback').hidden = true
  byId('plain').value = ''
  const settings = matchSettings()
  const { size, total, periods, minutes, keepers, keeperField } = settings
  const names = parseNames(byId('names').value)
  const validNames = names.length === 0 || names.length === total
  const canMatch = names.length >= size && names.length <= 30 && !validNames
  byId('match').disabled = !canMatch
  byId('clear').disabled = !byId('names').value
  label('name-status', validNames ? '' : '명단은 ' + names.length + '명, 설정은 ' + total + '명이에요. ' +
    (canMatch ? '명단에 맞추기를 누르거나 이름 수를 바꿔 주세요.' : '우리 팀 명단을 ' + size + '명부터 30명까지 입력해 주세요.') +
    ' 지금은 번호로만 보여요.')
  closeCard()
  byId('make-card').disabled = !validNames
  byId('copy').disabled = !validNames
  byId('share-settings').disabled = !validNames
  byId('print').disabled = !validNames
  byId('rotate').disabled = total === size && keepers !== 0
  for (const button of presets) {
    const choice = presetSettings(button.dataset.preset, selectedMinutes)
    const active = size === choice.size && total === choice.total && periods === choice.periods &&
      !keeperField && keepers === choice.keepers && minutes === choice.minutes && !order.offset
    button.setAttribute('aria-pressed', String(active))
  }
  const mode = keeperField ? '1·2번 필드 겸임' : ['골키퍼 교대', '1번 골키퍼', '1·2번 골키퍼'][keepers]
  label('format', periods + '쿼터 · ' + minutes + '분 · ' + mode)
  label('rules', keeperField ? '1·2번이 골문을 번갈아 맡아요. 출전 시간을 맞추기 위해 필요할 때 두 선수도 필드에 배정해요.' : [
    '출전 선수 중 골키퍼를 맡은 횟수가 적은 사람부터 골라요.',
    '1번은 매 쿼터 골키퍼로 뛰어요. 나머지 선수가 필드 자리를 나눠요.',
    '두 골키퍼는 골문을 맡지 않을 때 쉬어요. 필드에도 나가려면 ‘1·2번 교대, 필드도 뛰기’를 고르세요.',
  ][keepers])

  const result = rotation(settings)
  const { rounds, counts, consecutive } = result
  byId('pair-time').hidden = !comparing || !keeperField
  label('pair-time', keeperField && comparing
    ? '현재 표 · 1번 ' + counts[0] * minutes + '분 · 2번 ' + counts[1] * minutes + '분' : '')
  const overview = rotationSummary(settings, result)
  label('first-rest', overview.first)
  label('first-keeper', overview.keeper)
  label('examples-title', overview.title)
  label('distribution', overview.detail)
  const participant = id => validNames && names[id - 1] ? id + '번 ' + names[id - 1] : id + '번'
  const config = size + '인제 · 우리 팀 ' + total + '명 · ' + periods + '쿼터'
  label('total-time', '총 ' + periods * minutes + '분')
  label('summary', size + '인제 · ' + total + '명 · ' + periods + '쿼터 × ' + minutes + '분')
  const warnings = []
  if (consecutive) warnings.push('인원이 많아 두 쿼터 연속 쉬는 선수가 있어요.')
  const absent = counts.filter(n => !n).length
  if (absent) warnings.push(absent + '명이 한 번도 뛰지 못해요. 쿼터를 늘리거나 경기 중에 교체해 주세요.')
  label('warning', warnings.join(' '))

  const onlyGoal = keeperField && counts[0] + counts[1] === periods
  const lines = [config + ' · 쿼터당 ' + minutes + '분', ...warnings]
  if (keeperField) lines.push(onlyGoal ? '1·2번은 골키퍼로만 뛰어요.' : '1·2번이 번갈아 골키퍼를 맡고, 필드에 나가는 쿼터도 표시했어요.')
  byId('rounds').replaceChildren(...rounds.map(({ keeper, field, rest }, i) => {
    const row = el('li')
    const q = el('strong', i + 1 + 'Q')
    const group = el('div', undefined, 'bench')
    for (const id of rest) group.append(el('span', participant(id)))
    if (!rest.length) group.append(el('span', '전원 출전'))
    const goal = '골키퍼 ' + participant(keeper)
    const gk = el('span', goal, 'keeper')
    const partner = keeperField && field.find(id => id <= 2)
    const also = partner ? participant(partner) + ' 필드 출전' : ''
    if (also) gk.append(el('br'), also)
    row.append(q, group, gk)
    lines.push((i + 1) + 'Q　' + goal + (also ? ' / ' + also : '') + ' / ' +
      (rest.length ? '휴식 ' + rest.map(participant).join(', ') : '전원 출전'))
    return row
  }))
  copyText = lines.join('\n')
  label('copy-hint', validNames ?
    (names.length ? '입력한 이름이 함께 복사돼요. 공유할 대화방을 확인해 주세요.' : keeperField ? '두 골키퍼의 역할과 쉬는 선수 번호를 복사해요.' : '골키퍼와 쉬는 선수 번호만 복사돼요.') :
    '명단 인원을 맞추면 복사하거나 인쇄할 수 있어요.')

  const pool = keeperField ? counts : counts.slice(keepers)
  const low = Math.min(...pool)
  const high = Math.max(...pool)
  const span = low === high ? low + '쿼터씩' : low + '~' + high + '쿼터씩'
  label('range', (onlyGoal ? '이 순서에서 1·2번은 골키퍼로만 뛰어요. ' : '') + (keepers && !keeperField ? '필드 선수 ' : '선수 ') + pool.length + '명이 ' + span + ' 뛰어요.' +
    (consecutive || total === size ? '' : ' 연속으로 쉬는 선수는 없어요.'))
  byId('counts').replaceChildren(...counts.map((count, i) => {
    const row = el('div', undefined, 'player')
    const id = i + 1
    const dots = el('span', undefined, 'marks')
    const roles = []
    for (const [index, round] of rounds.entries()) {
      const role = round.keeper === id ? '골키퍼' : round.rest.includes(id) ? '휴식' : keeperField ? '필드 출전' : '출전'
      const dot = el('span', role === '골키퍼' ? 'G' : role === '휴식' ? '–' : index + 1,
        role === '골키퍼' ? 'goal' : role === '휴식' ? 'off' : 'on')
      dot.setAttribute('aria-hidden', 'true')
      dots.append(dot)
      roles.push(index + 1 + '쿼터 ' + role)
    }
    dots.append(el('span', roles.join(', '), 'sr'))
    row.append(el('span', participant(id)), dots, el('strong', count * minutes + '분'))
    return row
  }))
  byId('counts').prepend(el('p', '왼쪽부터 1쿼터 순서예요. 숫자는 필드 출전, G는 골키퍼, –는 휴식이에요.', 'hint'))
}

for (const button of presets) {
  button.addEventListener('click', () => applySettings(presetSettings(button.dataset.preset, selectedMinutes)))
}
for (const id of ['size', 'total', 'keepers', 'periods', 'minutes']) {
  byId(id).addEventListener('change', () => {
    if (id === 'size' || id === 'total') updateTotal(number('total'))
    if (id === 'minutes') selectedMinutes = number('minutes')
    show({ offset: id === 'minutes' ? order.offset : 0 })
  })
}
byId('rotate').addEventListener('click', () => {
  const settings = matchSettings()
  show(nextOrder(settings))
  label('feedback', '순서를 한 칸 바꿨어요. ' + (settings.keeperField ? '1·2번의 골키퍼 순서는 그대로예요.' :
    settings.keepers ? '전담 골키퍼는 그대로예요.' : '골키퍼도 함께 바뀌어요.'))
})
byId('compare').addEventListener('click', () => {
  if (order.alternate === undefined) return
  show(toggleOrder(order))
  label('feedback', order.restored ? '직전 표로 되돌렸어요.' : '바꾼 표를 다시 보여 드려요.')
})
byId('names').addEventListener('input', () => show())
byId('match').addEventListener('click', () => {
  updateTotal(parseNames(byId('names').value).length)
  show({ offset: 0 })
  byId('result').focus()
})
byId('clear').addEventListener('click', () => {
  byId('names').value = ''
  show()
  byId('names').focus()
})
async function copy(text, message) {
  const before = ++revision
  label('feedback', '')
  byId('fallback').hidden = true
  byId('plain').value = ''
  try {
    await navigator.clipboard.writeText(text)
    if (revision === before) label('feedback', message)
  } catch {
    if (revision !== before) return
    byId('fallback').hidden = false
    byId('plain').value = text
    byId('plain').focus()
    byId('plain').select()
    label('feedback', '자동 복사가 막혀 있어요. 아래에서 직접 복사해 주세요.')
  }
}
byId('copy').addEventListener('click', () =>
  copy(copyText, '교대표를 복사했어요. 팀 대화방에 붙여넣으세요.'))
byId('share-settings').addEventListener('click', () =>
  copy(settingsLink(matchSettings()), '이름을 뺀 링크를 복사했어요. 같은 교대 순서를 선수 번호로 볼 수 있어요.'))
byId('print').addEventListener('click', () => window.print())
byId('more').open = matchMedia('(min-width: 721px)').matches

function loadShared(initial) {
  const settings = readSettings(location.hash)
  let notice
  if (!settings) {
    if (initial) applySettings(presetSettings(query.get('team')))
    if (!location.hash.startsWith('#r1=') && !(initial && (source === 'team' || source === 'card'))) return
    notice = initial
      ? '받은 설정을 읽지 못해 예시를 보여 드려요. 공유하기 전에 경기 설정을 다시 선택해 주세요.'
      : '받은 설정을 읽지 못해 지금 보던 교대표를 유지했어요.'
    if (initial) {
      for (const id of ['copy', 'share-settings', 'make-card', 'print']) byId(id).disabled = true
      label('copy-hint', '받은 교대표가 아닌 예시예요. 경기 설정부터 선택해 주세요.')
    }
  } else if (byId('names').value) {
    notice = '입력한 명단을 보호하려고 현재 설정을 유지했어요. 받은 링크는 새 탭에서 열어 주세요.'
  } else {
    selectedMinutes = settings.minutes
    applySettings(settings)
    notice = source === 'lineup'
      ? '고른 인원으로 열었어요. 쿼터당 시간과 골키퍼는 아래에서 바꿀 수 있어요.'
      : source === 'blog'
        ? '블로그 글의 예시로 열었어요. 인원과 쿼터 수를 바꿔 보세요.'
        : '공유받은 교대표예요. 선수 이름은 빼고 번호만 가져왔어요.'
  }
  byId('received').classList.toggle('missing', !settings)
  label('received', notice)
  byId('received').hidden = false
}
loadShared(true)
window.addEventListener('hashchange', () => loadShared(false))
byId('show-result').addEventListener('click', () => {
  const target = byId('result')
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start' })
})
byId('standard-examples').open = false
byId('distribution').hidden = false
byId('intro-help').hidden = true
byId('first-round').hidden = false
byId('planner').hidden = false
