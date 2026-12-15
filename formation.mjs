const links = [...document.querySelectorAll('#formats a')]
const examples = [...document.querySelectorAll('main article')]
const selected = document.getElementById('selected')
const canonical = document.querySelector('link[rel="canonical"]').href

function showExample() {
  const active = links.find(link => link.hash === location.hash)
  if (!active && location.hash && links.some(link => link.hasAttribute('aria-current'))) return
  const current = active ?? links[0]
  for (const link of links) {
    if (link === current) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
  for (const example of examples) {
    example.hidden = '#' + example.id !== current.hash
    example.querySelector('label').hidden = true
    example.querySelector('.notice').textContent = ''
    if (!example.hidden) selected.textContent = example.querySelector('h2').textContent
  }
}

for (const example of examples) {
  const button = example.querySelector('button')
  const status = example.querySelector('.notice')
  const fallback = example.querySelector('label')
  const field = example.querySelector('textarea')
  const url = canonical + '#' + example.id
  button.hidden = false
  button.addEventListener('click', async () => {
    status.textContent = ''
    fallback.hidden = true
    try {
      await navigator.clipboard.writeText(url)
      status.textContent = '팀 링크를 복사했어요. 단톡방에 붙여넣어 보세요.'
    } catch {
      if (example.hidden) return
      field.value = url
      fallback.hidden = false
      field.focus()
      field.select()
      status.textContent = '복사가 제한되어 있어요. 아래 링크를 직접 복사해 주세요.'
    }
  })
}

showExample()
window.addEventListener('hashchange', showExample)
