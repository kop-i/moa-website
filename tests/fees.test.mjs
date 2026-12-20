import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const page = () => file('fees.html').toString()
const text = () => page().replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
const canonical = 'https://www.moaplay.co.kr/fees.html'

test('회비 담당자는 붙여넣기 순서, 결과 표시와 한계를 함께 읽는다', () => {
  const body = text()
  for (const word of ['선수 → 회비', '월별·분기·반기·연간', '입금', '파일', '확정', '추천', '확인', '미매칭', '반영함', '이미 납부', '면제']) {
    assert.ok(body.includes(word), word)
  }
  assert.ok(body.indexOf('회비 정책') < body.indexOf('입금내역을 복사'))
  assert.match(body, /계좌를 연결하지 않아요.*붙여넣은 내역은 저장하지 않아요/)
  assert.match(body, /회장·부회장·총무.*회비 관리를 맡은 사람에게만/)
  assert.match(body, /두 번 반영되지 않아요/)
  assert.match(body, /AI의 도움/)
  // 앱이 대신 납부를 끝내 주는 것처럼 쓰지 않는다. 장부에는 직접 확정한 입금만 들어간다.
  assert.match(body, /직접 확정한 입금뿐/)
  assert.doesNotMatch(body, /자동으로 납부|자동 반영|계좌 연동으로|은행과 연동|100%|완벽|모든 은행/)
})

test('팀원 안내문에는 팀·계좌·금액이 없고 페이지는 입력을 받거나 보내지 않는다', () => {
  const html = page()
  const notice = html.match(/<p id="notice">([\s\S]*?)<\/p>/)?.[1]
  assert.ok(notice)
  for (const word of ['입금자명', '받는 분 통장 표시', 'moa 선수 명단', '선수 → 회비']) assert.ok(notice.includes(word), word)
  assert.doesNotMatch(notice, /[가-힣]+FC|\d|계좌번호|https?:|</)
  assert.doesNotMatch(html, /<(?:input|textarea|form|iframe)\b/i)
  assert.match(html, /connect-src 'none'/)
  assert.match(html, /name="referrer" content="no-referrer"/)
  const script = file('fees.mjs').toString()
  assert.doesNotMatch(script, /localStorage|sessionStorage|document\.cookie|location\b|fetch\(|readText|innerHTML|URLSearchParams|sendBeacon/)
})

test('일반 App Store 링크, 회비 캠페인 한 개와 앱 웹만 설치 경로에 둔다', () => {
  const fragment = page().match(/<div class="stores">([\s\S]*?)<\/div>/)[1]
  const links = [...fragment.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')))
  assert.equal(links.length, 3)
  assert.equal(links[0].href, 'https://apps.apple.com/kr/app/id6758687299')
  assert.equal(links[1].origin + links[1].pathname, 'https://play.google.com/store/apps/details')
  assert.deepEqual([...links[1].searchParams], [
    ['id', 'com.moasoccer.lineup'],
    ['referrer', 'utm_source=moa_guide&utm_medium=referral&utm_campaign=fee_check']
  ])
  assert.equal(links[2].href, 'https://app.moaplay.co.kr/')
})

test('홈과 팀 안내에서 연결하고 검색·공유 주소와 미리보기 그림을 맞춘다', () => {
  for (const name of ['index.html', 'team-guide.html']) assert.match(file(name).toString(), /href="fees\.html"/)
  assert.equal(file('sitemap.xml').toString().split('<loc>' + canonical + '</loc>').length, 2)
  const html = page()
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.ok(html.includes('property="og:url" content="' + canonical + '"'))
  assert.ok(html.includes('property="og:image" content="https://www.moaplay.co.kr/images/fees.png"'))
  assert.match(html, /<meta name="apple-itunes-app" content="app-id=6758687299">/)
  const image = file('images/fees.png')
  assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal(image.readUInt32BE(16), 1200)
  assert.equal(image.readUInt32BE(20), 630)
})
