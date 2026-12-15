import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { readSettings, rotation } from '../rotation.mjs'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const read = name => file(name).toString('utf8')
const page = () => read('futsal-10.html')
const url = 'https://www.moaplay.co.kr/futsal-10.html'

test('쿼터마다 한 명은 골키퍼, 다섯 명은 필드, 네 명은 휴식이며 안내와 계산기가 일치한다', () => {
  const html = page()
  const rows = [...html.matchAll(/<tr><th scope="row">(\d)Q<\/th><td>(\d+)<\/td><td>([\d ]+)<\/td><td>([\d ]+)<\/td><\/tr>/g)]
  const presets = [...html.matchAll(/href="(rotation\.html\?src=team#r1=[\d-]+)"/g)]
  assert.equal(rows.length, 5)
  assert.equal(presets.length, 3)
  const fixed = readSettings(new URL(presets.pop()[1], url).hash)
  assert.equal(fixed.keepers, 1)
  const [keeper, ...others] = rotation(fixed).counts
  assert.equal(keeper, 5)
  assert.equal(others.filter(n => n === 2).length, 2)
  assert.equal(others.filter(n => n === 3).length, 7)
  for (const [i, [, href]] of presets.entries()) {
    const minutes = [12, 10][i]
    const match = readSettings(new URL(href, url).hash)
    assert.deepEqual(match, {size:6, total:10, periods:5, minutes, keepers:0, offset:0})
    const { counts, rounds, consecutive } = rotation(match)
    assert.deepEqual(counts, Array(10).fill(3))
    assert.equal(consecutive, false)
    rows.forEach(([, n, keeper, field, rest], j) => {
      assert.equal(Number(n), j + 1)
      assert.deepEqual(rounds[j], {keeper: Number(keeper), field: field.split(' ').map(Number), rest: rest.split(' ').map(Number)})
    })
    assert.ok(html.includes((3 * minutes) + '분'))
  }
})

test('홈과 교대표에서 접근하고, 앱 또는 한 장짜리 자료를 열 수 있다', () => {
  const html = page()
  assert.match(read('index.html'), /href="futsal-10\.html"/)
  assert.match(read('rotation.html'), /href="futsal-10\.html"/)
  assert.ok(read('sitemap.xml').includes('<loc>' + url + '</loc>'))
  assert.ok(html.includes('rel="canonical" href="' + url + '"'))
  assert.ok(html.includes('https://apps.apple.com/kr/app/id6758687299'))
  const play = new URL(html.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'), 'futsal10')
  for (const [asset, sig] of [['moa-futsal-10.pdf','25504446'],['images/futsal-10.png','89504e47'],['images/futsal-10-share.jpg','ffd8ff']]) {
    assert.ok(html.includes(asset))
    assert.ok(file(asset).subarray(0,4).toString('hex').startsWith(sig))
  }
  assert.doesNotMatch(html, /<iframe|<script src=|<input|src="https:/)
})

test('선발 연습판에서 10명의 가상 이름으로 6인제 5쿼터 전체 배정을 연습할 수 있다', () => {
  const app = page().match(/<section id="app"[^>]*>([\s\S]*?)<\/section>/)[1]
  const players = app.match(/<textarea id="players"[^>]*readonly[^>]*>([^<]+)<\/textarea>/)?.[1]
  assert.ok(players, '인쇄물이 아닌 체험 영역에 직접 선택할 명단이 필요합니다')
  const names = players.split(',').map(x => x.trim())
  assert.equal(names.length, 10)
  assert.equal(new Set(names).size, 10)
  names.forEach(name => assert.match(name, /^[가-힣]{2}$/))
  for (const word of ['6명', '5쿼터', '전체 배정', '출전 균형', '3쿼터', '여러 명 추가', '연습용 팀']) assert.ok(app.includes(word))
  assert.match(app, /<label for="players">/)
  assert.match(app, /id="copy" hidden>10명 명단 복사<\/button>/)
  assert.match(app, /id="feedback" role="status"/)
  const board = read('lineup.html')
  assert.match(board, /href="futsal-10\.html#app" hidden>/)
  assert.ok(board.includes('골키퍼') && board.includes('비워'))
  assert.match(page(), /<script type="module" src="example-roster\.mjs"/)
  assert.match(read('lineup-video.mjs'), /import '\.\/example-roster\.mjs'/)
})

test('연습 명단에는 배정 적용과 임시 라인업을 보관하는 절차를 구분해 둔다', () => {
  for (const file of ['futsal-10.html', 'lineup-video.html']) {
    const html = read(file)
    assert.match(html, /임시 라인업/)
    assert.match(html, /닫기 전.{0,50}‘일정 등록’/)
  }
})
