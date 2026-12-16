import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('홈 설치 버튼을 그릴 때 외부 스타일시트나 웹 폰트를 기다리지 않는다', () => {
  const head = html.split('</head>')[0]
  const deps = head.match(/<link\b[^>]*>/gi) ?? []
  for (const link of deps) {
    if (/\brel=["']stylesheet["']|\bas=["']font["']/i.test(link)) {
      assert.doesNotMatch(link, /\bhref=["'](?:https?:)?\/\//i)
    }
  }
  assert.doesNotMatch(head, /(?:@import\s+|@font-face\s*{[^}]*?)\s*(?:url\()?\s*['"]?(?:https?:)?\/\//i)
})

test('설치 경로 두 개와 웹 시작 버튼을 초기 HTML에 제공한다', () => {
  const buttons = html.match(/<div class="hero-buttons">([\s\S]*?)<\/div>/)?.[1] ?? ''
  const links = [...buttons.matchAll(/<a\s+href="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')))
  assert.deepEqual(links.map(u => u.origin + u.pathname), [
    'https://apps.apple.com/kr/app/id6758687299',
    'https://play.google.com/store/apps/details',
    'https://app.moaplay.co.kr/',
  ])
  assert.equal(links[1].searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(links[1].searchParams.get('referrer'), 'utm_source=moa_home&utm_medium=referral&utm_campaign=landing')
})
