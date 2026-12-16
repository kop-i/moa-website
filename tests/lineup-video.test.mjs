import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const domain = 'https://www.moaplay.co.kr'
const video = read('lineup-video.html')

test('홈과 사이트맵에서 같은 영상 페이지로 연결한다', () => {
  assert.match(read('index.html'), /href="lineup-video\.html"/)
  assert.match(read('rotation.html'), /href="lineup-video\.html"/)
  assert.ok(read('sitemap.xml').includes('<loc>' + domain + '/lineup-video.html</loc>'))
  assert.ok(video.includes('rel="canonical" href="' + domain + '/lineup-video.html"'))
})

test('영상 정보, 설치 링크와 자막은 실제 자료를 가리킨다', () => {
  const data = JSON.parse(video.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  assert.equal(data['@type'], 'VideoObject')
  assert.equal(data.duration, 'PT27S')
  assert.ok(Number.isFinite(Date.parse(data.uploadDate)))
  assert.match(data.uploadDate, /^2026-12-15T\d{2}:\d{2}:\d{2}\+09:00$/)
  const item = read('sitemap.xml').split('<url>').find(url => url.includes('/lineup-video.html</loc>'))
  assert.ok(item.includes('<video:publication_date>' + data.uploadDate + '</video:publication_date>'))
  assert.ok(item.includes('<video:content_loc>' + data.contentUrl + '</video:content_loc>'))
  assert.ok(item.includes('<video:thumbnail_loc>' + data.thumbnailUrl + '</video:thumbnail_loc>'))
  assert.ok(item.includes('<video:duration>27</video:duration>'))
  const main = video.match(/<video [\s\S]*?<\/video>/)[0]
  assert.ok(main.includes('controls') && main.includes('playsinline') && main.includes('preload="none"'))
  assert.ok(!main.includes('autoplay'))
  for (const url of [data.contentUrl, data.thumbnailUrl]) {
    assert.equal(new URL(url).origin, domain)
    const name = new URL(url).pathname.slice(1)
    assert.ok(main.includes('"' + name + '"'))
    assert.ok(readFileSync(new URL('../' + name, import.meta.url)).length > 100)
  }
  assert.ok(main.includes('srclang="ko"') && main.includes('src="media/lineup-16.ko.vtt"'))
  const cues = read('media/lineup-16.ko.vtt').match(/^[0-9:.]+ --> [0-9:.]+$/gm)
  assert.equal(cues.length, 11)
  assert.ok(cues.at(-1).endsWith('00:00:27.000'))
  assert.ok(video.includes('https://apps.apple.com/kr/app/id6758687299'))
  assert.ok(video.includes('https://play.google.com/store/apps/details?id=com.moasoccer.lineup&amp;referrer='))
  assert.ok(!video.includes('iframe') && !video.includes('src="https:'))
})

test('예시 선수 16명과 네 쿼터의 출전 수를 표시한다', () => {
  const rows = video.match(/<textarea [^>]*id="players"[^>]*>([\s\S]*?)<\/textarea>/)[1].trim().split('\n')
  assert.equal(rows.length, 16)
  rows.forEach((row, i) => {
    const [name, number, position] = row.split(' ')
    assert.match(name, /^[가-힣]{2}$/)
    assert.equal(Number(number), i + 1)
    assert.match(position, /^[A-Z]{2,3}$/)
  })
  assert.equal(rows.filter(r => r.includes(' GK')).length, 2)
  assert.ok(video.includes('44자리'))
  assert.ok(video.includes('12명') && video.includes('4명'))
  assert.deepEqual([...video.matchAll(/data-start="([\d.]+)"/g)].map(m=>Number(m[1])), [2.6, 5, 11.3, 18.3, 21.8])
})

test('영상 아래에서 저장한 경기의 수정과 삭제를 구분하고 권한과 복구 한계를 먼저 안내한다', () => {
  assert.ok(video.includes('href="#edit-match"'))
  const help = video.match(/<section [^>]*id="edit-match"[\s\S]*?<\/section>/)?.[0] ?? ''
  assert.match(help, /aria-labelledby="edit-title"/)
  assert.match(help, /id="edit-title"/)
  for (const label of ['기록 → 경기 기록', '기간 선택 → 전체 기간', '경기 관리', '수정', '저장', '삭제', '취소', '복구할 수 없어요']) {
    assert.ok(help.includes(label), label)
  }
  assert.ok(help.indexOf('수정') < help.indexOf('삭제'))
  assert.ok(help.indexOf('경기 관리') < help.indexOf('삭제'))
  assert.ok(help.includes('라인업') && help.includes('결과'))
  assert.ok(help.includes('href="team-guide.html#club-role"'))
  assert.ok(read('team-guide.html').includes('id="club-role"'))
})
