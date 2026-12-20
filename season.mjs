// 새 시즌 팀 공지. 팀 이름은 이 기기에서 글과 그림을 만들 때만 쓰고 저장하거나 보내지 않는다.
export const deadlines = {
  eve: '경기 전날 밤 10시',
  two: '경기 이틀 전 밤 10시',
  noon: '경기 당일 낮 12시',
}

export const promises = ['attend', 'late', 'fair', 'fee', 'moa']

export const closing = '올해도 다치지 않고 즐겁게 뛰어요!'

const lines = {
  // 오래된 휴대폰 브라우저에서도 동작하도록 값의 종류로 확인한다.
  attend: deadline => '참석은 ' + (typeof deadlines[deadline] === 'string' ? deadlines[deadline] : deadlines.eve) + '까지 알려 주세요.',
  late: () => '늦게 오거나 먼저 가면 미리 말해 주세요. 뛰는 쿼터를 맞춰 짤게요.',
  fair: () => '출전 시간은 교대표로 고르게 나눠요.',
  fee: () => '회비 입금자명은 선수 명단 이름과 똑같이 적어 주세요.',
  moa: () => '라인업은 moa에서 함께 봐요. 초대 링크는 따로 보낼게요.',
}

// 11월부터는 다음 해 시즌을 준비한다.
export function seasonYear(date = new Date()) {
  return date.getFullYear() + (date.getMonth() >= 10 ? 1 : 0)
}

// 줄바꿈과 보이지 않는 문자를 띄어쓰기로 바꾸고 16자까지만 쓴다.
export function cleanTeam(value) {
  const plain = String(value ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim()
  return Array.from(plain).slice(0, 16).join('').trim()
}

export function seasonNotice({ team = '', deadline = 'eve', chosen = promises, year = seasonYear() } = {}) {
  const name = cleanTeam(team)
  const title = name ? name + ' ' + year + ' 시즌 약속' : year + ' 시즌 우리 팀 약속'
  const picked = promises.filter(id => chosen.includes(id))
  const items = picked.map(id => lines[id](deadline))
  const text = ['[' + title + ']', ...items.map((item, i) => (i + 1) + '. ' + item), closing].join('\n')
  return { name, year, title, items, text, moa: picked.includes('moa') }
}
