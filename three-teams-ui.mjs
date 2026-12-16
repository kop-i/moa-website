import { teamRotation } from './timetable.mjs'
import { threeTeams, matchLabel, teamNotice, readTeamLink, teamLink } from './three-teams.mjs'

const el = id => document.getElementById(id)
const write = (id, value) => { el(id).textContent = value }
const fields = ['start', 'booking', 'games', 'rest', 'prep', 'cleanup']
function readFields() {
  return Object.fromEntries(fields.map(key => {
    const value = el(key).value.trim()
    return [key, key === 'start' ? value : /^\d{1,3}$/.test(value) ? Number(value) : NaN]
  }))
}

const presets = [...el('teams').querySelectorAll('button')]
const original = readFields()
let team = ''
let plan
let revision = 0

function resetCopy() {
  revision++
  write('feedback', '')
  el('plain').value = ''
  el('fallback').hidden = true
}

function showMatches() {
  for (const button of presets) button.setAttribute('aria-pressed', String(button.dataset.team === team))
  const label = team ? team + '팀' : '팀당'
  write('headline', label + ' ' + plan.teamGames + '경기 · ' + plan.teamMinutes + '분')
  write('notice', (team ? team + '팀 ' : '전체 ') + '공지 복사')
  el('fixtures').replaceChildren(...plan.matches.map((m, i) => {
    const item = document.createElement('li')
    const order = document.createElement('span')
    order.textContent = i + 1
    const time = document.createElement('div')
    time.textContent = m.span
    const activity = document.createElement('strong')
    if (team) {
      activity.textContent = matchLabel(m, team)
      if (m.resting === team) activity.dataset.rest = ''
    } else {
      activity.textContent = m.playing.join('팀 vs ') + '팀'
      const rest = document.createElement('small')
      rest.textContent = m.resting + '팀 휴식'
      activity.append(rest)
    }
    item.append(order, time, activity)
    return item
  }))
}

function update() {
  const settings = readFields()
  resetCopy()
  const link = el('substitutes')
  try {
    plan = threeTeams(settings)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    plan = null
    el('result').hidden = el('jump').hidden = link.hidden = true
    link.removeAttribute('href')
    write('warning', error.message)
    return
  }
  write('warning', '')
  el('result').hidden = el('jump').hidden = false
  write('interval', plan.interval)
  el('summary').replaceChildren(...[
    plan.prep && '준비 ' + plan.prep + '분',
    plan.minutes + '분씩 ' + plan.matches.length + '경기',
    plan.rest ? '사이 휴식 ' + plan.rest + '분 × ' + (plan.matches.length - 1) + '회' : '경기 사이 휴식 없음',
    plan.finish && '정리 ' + plan.finish + '분',
  ].filter(Boolean).map(label => {
    const group = document.createElement('span')
    group.textContent = label
    return group
  }))
  write('duration', '세 팀 모두 ' + (settings.games - plan.teamGames) + '경기씩 쉬어요.')
  // 한 팀이 실제로 뛰는 경기만 교대표의 쿼터로 넘긴다.
  const rotation = teamRotation({ minutes: plan.minutes, rounds: plan.matches.filter(m => m.resting !== (team || 'A')) }, 6, 7)
  link.hidden = !rotation
  if (rotation) {
    link.setAttribute('href', rotation.href)
    link.textContent = '7명 교대표 열기 · ' + plan.minutes + '분씩 ' + plan.teamGames + '쿼터 →'
  } else {
    link.removeAttribute('href')
  }
  showMatches()
}

async function copy(kind) {
  if (!plan) return
  const notice = kind === 'notice'
  const content = notice ? teamNotice(plan, team) : teamLink(readFields(), team)
  resetCopy()
  const current = revision
  try {
    await navigator.clipboard.writeText(content)
    if (revision === current) write('feedback', notice ? '공지를 복사했어요.' : '이 시간표의 링크를 복사했어요.')
  } catch {
    if (revision !== current) return
    write('feedback', '자동 복사가 막혀 있어요. 아래 내용을 직접 복사하세요.')
    el('plain').value = content
    el('plain').rows = notice ? 8 : 3
    el('fallback').hidden = false
    el('plain').focus()
    el('plain').select()
  }
}

function loadShared() {
  const shared = readTeamLink(location.hash)
  if (!shared && !location.hash.startsWith('#t1=')) return
  const values = shared?.settings ?? original
  for (const key of fields) el(key).value = values[key]
  team = shared?.team ?? ''
  el('received').classList.toggle('missing', !shared)
  write('received', shared ? '받은 시간표를 열었어요. 변경 사항은 새 링크로 복사하세요.' : '링크의 시간을 확인할 수 없어 기본 예시를 열었어요.')
  update()
}

el('settings').addEventListener('input', () => {
  write('received', '')
  update()
})
for (const button of presets) {
  button.addEventListener('click', () => {
    team = button.dataset.team
    resetCopy()
    showMatches()
  })
}
for (const id of ['notice','address']) el(id).addEventListener('click', () => copy(id))
el('jump').href = '#result'
window.addEventListener('hashchange', loadShared)
update()
loadShared()
el('builder').hidden = false
el('example').hidden = true
