import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { threeTeams, teamNotice, teamLink, readTeamLink } from '../three-teams.mjs'
import { readSettings, rotation } from '../rotation.mjs'
import { teamRotation, timetable } from '../timetable.mjs'

const example = { start: '20:00', booking: 120, games: 6, rest: 4, prep: 5, cleanup: 5 }

test('18명 세 팀은 2시간 대관 중 15분씩 네 번 뛰고 두 번 쉰다', () => {
  const plan = threeTeams(example)
  assert.equal(plan.interval, '20:00~22:00')
  assert.equal(plan.minutes, 15)
  assert.equal(plan.teamMinutes, 60)
  assert.deepEqual(plan.rounds, [
    '20:05~20:20', '20:24~20:39', '20:43~20:58',
    '21:02~21:17', '21:21~21:36', '21:40~21:55',
  ])
  assert.deepEqual(plan.matches.map(m => m.resting), ['C','A','B','C','A','B'])
  assert.equal(plan.finish, 5)
  const individual = teamRotation({ minutes: plan.minutes, rounds: plan.matches.filter(m => m.resting !== 'C') }, 6, 7)
  assert.equal(individual.href, '/rotation.html?src=team#r1=6-7-4-15-0-0')
})

test('세 팀 24명의 기본 예시에서 8명 교대표를 열면 모두 45분씩 뛴다', () => {
  const html = readFileSync(new URL('../three-teams.html', import.meta.url), 'utf8')
  const plan = threeTeams(example)
  assert.ok(html.includes('6명 모두 ' + plan.teamGames + '경기(' + plan.teamMinutes + '분)씩 뛰어요.'))
  const rounds = plan.matches.filter(m => m.resting !== 'C')
  assert.deepEqual(rounds.map(m => plan.matches.indexOf(m) + 1), [2, 3, 5, 6])
  for (const total of [7, 8]) {
    const result = teamRotation({ minutes: plan.minutes, rounds }, 6, total)
    assert.ok(html.includes('href="' + result.href.slice(1) + '"'), total + '명 교대표 예시')
    assert.ok(html.includes(result.summary), total + '명 기본 출전 시간')
  }
  const settings = readSettings('#r1=6-8-4-15-0-0')
  const { counts, rounds: matches } = rotation(settings)
  assert.deepEqual(counts.map(n => n * settings.minutes), Array(8).fill(45))
  assert.deepEqual(matches.map(m => m.rest), [[7,8], [5,6], [3,4], [1,2]])
})

test('한 면에서 두 팀씩 만난다. 어느 팀도 세 경기 연속 뛰지 않고 상대별 경기 수가 같다', () => {
  for (const games of [3,6,9,12]) for (const booking of [15,30,60,75,90,120,180,360]) {
    for (const rest of [0,2,3,5,10]) for (const prep of [0,5,11]) {
      const config = { ...example, games, booking, rest, prep }
      if (games + (games - 1) * rest + prep + example.cleanup > booking) {
        assert.throws(() => threeTeams(config), RangeError)
        continue
      }
      const p = threeTeams(config)
      assert.equal(p.minutes * games + p.finish + prep + (games-1)*rest, booking)
      assert.ok(p.finish >= example.cleanup && p.finish < example.cleanup + games)
      assert.equal(p.matches.length, games)
      const pair = { AB: 0, AC: 0, BC: 0 }
      p.matches.forEach(({playing,resting,span}, index) => {
        assert.equal([...playing,resting].sort().join(''), 'ABC')
        assert.equal(span, p.rounds[index])
        pair[[...playing].sort().join('')]++
        if (index >= 2) assert.equal(new Set(p.matches.slice(index-2,index+1).map(m => m.resting)).size, 3)
      })
      assert.deepEqual(Object.values(pair), [games/3,games/3,games/3])
      assert.equal(p.teamMinutes * 3, p.minutes * games * 2)
    }
  }
})

test('자정을 넘는 팀별 공지도 준비·정리·경기별 휴식과 상대를 보존하고 링크나 개인정보는 싣지 않는다', () => {
  const config = { ...example, start: '23:00', place: '위치', names: ['이름'], query: '비공개', booking: 121 }
  const p = threeTeams(config)
  assert.equal(p.matches[3].span, '다음 날 00:02~00:17')
  assert.equal(p.finish, 6)
  const all = teamNotice(p)
  assert.match(all, /A팀 vs B팀 · C팀 휴식/)
  assert.match(all, /팀당 4경기 · 60분/)
  const a = teamNotice(p, 'A')
  assert.match(a, /1경기 23:05~23:20 · B팀과 경기/)
  assert.match(a, /2경기 23:24~23:39 · 휴식/)
  assert.match(a, /준비 5분/)
  assert.match(a, /정리 6분/)
  assert.doesNotMatch(a + all, /위치|이름|https|비공개/)
  assert.throws(() => teamNotice(p,'D'), RangeError)
})

test('공유 주소에는 검증한 시간, 경기 수와 선택 팀만 남는다', () => {
  for (const team of ['', 'A','B','C']) {
    const settings = { ...example, start: '00:01', games: 12, rest: 0 }
    const link = new URL(teamLink({ ...settings, name: '이름' }, team))
    assert.equal(link.origin + link.pathname,'https://www.moaplay.co.kr/three-teams.html')
    assert.equal(link.search, '')
    assert.deepEqual(readTeamLink(link.hash), { settings, team })
    assert.equal(readTeamLink(link.hash + '-extra'), null)
    assert.equal(readTeamLink(link.hash.replace('0001', '2501')), null)
    assert.equal(readTeamLink(link.hash.replace('120-', '1-')), null)
  }
  for (const hash of ['', '#app', '#team', '#t1=2000-120-6-4-5-5-E', '#t1=2000-120-6-4-5-5-A\n']) assert.equal(readTeamLink(hash),null)
  for (const games of [0,'3',2,4,5,7,8,10,11,15,Infinity]) assert.throws(() => threeTeams({...example,games}),RangeError)
  assert.throws(() => teamLink(example,'A&B'),RangeError)
  assert.throws(() => timetable({ ...example, periods: 9 }),RangeError)
})

test('대관 예시로 직접 찾고 공유하며 모바일 설치와 의견 보내기 경로를 유지한다', () => {
  const asset = path => readFileSync(new URL('../' + path, import.meta.url))
  for (const entry of ['index.html', 'timetable.html']) {
    assert.ok(asset(entry).toString().includes('href="three-teams.html"'), entry)
  }
  const base = 'https://www.moaplay.co.kr/three-teams.html'
  assert.equal(asset('sitemap.xml').toString().split('<loc>' + base + '</loc>').length, 2)
  const html = asset('three-teams.html').toString()
  assert.ok(html.includes('rel="canonical" href="' + base + '"'))
  assert.match(html, /name="referrer" content="no-referrer"/)
  assert.match(html, /connect-src 'none'; form-action 'none'/)
  assert.match(html, /name="apple-itunes-app" content="app-id=6758687299"/)
  assert.equal(html.split('href="https://apps.apple.com/kr/app/id6758687299"').length, 2)
  const play = new URL(html.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'), 'com.moasoccer.lineup')
  assert.equal(play.searchParams.get('referrer'), 'utm_source=moa_three_teams&utm_medium=referral&utm_campaign=pregame')
  const fallback = html.split('id="example"')[1].split('</section>')[0]
  for (const m of threeTeams(example).matches) {
    assert.ok(fallback.includes(m.span + ' · ' + m.playing.join('팀 vs ') + '팀 · ' + m.resting + '팀 휴식'))
  }
  const image = asset('images/three-teams.png')
  assert.equal(image.subarray(1, 4).toString(), 'PNG')
  assert.equal(image.readUInt32BE(16), 1200)
  assert.equal(image.readUInt32BE(20), 630)
  for (const key of ['og:image','twitter:image']) {
    assert.ok(html.includes(key + '" content="https://www.moaplay.co.kr/images/three-teams.png"'))
  }
})
