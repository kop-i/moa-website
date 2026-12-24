import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const page = () => file('team-guide.html').toString()
const canonical = 'https://www.moaplay.co.kr/team-guide.html'

test('팀원은 초대 링크와 6자리 코드의 차이, 설치 뒤 할 일과 선택권을 먼저 읽는다', () => {
  const text = page().replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
  for (const word of ['원래 초대 링크', '로그인', '웹에서 참여하기', '마이 → 코드로 참여', '영문·숫자 6자리', '참여하기', '새 링크', '내 선수', '참석 변경', '요청']) {
    assert.ok(text.includes(word), word)
  }
  assert.ok(text.indexOf('원래 초대 링크') < text.indexOf('마이 → 팀원 초대'))
  assert.match(text, /‘감독 확인 대기’.*경기 관리.*승인하면 반영돼요/)
  assert.doesNotMatch(text, /자동으로 참여|모두 설치해야|즉시 반영/)
})

test('초대 권한과 경기 역할을 분리하고 팀원용 안내에는 팀 정보가 없다', () => {
  const html = page()
  const text = html.replace(/<[^>]+>/g, '')
  assert.match(text, /회장·부회장/)
  assert.match(text, /마이 → 팀원 초대 → 공유하기/)
  assert.match(text, /멤버 · 보기 전용/)
  assert.match(text, /부회장 지정은 회장만/)
  assert.match(text, /감독.*라인업/)
  assert.match(text, /총무.*회비/)
  assert.match(text, /임원.*기록/)
  const body = html.match(/<[^>]*id="notice"[^>]*>([\s\S]*?)<\//)?.[1]
  assert.ok(body?.includes('https://www.moaplay.co.kr/<wbr>team-guide.html'))
  assert.ok(body.replace('<wbr>', '').includes(canonical))
  assert.doesNotMatch(body.replace('<wbr>', ''), /[가-힣]+FC|[?&#]|<|자동 가입|\b[A-Z0-9]{6}\b/)
  assert.doesNotMatch(html, /<(?:input|textarea|form|iframe)\b|\?code=|\/join\b|moa_invite\b/i)
  assert.match(html, /connect-src 'none'/)
  assert.match(html, /name="referrer" content="no-referrer"/)
  const script = file('team-guide.mjs').toString()
  assert.doesNotMatch(script, /localStorage|sessionStorage|document\.cookie|location\b|fetch\(|readText|innerHTML|URLSearchParams|sendBeacon/)
})

test('일반 App Store 링크, 고정 캠페인 한 개와 앱 웹만 설치 경로에 둔다', () => {
  const fragment = page().match(/<div class="stores">([\s\S]*?)<\/div>/)[1]
  const links = [...fragment.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')))
  assert.equal(links.length, 3)
  assert.equal(links[0].href, 'https://apps.apple.com/kr/app/id6758687299')
  assert.equal(links[1].origin + links[1].pathname, 'https://play.google.com/store/apps/details')
  assert.deepEqual([...links[1].searchParams], [
    ['id', 'com.moasoccer.lineup'],
    ['referrer', 'utm_source=moa_guide&utm_medium=referral&utm_campaign=team_entry']
  ])
  assert.equal(links[2].href, 'https://app.moaplay.co.kr/')
})

test('홈과 경기 시간표에서 같은 공개 안내로 연결하고 검색·공유 주소를 일치시킨다', () => {
  for (const name of ['index.html', 'timetable.html']) assert.match(file(name).toString(), /href="team-guide\.html(?:#send)?"/)
  assert.equal(file('sitemap.xml').toString().split('<loc>' + canonical + '</loc>').length, 2)
  const html = page()
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.ok(html.includes('property="og:url" content="' + canonical + '"'))
  assert.ok(html.includes('property="og:image" content="https://www.moaplay.co.kr/images/team-guide.png"'))
  for (const [name, width, height] of [['team-guide.png', 1200, 630], ['team-steps.png', 1080, 1350]]) {
    const img = file('images/' + name)
    assert.equal(img.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([img.readUInt32BE(16), img.readUInt32BE(20)], [width, height])
  }
  assert.match(html, /href="images\/team-steps.png" download/)
})

test('팀원용 초대와 별도로 기본 역할 6개와 새 역할을 만들고 이름을 바꾸는 실제 메뉴를 설명한다', () => {
  const roles = page().split('id="roles"')[1].split('</section>')[0]
  assert.deepEqual([...roles.matchAll(/<dt>([^<]+)<\/dt>/g)].map(m => m[1]), ['멤버', '임원', '감독', '총무', '부회장', '회장'])
  const section = roles.split('id="club-role"')[1]?.replace(/<[^>]+>/g, '') ?? ''
  for (const label of ['회장만', '마이 → 내 팀', '방패', '팀 역할 관리 → 역할 추가', '선수 관리', '경기 관리', '결과 기록', '회비 관리', '저장을 눌러요', '팀 멤버 목록', '보기 전용']) {
    assert.ok(section.includes(label), label)
  }
  assert.match(section, /회장·부회장.*지정/)
  assert.match(section, /팀 설정.*멤버 관리.*없어요/)
  assert.match(section, /맡은 팀원.*함께/)
  assert.match(section, /회장과 부회장은 팀 역할 관리에서.*기본 역할 여섯 가지.*바꿀 수 있어요.*할 수 있는 일은 그대로/)
  assert.ok(!page().includes('직책'))
})

test('팀 대화방용 PDF는 모바일 4쪽으로 열리고 사용법과 공식 스토어로만 연결된다', () => {
  const path = 'moa-mobile-guide.pdf'
  const send = page().split('id="send"')[1].split('</section>')[0]
  assert.ok(send.includes('href="' + path + '" download'))
  assert.match(send, /팀 사용법 받기 \(PDF 4쪽\)/)

  const bytes = file(path)
  assert.ok(bytes.length < 1024 * 1024)
  const pdf = bytes.toString('latin1')
  assert.ok(pdf.startsWith('%PDF-'))
  assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 4)
  assert.match(pdf, /\/Lang \(ko\)/)
  const title = text => Buffer.from(text, 'utf16le').swap16().toString('hex').toUpperCase()
  assert.ok(pdf.includes(title('회장이 새 역할을 만들어요')))
  assert.ok(!pdf.includes(title('직책')))
  const urls = [...pdf.matchAll(/\/URI \((https:[^)]+)\)/g)].map(m => m[1])
  assert.deepEqual(urls.sort(), [
    'https://apps.apple.com/kr/app/id6758687299',
    'https://play.google.com/store/apps/details?id=com.moasoccer.lineup&referrer=utm_source%3Dmoa_field_kit%26utm_medium%3Dreferral%26utm_campaign%3Dmobile_entry',
    canonical,
    canonical + '#club-role',
    'https://www.moaplay.co.kr/timetable.html#six',
    'https://www.moaplay.co.kr/rotation.html?src=team#r1=5-8-4-15-2-0-1',
    'https://www.moaplay.co.kr/lineup-video.html#edit-match',
  ].sort())
})

test('지각과 조퇴가 있는 6인제 예시는 골키퍼를 포함해 여덟 명이 세 쿼터씩 뛴다', () => {
  const section = page().split('id="attendance"')[1].split('</section>')[0]
  const rows = [...section.matchAll(/<tr><th scope="row">(\d)Q<\/th><td>(\d)번<\/td><td>([\d·]+)번<\/td><td>([^<]+)<\/td><\/tr>/g)]
  assert.deepEqual(rows.map(r => r[1]), ['1', '2', '3', '4'])
  assert.deepEqual(rows.map(r => r[4]), ['8번 지각', '없음', '없음', '7번 조퇴'])
  const roster = [1, 2, 3, 4, 5, 6, 7, 8]
  const missing = []
  for (const [, , keeper, rest, unavailable] of rows) {
    const off = rest.split('·').map(Number)
    if (unavailable !== '없음') off.push(Number(unavailable[0]))
    assert.equal(new Set(off).size, 2)
    assert.ok(roster.includes(Number(keeper)) && !off.includes(Number(keeper)))
    missing.push(...off)
  }
  assert.deepEqual(missing.sort(), roster)
})

test('교대표를 유지한 채 팀원의 요청과 감독의 반영 방법을 보고 번호 표를 받을 수 있다', () => {
  assert.match(file('rotation.html').toString(), /href="team-guide\.html#attendance" target="_blank" rel="noopener noreferrer"/)
  const section = page().split('id="attendance"')[1].split('</section>')[0]
  assert.match(section, /내 선수[\s\S]*참석 변경 요청[\s\S]*경기 관리[\s\S]*요청 반영[\s\S]*출전 균형[\s\S]*배치 요약/)
  assert.match(section, /<caption>6인제 4쿼터 출전표 예시<\/caption>/)
  assert.match(section, /href="#app"/)
  assert.match(section, /href="images\/late-8.png" download/)
  const png = file('images/late-8.png')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
})
