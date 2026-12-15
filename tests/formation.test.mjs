import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const site = 'https://www.moaplay.co.kr'

test('세 경기 방식의 비교 그림, 두 배치와 교대표 링크를 자바스크립트 없이 제공한다', () => {
  const page = read('formation.html')
  for (const [id, n, team, shapes] of [
    ['f5', 5, 'futsal8', ['2-2', '1-2-1']],
    ['f6', 6, 'futsal10', ['2-2-1', '2-1-2']],
    ['s11', 11, 'soccer16', ['4-4-2', '4-3-3']]
  ]) {
    assert.ok(page.includes('href="#' + id + '"'))
    const example = page.split('<article id="' + id + '"')[1].split('</article>')[0]
    assert.doesNotMatch(example.split('>')[0], /hidden/)
    assert.ok(example.includes('href="rotation.html?team=' + team + '&amp;src=formation"'))
    const img = 'images/formation-' + n + '.png'
    assert.ok(example.includes('src="' + img + '"') && example.includes('href="' + img + '" download'))
    const bytes = readFileSync(new URL('../' + img, import.meta.url))
    assert.equal(bytes.readUInt32BE(16), 1080)
    assert.equal(bytes.readUInt32BE(20), 1350)
    const pairs = Array.from(example.matchAll(/<dt>([\d-]+)<\/dt>\s*<dd>(.*?)<\/dd>/g))
    assert.deepEqual(pairs.map(p => p[1]), shapes)
    for (const [, shape, row] of pairs) {
      const lines = row.split(' / ').map(s => s.match(/\d+/g).map(Number))
      assert.deepEqual(lines.map(s => s.length), shape.split('-').map(Number))
      assert.deepEqual(lines.flat().sort((a, b) => a - b), Array.from({ length: n - 1 }, (_, i) => i + 2))
    }
  }
})

test('대표 주소, 홈·교대표 링크와 설치 경로가 공개 화면을 가리킨다', () => {
  const page = read('formation.html')
  assert.ok(page.includes('rel="canonical" href="' + site + '/formation.html"'))
  assert.ok(page.includes('content="app-id=6758687299"'))
  assert.ok(page.includes('href="https://apps.apple.com/kr/app/id6758687299"'))
  const play = new URL(page.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'), 'formation')
  assert.ok(page.includes('href="https://app.moaplay.co.kr/"'))
  for (const from of ['index', 'rotation', 'lineup-video', 'futsal-10']) {
    assert.match(read(from + '.html'), /href="formation\.html(?:#(?:f5|f6|s11))?"/)
  }
  assert.ok(read('sitemap.xml').includes('<loc>' + site + '/formation.html</loc>'))
})

test('영상 사이트맵의 표지와 재생 주소가 실제 시청 페이지와 같다', () => {
  const sitemap = read('sitemap.xml')
  assert.ok(sitemap.includes('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"'))
  const entry = sitemap.split('<url>').find(url => url.includes('<loc>' + site + '/lineup-video.html</loc>'))
  const video = JSON.parse(read('lineup-video.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  for (const [name, value] of Object.entries({
    thumbnail_loc: video.thumbnailUrl, title: video.name, description: video.description,
    content_loc: video.contentUrl, duration: video.duration.slice(2, -1)
  })) {
    assert.ok(entry.includes('<video:' + name + '>' + value + '</video:' + name + '>'), name)
  }
})
