import { promises, seasonNotice, seasonYear } from './season.mjs'

const el = id => document.getElementById(id)
const say = (id, value) => { el(id).textContent = value }
const year = seasonYear()

let notice
let revision = 0
let cardVersion = 0
let cardUrl
let cardFile

function closeCard() {
  cardVersion++
  if (cardUrl) URL.revokeObjectURL(cardUrl)
  cardUrl = undefined
  cardFile = undefined
  el('card-image').removeAttribute('src')
  el('card-save').removeAttribute('href')
  el('card-save').removeAttribute('download')
  el('card-panel').hidden = true
  el('card-share').hidden = true
  el('make-card').setAttribute('aria-expanded', 'false')
  say('card-label', '공지 그림 만들기')
  say('card-status', '')
}

function update() {
  revision++
  closeCard()
  say('feedback', '')
  el('fallback').hidden = true
  const chosen = promises.filter(id => el('p-' + id).checked)
  el('deadline-field').hidden = !chosen.includes('attend')
  notice = seasonNotice({ team: el('team').value, deadline: el('deadline').value, chosen, year })
  say('preview', notice.text)
  const empty = chosen.length === 0
  el('copy').disabled = empty
  el('make-card').disabled = empty
  say('warning', empty ? '약속을 하나 이상 골라 주세요.' : '')
}

async function copy() {
  if (!notice?.items.length) return
  const current = ++revision
  say('feedback', '')
  el('fallback').hidden = true
  try {
    await navigator.clipboard.writeText(notice.text)
    if (current === revision) say('feedback', notice.moa ? '공지를 복사했어요. 초대 링크는 moa에서 따로 보내세요.' : '공지를 복사했어요.')
  } catch {
    if (current !== revision) return
    say('feedback', '자동 복사가 막혀 있어요. 아래 공지를 직접 복사하세요.')
    el('plain').value = notice.text
    el('fallback').hidden = false
    el('plain').focus()
    el('plain').select()
  }
}

async function makeCard() {
  if (cardUrl) return closeCard()
  if (!notice?.items.length) return
  const current = ++cardVersion
  el('make-card').disabled = true
  say('card-status', '그림을 만들고 있어요.')
  try {
    const { makeSeasonCard } = await import('./season-card.mjs')
    if (current !== cardVersion) return
    const blob = await makeSeasonCard(notice, document.querySelector('.brand img'))
    if (current !== cardVersion) return
    const name = 'moa-' + notice.year + '-season.png'
    cardUrl = URL.createObjectURL(blob)
    el('card-image').src = cardUrl
    el('card-save').href = cardUrl
    el('card-save').download = name
    if (navigator.share && navigator.canShare && window.File) {
      try {
        const file = new File([blob], name, { type: 'image/png' })
        if (navigator.canShare({ files: [file] })) {
          cardFile = file
          el('card-share').hidden = false
        }
      } catch {}
    }
    el('card-panel').hidden = false
    el('make-card').setAttribute('aria-expanded', 'true')
    say('card-label', '그림 닫기')
    say('card-status', '')
    el('card-save').focus()
  } catch {
    if (current === cardVersion) {
      closeCard()
      say('card-status', '그림을 만들지 못했어요. 위의 공지를 복사해 보내 주세요.')
    }
  } finally {
    if (current === cardVersion) el('make-card').disabled = !notice?.items.length
  }
}

el('card-share').addEventListener('click', async () => {
  if (!cardFile) return
  const current = cardVersion
  say('card-status', '')
  try {
    await navigator.share({ files: [cardFile] })
  } catch (error) {
    if (current === cardVersion && error?.name !== 'AbortError') {
      say('card-status', '공유 창을 열지 못했어요. PNG를 저장해 직접 보내 주세요.')
    }
  }
})

el('settings').addEventListener('input', update)
el('settings').addEventListener('change', update)
el('copy').addEventListener('click', copy)
el('make-card').addEventListener('click', makeCard)
update()
el('builder').hidden = false
el('example').hidden = true
