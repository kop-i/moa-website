import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { layouts, names } from '../futsal-positions.mjs'
import { formats } from '../lineup.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const html = read('futsal-positions.html')
const url = 'https://www.moaplay.co.kr/futsal-positions.html'
const count = role => list => list.filter(item => item === role).length

test('배치별 역할이 선발 만들기의 줄과 같다', () => {
  for (const [shape, roles] of Object.entries(layouts)) {
    const format = Object.values(formats).find(f => f.shapes[shape] && f.size === roles.length)
    assert.ok(format, shape)
    assert.equal(roles[0], 'goleiro')
    const row = format.shapes[shape].map(line => line.map(number => roles[number - 1]))
    const kinds = {
      '1-2-1': [['fixo'], ['ala', 'ala'], ['pivo']],
      '3-1': [['ala', 'fixo', 'ala'], ['pivo']],
      '2-2': [['back', 'back'], ['front', 'front']],
      '2-2-1': [['fixo', 'fixo'], ['ala', 'ala'], ['pivo']]
    }
    assert.deepEqual(row, kinds[shape], shape)
  }
})

test('배치 설명의 인원이 그림에 서는 인원과 같다', () => {
  assert.deepEqual([...html.matchAll(/data-layout="([\d-]+)"/g)].map(m => m[1]), Object.keys(layouts))
  assert.deepEqual([...html.matchAll(/<button type="button" data-shape="([\d-]+)"/g)].map(m => m[1]), Object.keys(layouts))
  for (const [shape, roles] of Object.entries(layouts)) {
    const text = html.split('data-layout="' + shape + '"')[1].match(/<strong>(.*?)<\/strong>/)[1]
    const parts = [...text.matchAll(/(\S+) (\d)명/g)].map(m => [m[1], Number(m[2])])
    assert.equal(parts.reduce((sum, [, n]) => sum + n, 1), roles.length, shape)
    for (const [name, n] of parts) {
      const role = Object.keys(names).find(key => names[key] === name)
      assert.equal(count(role)(roles), n, shape + ' ' + name)
    }
  }
})

test('자바스크립트가 없어도 네 역할과 기본 배치를 읽을 수 있다', () => {
  for (const role of ['pivo', 'ala', 'fixo', 'goleiro']) {
    assert.match(html, new RegExp('<li id="' + role + '">\\s*<h3>' + names[role]))
  }
  const court = html.split('id="court"')[1].split('</div>')[0]
  const shown = [...court.matchAll(/class="p(\d)" data-role="(\w+)"( hidden)?>([^<]+)</g)].filter(m => !m[3])
  assert.deepEqual(shown.sort((a, b) => a[1] - b[1]).map(m => m[2]), layouts['1-2-1'])
  for (const [, , role, , text] of shown) assert.equal(text, names[role])
})

test('검색 주소, 공유 그림과 설치 경로가 맞고 입력을 저장하거나 보내지 않는다', () => {
  assert.ok(html.includes('rel="canonical" href="' + url + '"'))
  assert.ok(html.includes('property="og:url" content="' + url + '"'))
  assert.equal(read('sitemap.xml').split('<loc>' + url + '</loc>').length, 2)
  assert.ok([...html.match(/name="description" content="([^"]+)"/)[1]].length <= 80)
  assert.match(html.match(/<title>(.*?)<\/title>/)[1], /^풋살 포지션 이름과 역할 \|/)
  for (const from of ['index', 'formation', 'futsal-10']) assert.ok(read(from + '.html').includes('href="futsal-positions.html"'), from)
  assert.equal(html.split('href="https://apps.apple.com/kr/app/id6758687299"').length, 2)
  const play = new URL(html.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(play.searchParams.get('referrer'), 'utm_source=moa_positions&utm_medium=referral&utm_campaign=futsal')
  for (const [file, width, height] of [['futsal-positions', 1080, 1350], ['futsal-positions-share', 1200, 630]]) {
    const image = readFileSync(new URL('../images/' + file + '.png', import.meta.url))
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height], file)
    assert.ok(html.includes('images/' + file + '.png'))
  }
  assert.ok(html.includes("connect-src 'none'; form-action 'none'"))
  assert.doesNotMatch(html, / style="|<script(?! type="module" src=)/)
  assert.doesNotMatch(read('futsal-positions.mjs'), /(?:local|session)Storage|innerHTML|indexedDB|fetch\(|document\.cookie|XMLHttpRequest|location\.|history\./)
})
