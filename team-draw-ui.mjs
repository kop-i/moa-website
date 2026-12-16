import { prepare, draw, exchange, announcement, teamName } from './team-draw.mjs'

const el = id => document.getElementById(id)
const write = (id, value) => { el(id).textContent = value }
let config
let groups
let previous
let selected
let revision = 0

function resetCopy() {
  revision++
  write('feedback','')
  el('plain').value = ''
  el('fallback').hidden = true
}

function readSettings() {
  return prepare({
    teams:el('teams').value,
    count:el('count').value.trim(),
    numbers:el('jerseys').hidden ? undefined : el('numbers').value,
    keepers:el('keepers').value
  })
}

function settingsChanged() {
  const custom = !el('jerseys').hidden
  const teams = Number(el('teams').value)
  resetCopy()
  config = groups = previous = selected = null
  el('groups').replaceChildren()
  el('drawn').hidden = true
  el('preview').hidden = false
  el('count').disabled = custom
  write('headline','팀별 인원')
  write('draw','팀 나누기')
  write('keeper-hint','공백이나 쉼표로 구분해 최대 ' + teams + '명까지 입력해요.')
  write('range',custom ? '입력한 등번호 개수로 인원을 정해요.' : '참가자 ' + teams*2 + '~36명에게 1번부터 번호를 붙여요.')
  write('sizes','')
  if (custom) el('count').value = ''
  try {
    config = readSettings()
    const count = config.players.length
    if (custom) el('count').value = String(count)
    const sizes = Array.from({ length:teams }, (_,i) => Math.floor((count + i) / teams))
    write('sizes',count + '명 → ' + sizes.join('명 · ') + '명')
    write('warning','')
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    write('warning',error.message)
  }
  el('draw').disabled = !config
}

function render(message, focusNumber) {
  selected = null
  resetCopy()
  el('drawn').hidden = false
  el('preview').hidden = true
  el('undo').disabled = !previous
  write('headline',config.players.length + '명 · ' + groups.length + '팀')
  write('draw','추첨 결과 보기')
  write('selection',message)
  const three = groups.length === 3
  el('schedule').href = three ? 'three-teams.html' : 'timetable.html'
  write('schedule',three ? '3파전 대진표 만들기 →' : '두 팀 경기 시간표 만들기 →')
  el('groups').replaceChildren(...groups.map((team,i) => {
    const row = document.createElement('section')
    const title = document.createElement('h3')
    title.textContent = teamName(i) + ' · ' + team.length + '명'
    const list = document.createElement('div')
    for (const n of team) {
      const button = document.createElement('button')
      const keeper = config.keepers.includes(n)
      button.type = 'button'
      button.dataset.player = String(n)
      button.textContent = String(n)
      button.setAttribute('aria-pressed','false')
      button.setAttribute('aria-label', teamName(i) + ' ' + n + '번' + (keeper ? ' 골키퍼' : ''))
      if (keeper) {
        const mark = document.createElement('small')
        mark.textContent = '골키퍼'
        button.append(mark)
      }
      button.addEventListener('click',() => pick(n,button))
      list.append(button)
    }
    row.append(title,list)
    return row
  }))
  if (focusNumber !== undefined) {
    el('groups').querySelector('[data-player="' + focusNumber + '"]').focus({preventScroll:true})
  }
}

function pick(n,button) {
  if (selected === null || selected === n) {
    selected = selected === null ? n : null
    button.setAttribute('aria-pressed',String(selected !== null))
    write('selection',selected === null ? '선택을 취소했어요.' : n + '번과 바꿀 다른 팀의 선수를 골라 주세요.')
    return
  }
  try {
    const next = exchange(groups,config.keepers,selected,n)
    previous = groups
    groups = next
    render(selected + '번과 ' + n + '번을 맞바꿨어요.',selected)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    write('selection',error.message)
  }
}

function showResult() {
  el('result').focus({preventScroll:true})
  el('result').scrollIntoView({block:'nearest'})
}

function runDraw() {
  if (!config) return
  previous = groups
  groups = draw(config)
  render(previous ? '다시 뽑았어요.' : '')
  showResult()
}

async function copy() {
  if (!groups) return
  const text = announcement(groups,config.keepers)
  resetCopy()
  const current = revision
  try {
    await navigator.clipboard.writeText(text)
    if (current === revision) write('feedback','팀 공지를 복사했어요.')
  } catch {
    if (current !== revision) return
    write('feedback','자동 복사가 막혀 있어요. 아래 공지를 직접 복사하세요.')
    el('plain').value = text
    el('fallback').hidden = false
    el('plain').focus()
    el('plain').select()
  }
}

el('settings').addEventListener('input',settingsChanged)
let defaultCount = el('count').value
el('mode').addEventListener('click',() => {
  const useNumbers = el('jerseys').hidden
  if (useNumbers) defaultCount = el('count').value
  else el('count').value = defaultCount
  el('jerseys').hidden = !useNumbers
  el('mode').setAttribute('aria-expanded',String(useNumbers))
  write('mode',useNumbers ? '참가 인원으로 돌아가기' : '등번호 직접 입력')
  settingsChanged()
  el(useNumbers ? 'numbers' : 'count').focus()
})
el('draw').addEventListener('click',() => groups ? showResult() : runDraw())
el('retry').addEventListener('click',runDraw)
el('undo').addEventListener('click',() => {
  if (!previous) return
  groups = previous
  previous = null
  render('직전 팀 편성으로 돌아왔어요.')
  el('result').focus({preventScroll:true})
})
el('notice').addEventListener('click',copy)

if (window.location.hash === '#three') {
  el('teams').value = '3'
  el('count').value = '18'
}
settingsChanged()
el('example').hidden = true
el('planner').hidden = false
