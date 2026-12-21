import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const bytes = name => readFileSync(new URL('../' + name, import.meta.url))
const read = name => bytes(name).toString()
const site = 'https://www.moaplay.co.kr'

test('파비콘의 기본 경로는 원본 192px 앱 아이콘을 담고, 설치 안내 페이지에서도 같은 파일을 제공한다', () => {
  const ico = bytes('favicon.ico')
  assert.deepEqual([...ico.subarray(0, 10)], [0,0,1,0,1,0,192,192,0,0])
  assert.equal(ico.readUInt32LE(14), ico.length - 22)
  assert.equal(ico.readUInt32LE(18), 22)
  const png = bytes('images/icon-192.png')
  assert.ok(png.equals(ico.subarray(22)))
  assert.equal(png.readUInt32BE(16), 192)
  assert.equal(png.readUInt32BE(20), 192)
  const locations = Array.from(read('sitemap.xml').matchAll(/<loc>(.+?)<\/loc>/g), match => new URL(match[1]))
  for (const loc of locations) {
    assert.equal(loc.origin, site)
    const page = read(loc.pathname.slice(1) || 'index.html')
    assert.match(page, /rel="apple-touch-icon"[^>]+href="images\/icon-192.png"/)
    assert.match(page, /rel="icon"[^>]+href="images\/icon-192.png"/)
  }
})

test('첫 선발 배치는 기존 포메이션 그림의 세 가지 인원과 여섯 배치를 그대로 따른다', async () => {
  const { formats, pitch } = await import('../lineup.mjs')
  assert.deepEqual(Object.keys(formats).sort(), ['f5','f6','s11'])
  for (const [id, n] of [['s11', 11], ['f6', 6], ['f5', 5]]) {
    const article = read('formation.html').split('<article id="' + id + '"')[1].split('</article>')[0]
    const pairs = Array.from(article.matchAll(/<dt>([\d-]+)<\/dt>\s*<dd>(.*?)<\/dd>/g))
    assert.equal(pairs.length, 2)
    assert.equal(formats[id].size, n)
    for (const [,shape,desc] of pairs) {
      const rows = pitch(id, shape)
      assert.deepEqual(rows, [[1], ...desc.split(' / ').map(row => row.match(/\d+/g).map(Number))])
      assert.deepEqual(rows.flat().sort((a,b) => a-b), Array.from({length:n},(_,i) => i+1))
    }
  }
})

test('포지션과 선수를 구분하고 두 자리의 선택을 바꾸거나 한 단계씩 되돌린다', async () => {
  const { newBoard, selectSlot, undo, lineupRows } = await import('../lineup.mjs')
  let board = newBoard('s11')
  const orig = structuredClone(board)
  assert.equal(board.shape, '4-4-2')
  board = selectSlot(board, 11)
  assert.equal(board.picked, 11)
  assert.deepEqual(selectSlot(board, 11), orig)
  board = selectSlot(board,1)
  assert.equal(board.picked, null)
  assert.equal(lineupRows(board)[0][0].number, 11)
  assert.equal(lineupRows(board).at(-1)[1].number, 1)
  const changed = selectSlot(selectSlot(board, 9), 10)
  const switched = {...changed,shape:'4-3-3'}
  assert.deepEqual(lineupRows(switched).at(-1).map(e=>e.number), [9,1,10])
  assert.deepEqual(undo(changed), board)
  assert.deepEqual(undo(board), orig)
  assert.deepEqual(undo(orig), orig)
  for (const size of ['f5','f6','s11']) {
    let current = newBoard(size)
    for (let n=0; n<80; n++)
      current = selectSlot(selectSlot(current,1),n%(current.order.length-1)+2)
    assert.equal(current.history.length, 30)
    assert.deepEqual([...current.order].sort((a,b)=>a-b), newBoard(size).order)
  }
})

test('명단을 기기에만 두고 이름 수나 길이가 맞지 않을 때는 내보내기 전에 알린다', async () => {
  const { parseRoster, newBoard, lineupRows, selectSlot } = await import('../lineup.mjs')
  const input = '  하나,\n두리\r\n셋\t넷,  다섯, '
  const { names, error } = parseRoster(input,5)
  assert.equal(error, '')
  assert.deepEqual(names,['하나','두리','셋','넷','다섯'])
  assert.equal(parseRoster('',5).error, '')
  assert.match(parseRoster('가,나,다,라',5).error,/4명/)
  assert.match(parseRoster('가,나,다,라,마,바',5).error,/6명/)
  assert.match(parseRoster('일곱글자넘어요,나,다,라,마',5).error,/1번/)
  assert.equal(parseRoster('이름,이름,세번째,넷,다섯',5).error,'')
  assert.ok(parseRoster('이름,이름,세번째,넷,다섯',5).duplicate)
  assert.equal(parseRoster('이름,이\u200b름,하나,넷,\u202e다섯',5).names[4],'다섯')
  const swap = selectSlot(selectSlot(newBoard('f5'), 1), 3)
  assert.equal(lineupRows(swap,names)[0][0].label, '셋')
  assert.equal(lineupRows(swap)[0][0].label, '골키퍼')
})

test('설치 안내와 검색용 대표 주소를 제공하고 명단은 서버 또는 링크로 전달하지 않는다', () => {
  const page = read('lineup.html')
  assert.ok(page.includes('rel="canonical" href="' + site + '/lineup.html"'))
  assert.match(page, /<title>축구 라인업 짜기/)
  assert.match(page, /content="app-id=6758687299"/)
  assert.match(page, /https:\/\/apps\.apple\.com\/kr\/app\/id6758687299/)
  assert.match(page, /https:\/\/app\.moaplay\.co\.kr\//)
  assert.match(page, /connect-src 'none'/)
  assert.match(page, /form-action 'none'/)
  assert.match(page, /<noscript>/)
  assert.doesNotMatch(page, /<form|<iframe|src="https?:/)
  const play = new URL(page.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(play.searchParams.get('referrer'),'utm_source=moa_lineup&utm_medium=referral&utm_campaign=starters')
  assert.match(read('sitemap.xml'), /<loc>https:\/\/www.moaplay.co.kr\/lineup.html<\/loc>/)
  for (const src of ['index', 'formation', 'lineup-video', 'rotation'])
    assert.match(read(src+'.html'), /href="lineup\.html(#(s11|f5|f6))?"/)
  for (const src of ['lineup.mjs','lineup-ui.mjs','lineup-card.mjs'])
    assert.doesNotMatch(read(src), /localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(|innerHTML|indexedDB|document.cookie/)
})

test('인원별 4쿼터 표는 교대표 계산과 같고, 누르면 같은 인원의 교대표가 열린다', async () => {
  const { rotation, readSettings } = await import('../rotation.mjs')
  const section = read('lineup.html').split('<section id="quarters"')[1].split('</section>')[0]
  const rows = [...section.matchAll(/<tr><th scope="row"><a href="([^"]+)" aria-label="(\d+)명 교대표 보기">(\d+)명<\/a><\/th><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
  assert.deepEqual(rows.map(row => Number(row[3])), Array.from({ length: 11 }, (_, i) => i + 12))
  const written = cell => [...cell.matchAll(/<span>(\d+)명 (\d)쿼터<\/span>/g)].map(m => [Number(m[1]), Number(m[2])])
  const counted = counts => [...new Set(counts)].sort((a, b) => b - a).map(q => [counts.filter(n => n === q).length, q])
  for (const [, href, name, label, shared, fixed] of rows) {
    const total = Number(label)
    assert.equal(name, label)
    const url = new URL(href, site)
    assert.equal(url.pathname + url.search, '/rotation.html?src=lineup')
    assert.deepEqual(readSettings(url.hash), { size: 11, total, periods: 4, minutes: 25, keepers: 0, offset: 0 })
    assert.deepEqual(written(shared), counted(rotation({ size: 11, total, periods: 4, keepers: 0 }).counts))
    const { counts } = rotation({ size: 11, total, periods: 4, keepers: 1 })
    assert.equal(counts[0], 4)
    assert.deepEqual(written(fixed), counted(counts.slice(1)))
  }
  assert.match(section, /href="team-draw\.html"/)
  assert.match(section, /href="team-guide\.html#attendance"/)
  assert.match(read('team-guide.html'), /<section id="attendance"/)
})

test('11인제 표는 풋살을 고르면 숨기고, 다른 화면에서 온 링크는 표 자리에서 열린다', () => {
  assert.match(read('lineup.html'), /<section id="quarters"[^>]*data-practice="s11"/)
  assert.match(read('lineup-ui.mjs'), /querySelectorAll\('\[data-practice\]'\)/)
  assert.match(read('lineup-ui.mjs'), /initial === 'quarters'\) byId\('quarters'\)\.scrollIntoView\(\)/)
  assert.match(read('rotation.html'), /href="lineup\.html#quarters"/)
  assert.match(read('rotation-ui.mjs'), /source === 'lineup'\s*\? '고른 인원으로 열었어요\./)
})

test('블로그 글에서 연 교대표는 글의 예시라고 알리고, 설치 출처를 블로그로 남긴다', () => {
  const ui = read('rotation-ui.mjs')
  assert.match(ui, /'lineup', 'blog'\]\.includes\(source\)/)
  assert.match(ui, /source === 'blog'\s*\? '블로그 글의 예시로 열었어요\./)
})
