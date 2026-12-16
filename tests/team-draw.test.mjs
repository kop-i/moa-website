import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { prepare, draw, exchange, announcement } from '../team-draw.mjs'

const ascending = (a,b) => a - b
function verify(config, teams) {
  assert.equal(teams.length, config.teams)
  assert.deepEqual(teams.flat().sort(ascending), config.players.slice().sort(ascending))
  const sizes = teams.map(t => t.length)
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1)
  for (const t of teams) {
    assert.ok(t.filter(n => config.keepers.includes(n)).length <= 1)
    assert.deepEqual(t, t.slice().sort(ascending))
  }
}
test('2~3팀, 팀당 최소 두 명. 모든 선수가 한 팀에만 들어가고 골키퍼는 흩어진다', () => {
  for (const teams of [2,3]) for (let count = teams * 2; count <= 36; count++) {
    for (let k = 0; k <= teams; k++) {
      const keepers = Array.from({length:k}, (_,i) => i+1).join(', ')
      const config = prepare({ teams, count, keepers })
      const before = structuredClone(config)
      for (const rng of [() => 0, () => 0.999999, Math.random]) verify(config, draw(config, rng))
      assert.deepEqual(config, before)
    }
  }
})
test('인원이 홀수일 때 A팀에 매번 여분을 주거나 첫 골키퍼를 고정하지 않는다', () => {
  const config = prepare({ teams:3, count:16, keepers:'1 2 3' })
  const team = new Set(), keeper = new Set()
  for (const v of [0,.4,.7,.99]) {
    const groups = draw(config, () => v)
    team.add(groups.findIndex(g => g.length === 6))
    keeper.add(groups.findIndex(g => g.includes(1)))
  }
  assert.equal(team.size, 3)
  assert.equal(keeper.size, 3)
})
test('등번호를 직접 입력할 때는 인원 칸을 무시한다. 선행 0은 한 번호로 취급한다', () => {
  const config = prepare({ teams:'2', count:'12', numbers:'0 09, 15\n24，50\t99', keepers:'99,0' })
  assert.deepEqual(config.players, [0,9,15,24,50,99])
  assert.deepEqual(config.keepers,[99,0])
  verify(config,draw(config))
})
test('인원, 등번호, 중복, 명단 밖 골키퍼가 잘못되면 임의로 바꾸지 않는다', () => {
  const base = { teams:2, count:12 }
  for (const bad of [{teams:1},{teams:4},{teams:3,count:5},{count:37},{count:'8명'},{count:'1e1'},
    {count:3.5},{count:''},{numbers:''},{numbers:'  '},{numbers:'00, 0, 9, 7'},
    {numbers:'1 01 2 3'},{numbers:'7 8 9 <b>'},{numbers:'0 42 -1 9'},{numbers:'7 11 12 100'},
    {numbers:'7 11 12 22',keepers:'2'},{keepers:'1 01'}, {keepers:'2 3 4'}, {keepers:'가'},
    {keepers:'0'}, {keepers:'1;3'}, {keepers:'13'}]) {
    assert.throws(() => prepare({...base,...bad}),RangeError,JSON.stringify(bad))
  }
})
test('팀 간 교환은 이전 명단을 보존한다. 골키퍼 두 명을 같은 팀에 두지 않는다', () => {
  const teams = [[1,4,5],[2,6,7],[3,8,9]]
  const keepers = [1,2]
  assert.deepEqual(exchange(teams,keepers,4,7), [[1,5,7],[2,4,6],[3,8,9]])
  assert.deepEqual(exchange(teams,keepers,1,2), [[2,4,5],[1,6,7],[3,8,9]])
  assert.deepEqual(exchange(teams,keepers,1,8), [[4,5,8],[2,6,7],[1,3,9]])
  assert.throws(() => exchange(teams,keepers,1,6), /골키퍼/)
  assert.throws(() => exchange(teams,keepers,99,8),RangeError)
  assert.throws(() => exchange(teams,keepers,4,5),RangeError)
  assert.deepEqual(teams, [[1,4,5],[2,6,7],[3,8,9]])
})
test('복사한 팀 공지에는 번호, 인원, 골키퍼만 담는다', () => {
  assert.equal(announcement([[1,3,5],[2,4]],[1]),'팀 편성 · 5명\nA팀 (3명) · 1번(골키퍼), 3번, 5번\nB팀 (2명) · 2번, 4번')
  assert.match(announcement([[0,9],[4,8],[1,6]],[0,4,6]),/C팀 \(2명\) · 1번, 6번\(골키퍼\)$/)
})
test('검색과 공지에서 저장 없는 도구로 이동하고 스토어 및 시간표로 이어진다', () => {
  const read = file => readFileSync(new URL('../' + file,import.meta.url),'utf8')
  const html = read('team-draw.html')
  assert.ok(read('index.html').includes('href="team-draw.html"'))
  assert.ok(read('three-teams.html').includes('href="team-draw.html#three"'))
  const canonical = 'https://www.moaplay.co.kr/team-draw.html'
  assert.equal(read('sitemap.xml').split('<loc>' + canonical + '</loc>').length,2)
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.match(html,/축구 팀 짜기/)
  assert.ok(html.includes("connect-src 'none'; form-action 'none'"))
  assert.equal(html.split('href="https://apps.apple.com/kr/app/id6758687299"').length,2)
  const play = new URL(html.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'),'com.moasoccer.lineup')
  assert.equal(play.searchParams.get('referrer'),'utm_source=moa_team_draw&utm_medium=referral&utm_campaign=pregame')
  for (const link of ['timetable.html','three-teams.html','https://app.moaplay.co.kr/faq.html#feedback']) {
    assert.ok(html.includes('href="' + link + '"'),link)
  }
  const img = readFileSync(new URL('../images/team-draw.png',import.meta.url))
  assert.equal(img.readUInt32BE(16),1200)
  assert.equal(img.readUInt32BE(20),630)
  assert.equal(html.split('content="https://www.moaplay.co.kr/images/team-draw.png"').length,3)
  const source = read('team-draw-ui.mjs')
  assert.doesNotMatch(source, /(?:local|session)Storage|innerHTML|indexedDB|fetch\(|document\.cookie|XMLHttpRequest|location\.(?:href|search|replace|assign)|history\./)
})
