import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { renderSVG } from '../vendor/uqr.mjs'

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

const home = 'https://www.moaplay.co.kr/'

test('PC용 QR은 외부 생성 서비스 없이 공식 홈의 고정 설치 경로만 연다', () => {
  assert.match(html, /images\/home-install-qr\.svg/)
  assert.match(html, /모아 축구/)
  assert.equal(
    readFileSync(new URL('../images/home-install-qr.svg', import.meta.url), 'utf8').trim(),
    renderSVG(home + '?qr=pc', { ecc: 'Q', border: 4, pixelSize: 4 }),
  )
})

test('QR의 고정 주소만 두 Play 링크에 표시하고 임의 입력은 스토어로 전달하지 않는다', () => {
  const script = html.match(/<script id="home-install-source">([\s\S]*?)<\/script>/)?.[1]
  assert.ok(script)
  for (const search of ['', '?qr=pc', '?qr=other', '?qr=pc&qr=pc', '?qr=pc&team=example']) {
    const links = [...html.matchAll(/href="(https:\/\/play\.google\.com\/[^"]+)"/g)].map(m => ({ href: m[1].replaceAll('&amp;', '&') }))
    assert.equal(links.length, 2)
    runInNewContext(script, { URL, location: { search }, document: { querySelectorAll: () => links } })
    const referrer = search === '?qr=pc'
      ? 'utm_source=moa_home&utm_medium=qr&utm_campaign=desktop'
      : 'utm_source=moa_home&utm_medium=referral&utm_campaign=landing'
    for (const { href } of links) {
      const link = new URL(href)
      assert.equal(link.origin + link.pathname, 'https://play.google.com/store/apps/details')
      assert.deepEqual([...link.searchParams], [['id', 'com.moasoccer.lineup'], ['referrer', referrer]])
    }
  }
})

const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]))
const site = graph.find(node => node['@type'] === 'WebSite')
const brand = graph.find(node => node['@type'] === 'Organization')
const app = graph.find(node => node['@type'] === 'SoftwareApplication')

test('사이트 이름과 앱 발행자가 www 대표 주소 하나와 moa 이름을 쓴다', () => {
  const canonical = html.match(/<link rel="canonical"\s+href="([^"]+)"/)?.[1]
  assert.equal(canonical, home)
  for (const node of [site, brand, app]) {
    assert.equal(node?.['@context'], 'https://schema.org')
    assert.equal(node.url, canonical)
    assert.equal(node.name, 'moa')
    assert.equal(node.alternateName, '모아')
  }
  assert.equal(brand['@id'], home + '#organization')
  assert.equal(app.publisher['@id'], brand['@id'])
  assert.equal(site.publisher['@id'], brand['@id'])
  assert.equal(app.downloadUrl, 'https://apps.apple.com/kr/app/id6758687299')
  assert.equal(app.installUrl, 'https://play.google.com/store/apps/details?id=com.moasoccer.lineup')
})

test('검색용 공식 채널은 홈페이지에 보이는 운영 계정과 같다', () => {
  const contacts = [
    'https://www.instagram.com/playwith_moa_kr/',
    'https://www.facebook.com/profile.php?id=61591988492975',
    'https://www.youtube.com/@playwith_moa_kr',
    'https://blog.naver.com/playwith_moa_kr',
  ]
  const list = html.match(/<ul class="footer-links" aria-label="moa 공식 채널">([\s\S]*?)<\/ul>/)?.[1] ?? ''
  const urls = [...list.matchAll(/<a href="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(urls, contacts)
  assert.deepEqual(brand.sameAs, contacts)
  assert.equal([...list.matchAll(/rel="me noreferrer"/g)].length, contacts.length)
  assert.doesNotMatch(list, /<iframe|<script|onclick=/)
})

test('공개 안내와 도구에서 명단이나 설정을 넘기지 않고 의견 보내기를 새 탭으로 연다', () => {
  for (const page of ['index', 'rotation', 'lineup-video', 'lineup', 'formation', 'team-guide', 'timetable', 'futsal-10', 'three-teams', 'team-draw', 'season', 'futsal-positions']) {
    const source = readFileSync(new URL('../' + page + '.html', import.meta.url), 'utf8')
    const footer = source.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? ''
    const links = [...footer.matchAll(/<a\b([^>]*)>개발자에게 의견 보내기<\/a>/g)]
    assert.equal(links.length, 1, page)
    const attrs = links[0][1]
    assert.match(attrs, /href="https:\/\/app\.moaplay\.co\.kr\/faq\.html#feedback"/, page)
    assert.match(attrs, /target="_blank"/, page)
    assert.match(attrs, /rel="noopener noreferrer"/, page)
    assert.match(attrs, /referrerpolicy="no-referrer"/, page)
  }
})
