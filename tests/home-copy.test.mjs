import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL('../' + file, import.meta.url))
const home = read('index.html').toString().split('</head>')[0]
const card = read('og-image.html').toString()

function meta(name, head = home) {
  const tags = [...head.matchAll(/<meta\b[^>]+>/gi)].map(([tag]) => tag)
    .filter(tag => tag.match(/\b(?:name|property)="([^"]+)"/)?.[1] === name)
  assert.equal(tags.length, 1, name)
  const value = tags[0].match(/\bcontent="([^"]+)"/)?.[1]
  assert.ok(value, name)
  return value
}

test('사이트맵의 페이지마다 고유한 설명을 쓰고 네이버가 권장하는 80자 이내로 유지한다', () => {
  const urls = [...read('sitemap.xml').toString().matchAll(/<loc>([^<]+)<\/loc>/g)]
  assert.ok(urls.length)
  const descriptions = new Set()
  for (const [, url] of urls) {
    const file = new URL(url).pathname.slice(1) || 'index.html'
    const head = read(file).toString().split('</head>')[0]
    for (const name of ['description', 'og:description']) {
      const value = meta(name, head).trim()
      assert.ok(value && [...value].length <= 80, `${file} ${name} ${[...value].length}자`)
      if (name === 'description') {
        assert.ok(!descriptions.has(value), file)
        descriptions.add(value)
      }
    }
  }
})

test('홈 검색 설명과 공유 미리보기에서 웹 체험과 앱 기능을 구분한다', () => {
  const title = home.match(/<title>([^<]+)<\/title>/)?.[1]
  assert.match(title, /^moa 모아 .+축구 라인업 짜기.*풋살/)
  for (const key of ['title', 'og:title', 'twitter:title']) assert.equal(meta(key), title)
  const text = meta('description')
  assert.match(text, /가입 없이.*선발표.*교대표.*이미지/)
  assert.match(text, /moa 앱.*쿼터.*출전 횟수/)
  for (const key of ['og:description', 'twitter:description']) assert.equal(meta(key), text)
  assert.doesNotMatch(home + card, /1초면|1초<|균등 배분|탭 한 번에 카톡|한 번에 해결합니다/)
})

test('공식 홈페이지를 공유하면 1200×630 한국어 미리보기와 대체 문구를 제공한다', () => {
  assert.match(card, /<html lang="ko">/)
  assert.match(card, /name="robots" content="noindex/)
  assert.ok(card.includes('alt="' + meta('og:image:alt') + '"'))
  assert.doesNotMatch(card, /(?:src|href)="https?:|@import/)
  assert.equal(meta('og:url'), 'https://www.moaplay.co.kr/')
  const url = new URL(meta('og:image'))
  assert.equal(url.origin, 'https://www.moaplay.co.kr')
  assert.equal(meta('twitter:image'), url.href)
  assert.match(meta('og:image:alt'), /moa.*라인업/)
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt'))
  const image = url.pathname.slice(1)
  assert.ok(card.includes('src="' + image + '"'))
  const file = read(image)
  // 이전 공유 글은 원래 주소로 미리보기를 다시 읽을 수 있다.
  assert.ok(read('images/og-image.png').equals(file))
  assert.equal(file.toString('hex', 0, 8), '89504e470d0a1a0a')
  for (const [dim, offset, px] of [['width', 16, 1200], ['height', 20, 630]]) {
    assert.equal(file.readUInt32BE(offset), px)
    assert.equal(meta('og:image:' + dim), String(px))
  }
})
