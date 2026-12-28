// 등번호는 lineup.mjs의 배치와 같다. 1번은 골키퍼, 순서는 1번부터다.
export const layouts = {
  '1-2-1': ['goleiro', 'fixo', 'ala', 'ala', 'pivo'],
  '3-1': ['goleiro', 'fixo', 'ala', 'ala', 'pivo'],
  '2-2': ['goleiro', 'back', 'back', 'front', 'front'],
  '2-2-1': ['goleiro', 'fixo', 'fixo', 'ala', 'ala', 'pivo']
}
export const names = { goleiro: '골레이로', fixo: '픽소', ala: '아라', pivo: '피보', back: '수비', front: '공격' }
// 2-2는 네 이름 대신 수비 둘, 공격 둘로 나눈다.
const pairs = {
  back: '둘이 뒤를 나눠 맡아요. 공격과 너무 멀어지지 않게 서세요.',
  front: '둘이 앞을 나눠 맡아요. 수비와 너무 멀어지지 않게 서세요.'
}

function start() {
  const byId = id => document.getElementById(id)
  const court = byId('court')
  const players = [...court.querySelectorAll('button')]
  const shapes = [...byId('shapes').querySelectorAll('button')]
  const roles = [...byId('roles').querySelectorAll('li')]

  function say(name, text) {
    const strong = document.createElement('strong')
    strong.textContent = name
    byId('detail').replaceChildren(strong, ' ' + text)
  }

  function mark(role) {
    for (const player of players) player.setAttribute('aria-pressed', String(player.dataset.role === role))
    for (const item of roles) item.classList.toggle('on', item.id === role)
  }

  function pickShape(shape) {
    court.dataset.shape = shape
    for (const button of shapes) button.setAttribute('aria-pressed', String(button.dataset.shape === shape))
    for (const player of players) {
      const role = layouts[shape][Number(player.className.slice(1)) - 1]
      player.hidden = !role
      player.dataset.role = role ?? ''
      player.textContent = names[role] ?? ''
    }
    mark(null)
    say(shape, document.querySelector('[data-layout="' + shape + '"] strong').textContent)
  }

  byId('shapes').hidden = false
  byId('shapes').addEventListener('click', event => {
    const button = event.target.closest('button')
    if (button) pickShape(button.dataset.shape)
  })
  court.addEventListener('click', event => {
    const role = event.target.closest('button')?.dataset.role
    if (!role) return
    mark(role)
    say(names[role], pairs[role] ?? byId(role).querySelector('p').textContent)
  })
  byId('tip').textContent = '위쪽이 상대 골문이에요. 포지션을 누르면 맡는 일이 나와요.'
  pickShape('1-2-1')
}

if (typeof document !== 'undefined') start()
