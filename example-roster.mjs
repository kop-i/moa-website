import { starterLinks } from './starter-links.mjs'

const copy = document.getElementById('copy')
const players = document.getElementById('players')
const status = document.getElementById('feedback')
const count = players.value.split(/[,\n]/).filter(name => name.trim()).length
copy.addEventListener('click', async () => {
  status.textContent = ''
  try {
    await navigator.clipboard.writeText(players.value)
    status.textContent = count + '명 명단을 복사했어요. 연습용 팀의 ‘여러 명 추가’에 붙여넣으세요.'
  } catch {
    players.focus()
    players.select()
    status.textContent = '선택한 명단을 직접 복사해 주세요.'
  }
})
copy.hidden = false

const play = document.getElementById('futsal-play')
if (play) play.href = starterLinks(location.search, play.href).play
