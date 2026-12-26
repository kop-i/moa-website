import { formats, newBoard, lineupRows, parseRoster, selectSlot, undo, importList } from './lineup.mjs'
import { createCard } from './lineup-card.mjs'
import { boardVideo, starterLinks } from './starter-links.mjs'

const byId = id => document.getElementById(id)
const format = byId('format')
const shape = byId('shape')
const pitch = byId('pitch')
const names = byId('names')
const moves = byId('moves')
const dialog = byId('card')
const drafts = new Map()
let board
let roster
let revision = 0
let imageFile
const roleList = byId('role-list')

const { source, play, practice: practiceHref } = starterLinks(location.search, byId('play').href)
byId('play').href = play
if (byId('practice')) byId('practice').href = practiceHref
const lesson = boardVideo(location.search)
for (const link of document.querySelectorAll('[data-board-video]')) link.href = lesson

function updateRoster() {
  const { size } = formats[board.id]
  roster = parseRoster(names.value, size)
  const { error, duplicate, names: list } = roster
  byId('count').textContent = list.length + ' / ' + size + '명'
  names.setAttribute('aria-invalid', String(Boolean(error)))
  byId('problem').textContent = error || (duplicate ? '이름이 같은 선수는 번호로 구별해 주세요. 앱에 옮길 때는 다른 별명을 쓰세요.' : '')
  byId('copy').disabled = !list.length || !!error || duplicate
}

let copyRevision = 0
function resetCopy() {
  byId('manual').hidden = true
  byId('manual').querySelector('textarea').value = ''
  byId('copy-status').textContent = ''
  byId('import-status').textContent = ''
  return ++copyRevision
}

function draw(message = '', rebuild = false) {
  revision++
  byId('image-status').textContent = ''
  const rows = lineupRows(board, roster.error ? [] : roster.names)
  const transfer = importList(board, roster)
  byId('import-warning').textContent = transfer.warning
  resetCopy()
  byId('import-tools').hidden = !transfer.text
  roleList.value = transfer.text
  roleList.rows = formats[board.id].size
  if (rebuild) {
    const boxes = [document.createElement('span'), document.createElement('span')]
    for (const box of boxes) box.className = 'box'
    pitch.replaceChildren(...boxes)
    for (const row of rows) {
      const rank = document.createElement('div')
      rank.className = 'rank'
      for (const player of row) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'spot'
        button.dataset.slot = player.slot
        button.append(document.createElement('span'), document.createElement('span'))
        button.lastElementChild.className = 'caption'
        rank.append(button)
      }
      pitch.append(rank)
    }
  }
  for (const row of rows) {
    row.forEach(({ slot, number, role, label }, index) => {
      const button = pitch.querySelector('[data-slot="' + slot + '"]')
      const position = role + (row.length > 1 ? ' 왼쪽부터 ' + (index+1) + '번째' : '')
      button.setAttribute('aria-label', position + ', ' + number + '번' + (label === role ? '' : ' ' + label))
      button.setAttribute('aria-pressed', String(slot === board.picked))
      button.firstElementChild.className = 'shirt' + (slot === 1 ? ' keeper-shirt' : '')
      button.firstElementChild.textContent = number
      button.lastElementChild.textContent = label
    })
  }
  moves.classList.toggle('active', !!board.picked)
  moves.textContent = message
  byId('undo').disabled = !board.history.length
  byId('make').disabled = !!roster.error
  byId('name-jump').textContent = names.value ? '명단 수정' : '명단 입력'
}

function changeFormat(id) {
  if (board) drafts.set(board.id, { board: { ...board, picked: null }, input: names.value })
  const saved = drafts.get(id)
  board = saved?.board ?? newBoard(id)
  names.value = saved?.input ?? ''
  format.value = id
  const { example, total, shapes } = formats[id]
  shape.replaceChildren(...Object.keys(shapes).map(value => new Option(value,value)))
  shape.value = board.shape
  byId('compare').href = 'formation.html#' + id
  for (const link of document.querySelectorAll('[data-practice]')) {
    link.hidden = link.dataset.practice !== id
  }
  byId('example').href = byId('rotate').href = 'rotation.html?team=' + example + '&src=lineup'
  byId('example').textContent = total + '명이 온 날 교대표 보기 →'
  updateRoster()
  draw(saved ? '이 인원의 배치를 다시 불러왔어요.' : '', true)
}

format.addEventListener('change', () => {
  changeFormat(format.value)
  history.replaceState(null, '', location.pathname + (source ? '?src=' + source : '') + '#' + board.id)
})
shape.addEventListener('change', () => {
  board = { ...board, shape: shape.value, picked: null }
  draw(shape.value + ' 배치로 바꿨어요.', true)
})

pitch.addEventListener('click', event => {
  const target = event.target.closest('button')
  if (!target) return
  const slot = Number(target.dataset.slot)
  const { picked, order } = board
  board = selectSlot(board, slot)
  if (picked === slot) draw('선택을 취소했어요.')
  else if (!picked) draw(order[slot-1] + '번과 바꿀 선수를 누르세요.')
  else draw(order[picked-1] + '번과 ' + order[slot-1] + '번을 바꿨어요.')
})

byId('undo').addEventListener('click', () => {
  board = undo(board)
  draw('마지막 자리 교환을 되돌렸어요.')
})

names.addEventListener('input', () => {
  board = { ...board, picked: null }
  updateRoster()
  draw(roster.error ? '명단을 고치면 이름이 보여요.' : '')
})
byId('name-jump').addEventListener('click', () => {
  names.focus({ preventScroll: true })
  byId('roster').scrollIntoView({ block: 'center' })
})
byId('field-jump').addEventListener('click', () => {
  pitch.querySelector('button').focus({preventScroll: true})
  pitch.parentElement.scrollIntoView({block:'start'})
})

byId('copy').addEventListener('click', async () => {
  const text = roster.names.join('\n')
  const attempt = resetCopy()
  try {
    await navigator.clipboard.writeText(text)
    if (attempt === copyRevision) byId('copy-status').textContent = '이름만 복사했어요.'
  } catch {
    if (attempt !== copyRevision) return
    const box = byId('manual')
    const field = box.querySelector('textarea')
    field.value = text
    box.hidden = false
    field.focus()
    field.select()
    byId('copy-status').textContent = '아래 이름을 직접 복사해 주세요.'
  }
})

byId('copy-roles').addEventListener('click', async () => {
  const text = roleList.value
  if (!text) return
  const attempt = resetCopy()
  const status = byId('import-status')
  try {
    await navigator.clipboard.writeText(text)
    if (attempt === copyRevision) status.textContent = '복사했어요. 앱의 ‘선수 → 여러 명 추가’에 붙여넣고 포지션을 확인하세요.'
  } catch {
    if (attempt !== copyRevision) return
    roleList.focus()
    roleList.select()
    status.textContent = '위 명단을 선택했어요. 직접 복사해 주세요.'
  }
})

function discardImage() {
  const preview = byId('preview')
  if (preview.src) URL.revokeObjectURL(preview.src)
  preview.removeAttribute('src')
  preview.alt = '선발 이미지'
  byId('save').removeAttribute('href')
  imageFile = undefined
}

byId('make').addEventListener('click', async () => {
  if (roster.error) return
  const attempt = revision
  const rows = lineupRows(board, roster.names)
  byId('make').disabled = true
  byId('image-status').textContent = '이미지 만드는 중…'
  try {
    const blob = await createCard(board, rows)
    if (attempt !== revision) return
    const url = URL.createObjectURL(blob)
    byId('preview').src = url
    byId('preview').alt = formats[board.id].title + ' ' + board.shape + '. 골키퍼부터 ' +
      rows.map(row => row.map(p => p.number + '번 ' + p.label).join(', ')).join(' / ')
    byId('save').href = url
    byId('save').download = 'moa-' + board.id + '-' + board.shape + '.png'
    byId('share').hidden = true
    if (navigator.canShare && navigator.share && window.File) {
      try {
        imageFile = new File([blob], byId('save').download, { type: 'image/png' })
        byId('share').hidden = !navigator.canShare({files:[imageFile]})
      } catch {
        imageFile = undefined
      }
    }
    byId('save-guide').textContent = roster.names.length
      ? '선수 이름이 들어간 그림이에요. 공유 전에 확인하세요.'
      : '그림을 길게 눌러 저장할 수도 있어요.'
    byId('share-status').textContent = ''
    byId('image-status').textContent = ''
    dialog.showModal()
  } catch {
    discardImage()
    byId('image-status').textContent = '이미지를 만들지 못했어요. 연결을 확인하고 다시 시도하거나 화면을 캡처하세요.'
  } finally {
    byId('make').disabled = !!roster.error
  }
})
byId('share').addEventListener('click', async () => {
  if (!imageFile) return
  byId('share-status').textContent = ''
  try {
    await navigator.share({ files: [imageFile] })
  } catch (error) {
    if (error.name !== 'AbortError') byId('share-status').textContent = '공유창을 열지 못했어요. PNG를 저장해 직접 보내 주세요.'
  }
})
byId('close').addEventListener('click', () => dialog.close())
byId('go-app').addEventListener('click', () => dialog.close('app'))
dialog.addEventListener('close', () => {
  discardImage()
  const target = dialog.returnValue === 'app' ? byId('app') : byId('make')
  dialog.returnValue = ''
  target.focus({ preventScroll: true })
})

window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1)
  if (id === board.id || !Object.hasOwn(formats, id)) return
  if (dialog.open) dialog.close()
  changeFormat(id)
})

const initial = location.hash.slice(1)
changeFormat(Object.hasOwn(formats, initial) ? initial : 's11')
byId('available').hidden = true
byId('editor').hidden = false
// 편집판이 펼쳐지며 밀려난 자리를 다시 맞춘다.
if (initial === 'quarters') byId('quarters').scrollIntoView()
