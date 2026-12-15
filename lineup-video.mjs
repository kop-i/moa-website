import './example-roster.mjs'

const campaign = new URLSearchParams(location.search)
if (campaign.get('utm_source') === 'facebook' &&
    campaign.get('utm_medium') === 'organic_social' &&
    campaign.get('utm_campaign') === 'lineup16') {
  const play = document.getElementById('play')
  const url = new URL(play.href)
  url.searchParams.set('referrer', 'utm_source=moa_facebook&utm_medium=referral&utm_campaign=lineup16')
  play.href = url.href
}

const video = document.getElementById('watch')
const chapters = document.getElementById('chapters')
const feedback = document.getElementById('playback')
const cues = [...chapters.querySelectorAll('button[data-start]')]
let pending = null

function activeChapter() {
  const active = cues.findLast(button => video.currentTime >= Number(button.dataset.start))
  for (const button of cues) {
    if (button === active) button.setAttribute('aria-current', 'step')
    else button.removeAttribute('aria-current')
  }
}

function seek() {
  if (pending !== null && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
    video.currentTime = pending
    pending = null
  }
}

function unavailable() {
  pending = null
  feedback.textContent = '재생이 어렵다면 영상 파일을 저장하거나 아래 글로 확인해 주세요.'
  chapters.hidden = true
}

video.addEventListener('timeupdate', activeChapter)
video.addEventListener('loadedmetadata', seek)
video.addEventListener('error', unavailable)
video.addEventListener('playing', () => { feedback.textContent = '' })
for (const button of chapters.querySelectorAll('button')) {
  button.addEventListener('click', async () => {
    feedback.textContent = ''
    pending = Number(button.dataset.start ?? 0)
    seek()
    try {
      const playback = video.play()
      video.scrollIntoView({ block: 'nearest' })
      await playback
    } catch (error) {
      if (error.name === 'NotSupportedError') unavailable()
      else if (error.name !== 'AbortError') feedback.textContent = '영상의 재생 버튼을 눌러 이어 보세요.'
    }
  })
}
if (video.error || !video.canPlayType('video/mp4')) unavailable()
else chapters.hidden = false
