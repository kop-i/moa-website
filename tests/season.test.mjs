import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { cleanTeam, closing, deadlines, promises, seasonNotice, seasonYear } from '../season.mjs'
import { joinLink, wrap } from '../season-card.mjs'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const page = () => file('season.html').toString()
const canonical = 'https://www.moaplay.co.kr/season.html'

test('기본 공지는 다섯 약속과 인사로 끝나고 화면의 예시와 같다', () => {
  const notice = seasonNotice({ year: 2027 })
  assert.equal(notice.title, '2027 시즌 우리 팀 약속')
  assert.equal(notice.items.length, 5)
  assert.equal(notice.moa, true)
  assert.equal(notice.text, [
    '[2027 시즌 우리 팀 약속]',
    '1. 참석은 경기 전날 밤 10시까지 알려 주세요.',
    '2. 늦게 오거나 먼저 가면 미리 말해 주세요. 뛰는 쿼터를 맞춰 짤게요.',
    '3. 출전 시간은 교대표로 고르게 나눠요.',
    '4. 회비 입금자명은 선수 명단 이름과 똑같이 적어 주세요.',
    '5. 라인업은 moa에서 함께 봐요. 초대 링크는 따로 보낼게요.',
    closing,
  ].join('\n'))
  const example = page().match(/<pre class="sample">([\s\S]*?)<\/pre>/)?.[1]
  assert.equal(example, notice.text)
})

test('고른 약속만 순서대로 번호를 다시 매기고 마감 시각을 바꾼다', () => {
  const notice = seasonNotice({ team: '새벽FC', deadline: 'two', chosen: ['moa', 'attend'], year: 2027 })
  assert.equal(notice.text, [
    '[새벽FC 2027 시즌 약속]',
    '1. 참석은 경기 이틀 전 밤 10시까지 알려 주세요.',
    '2. 라인업은 moa에서 함께 봐요. 초대 링크는 따로 보낼게요.',
    closing,
  ].join('\n'))
  assert.equal(seasonNotice({ deadline: 'noon', chosen: ['attend'], year: 2027 }).items[0], '참석은 경기 당일 낮 12시까지 알려 주세요.')
  for (const unknown of ['', 'other', '__proto__', 'constructor', 'toString', undefined]) {
    assert.equal(seasonNotice({ deadline: unknown, chosen: ['attend'], year: 2027 }).items[0], '참석은 ' + deadlines.eve + '까지 알려 주세요.')
  }
  const none = seasonNotice({ chosen: [], year: 2027 })
  assert.deepEqual(none.items, [])
  assert.equal(none.moa, false)
  assert.deepEqual(promises, ['attend', 'late', 'fair', 'fee', 'moa'])
})

test('팀 이름은 줄바꿈과 보이지 않는 글자를 지우고 16자까지만 쓴다', () => {
  assert.equal(cleanTeam('  새벽\nFC\t\u200b '), '새벽 FC')
  assert.equal(cleanTeam('가'.repeat(20)), '가'.repeat(16))
  assert.equal(cleanTeam('⚽'.repeat(20)), '⚽'.repeat(16))
  assert.equal(cleanTeam(null), '')
  assert.equal(seasonNotice({ team: ' \n ', year: 2027 }).title, '2027 시즌 우리 팀 약속')
})

test('11월부터는 다음 해 시즌으로 제목을 단다', () => {
  assert.equal(seasonYear(new Date(2026, 11, 20)), 2027)
  assert.equal(seasonYear(new Date(2026, 10, 1)), 2027)
  assert.equal(seasonYear(new Date(2027, 0, 3)), 2027)
  assert.equal(seasonYear(new Date(2027, 9, 31)), 2027)
})

test('그림의 줄 나눔은 띄어쓰기를 먼저 쓰고 긴 낱말은 글자로 나눈다', () => {
  const measure = s => Array.from(s).length
  assert.deepEqual(wrap(measure, '출전 시간은 교대표로 고르게 나눠요.', 10), ['출전 시간은', '교대표로 고르게', '나눠요.'])
  assert.deepEqual(wrap(measure, '가나다라마바사아자차카', 4), ['가나다라', '마바사아', '자차카'])
  assert.deepEqual(wrap(measure, '', 10), [])
})

test('입력은 이 기기에서만 쓰고 QR에는 팀 정보를 넣지 않는다', () => {
  const html = page()
  assert.match(html, /connect-src 'none'/)
  assert.match(html, /img-src 'self' data: blob:/)
  assert.match(html, /name="referrer" content="no-referrer"/)
  assert.doesNotMatch(html, /<(?:form|iframe)\b/i)
  assert.match(html, /저장하거나 보내지 않아요/)
  for (const name of ['season.mjs', 'season-ui.mjs', 'season-card.mjs']) {
    const script = file(name).toString()
    assert.doesNotMatch(script, /localStorage|sessionStorage|document\.cookie|location\b|fetch\(|readText|innerHTML|URLSearchParams|sendBeacon/, name)
    // 오래된 휴대폰 브라우저에서도 공지를 만들 수 있게 최신 기능을 쓰지 않는다.
    assert.doesNotMatch(script, /Object\.hasOwn|\.at\(|structuredClone|randomUUID|roundRect|replaceAll/, name)
  }
  assert.equal(joinLink, 'https://www.moaplay.co.kr/team-guide.html?src=season')
  const notice = seasonNotice({ team: '새벽FC', year: 2027 }).text
  assert.doesNotMatch(notice, /https?:|\b[A-Z0-9]{6}\b|자동|100%|완벽/)
})

test('일반 App Store 링크, 새 시즌 캠페인 한 개와 앱 웹만 설치 경로에 둔다', () => {
  const fragment = page().match(/<div class="stores">([\s\S]*?)<\/div>/)[1]
  const links = [...fragment.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')))
  assert.equal(links.length, 3)
  assert.equal(links[0].href, 'https://apps.apple.com/kr/app/id6758687299')
  assert.equal(links[1].origin + links[1].pathname, 'https://play.google.com/store/apps/details')
  assert.deepEqual([...links[1].searchParams], [
    ['id', 'com.moasoccer.lineup'],
    ['referrer', 'utm_source=moa_guide&utm_medium=referral&utm_campaign=new_season']
  ])
  assert.equal(links[2].href, 'https://app.moaplay.co.kr/')
})

test('홈과 팀 안내에서 연결하고 검색·공유 주소와 미리보기 그림을 맞춘다', () => {
  for (const name of ['index.html', 'team-guide.html']) assert.match(file(name).toString(), /href="season\.html"/)
  assert.equal(file('sitemap.xml').toString().split('<loc>' + canonical + '</loc>').length, 2)
  const html = page()
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.ok(html.includes('property="og:url" content="' + canonical + '"'))
  assert.ok(html.includes('property="og:image" content="https://www.moaplay.co.kr/images/season.png"'))
  assert.match(html, /<meta name="apple-itunes-app" content="app-id=6758687299">/)
  assert.match(html.replace(/<[^>]+>/g, ''), /AI의 도움/)
  const image = file('images/season.png')
  assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
})
