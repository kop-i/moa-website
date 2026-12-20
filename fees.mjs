const copy = document.querySelector('#copy')
const notice = document.querySelector('#notice')
const feedback = document.querySelector('#feedback')

if (navigator.clipboard?.writeText) {
  copy.hidden = false
  copy.addEventListener('click', async () => {
    feedback.textContent = ''
    try {
      await navigator.clipboard.writeText(notice.textContent.trim())
      feedback.textContent = '안내문을 복사했어요. 계좌와 금액은 팀 공지에 따로 적으세요.'
    } catch {
      feedback.textContent = '자동 복사를 할 수 없어요. 안내문을 직접 선택해 복사하세요.'
    }
  })
}
