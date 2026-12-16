import test from 'node:test'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { timetable, teamRotation } from '../timetable.mjs'
import { readSettings, rotation } from '../rotation.mjs'

const sample = { start: '20:00', booking: 60, periods: 5, rest: 2, prep: 0, cleanup: 0 }

test('60분 대관에서 쉬는 시간은 네 번, 남은 2분은 정리 시간이다', () => {
  const plan = timetable(sample)
  assert.equal(plan.minutes, 10)
  assert.equal(plan.play, 50)
  assert.equal(plan.breaks, 8)
  assert.equal(plan.finish, 2)
  assert.equal(plan.interval, '20:00~21:00')
  assert.deepEqual(plan.rounds, [
    '20:00~20:10', '20:12~20:22', '20:24~20:34', '20:36~20:46', '20:48~20:58',
  ])
})

test('자정을 넘으면 경기와 대관에 다음 날을 표시하고 정리 시간을 보장한다', () => {
  const plan = timetable({ ...sample, start: '23:52', prep: 3, cleanup: 4 })
  assert.equal(plan.interval, '23:52~다음 날 00:52')
  assert.equal(plan.rounds[0], '23:55~다음 날 00:04')
  assert.equal(plan.rounds.at(-1), '다음 날 00:39~00:48')
  assert.equal(plan.finish, 4)
  assert.equal(timetable({ ...sample, start: '23:00' }).interval, '23:00~다음 날 00:00')
})

test('시각과 정수 범위를 검사하고 쿼터마다 적어도 1분이 남아야 한다', () => {
  for (const [key, values] of Object.entries({
    start: ['', null, '24:00', '2:04', '12:60', '12:33:00', '20:30\n', '20:00 장소'],
    booking: [null, 0, -1, 361, 61.5, '60', Infinity],
    periods: [0, 1, 2.5, 9, 900000000],
    rest: [-1, 1.5, 14], prep: [-1, 0.2, 48], cleanup: [NaN, -1, 48],
  })) {
    for (const value of values) assert.throws(() => timetable({ ...sample, [key]: value }), RangeError)
  }
  const tight = timetable({ ...sample, booking: 13 })
  assert.equal(tight.minutes, 1)
  assert.equal(tight.finish, 0)
})

test('팀 대화방에는 사용자가 확인한 경기 시각과 참석 안내만 복사한다', () => {
  const plan = timetable({ ...sample, place: '비공개', names: '선수이름', url: 'https://example.org/' })
  assert.equal(plan.notice, [
    '[경기 시간표] 20:00~21:00',
    '10분씩 5쿼터 · 중간 휴식 2분씩',
    ...plan.rounds.map((span, i) => (i + 1) + '쿼터 ' + span),
    '정리 2분',
    '몇 쿼터부터 뛸 수 있는지 알려 주세요.',
  ].join('\n'))
  const noBreak = timetable({ ...sample, rest: 0 })
  assert.equal(noBreak.minutes, 12)
  assert.doesNotMatch(noBreak.notice, /준비|정리|휴식 0분/)
  assert.match(timetable({ ...sample, prep: 5 }).notice, /준비 5분/)
})

test('6인제 10명의 교대표는 30분씩, 시작 시각과 입력한 다른 정보는 전달하지 않는다', () => {
  const plan = timetable(sample)
  const next = teamRotation(plan, 6, 10)
  assert.equal(next.href, '/rotation.html?src=team#r1=6-10-5-10-0-0')
  assert.match(next.summary, /10명 모두 3쿼터\(30분\)/)
  assert.equal(teamRotation(timetable({ ...sample, booking: 240 }), 6, 10), null)
  assert.notEqual(teamRotation(timetable({ ...sample, booking: 233 }), 6, 10), null)
  for (const [size, total] of [[0,10], [4,8], [6,5], [6,31], [5,8.9], [11,Infinity]]) {
    assert.throws(() => teamRotation(plan, size, total), RangeError)
  }
})

test('2~8쿼터, 모든 팀 크기의 교대표가 원래 계획을 보존하고 빠진 선수도 드러낸다', () => {
  for (let periods = 2; periods <= 8; periods++) {
    const plan = timetable({ ...sample, periods, booking: 90 })
    for (let size = 5; size <= 11; size++) for (let total = size; total <= 30; total++) {
      const {href,summary} = teamRotation(plan, size, total)
      const state = readSettings(new URL(href, 'https://www.moaplay.co.kr').hash)
      assert.deepEqual(state, { size, total, periods, minutes: plan.minutes, offset: 0, keepers: 0 })
      const {counts} = rotation(state)
      assert.equal(counts.reduce((sum,n) => sum + n * plan.minutes, 0), size * plan.play)
      assert.equal(summary.includes('출전하지 못해요'), counts.includes(0))
    }
  }
})

test('시간표는 대관 안에 끝나고 정리 시간에 남긴 분은 쿼터 수 미만이다', () => {
  for (const booking of [15,30,45,60,75,90,105,120,150,180,240,360]) {
    for (let periods = 2; periods <= 8; periods++) {
      for (const rest of [0,1,2,3,4,5,10,15]) {
        for (const prep of [0,2,5,10,15]) for (const cleanup of [0,2,5,10]) {
          const options = { ...sample, booking, periods, rest, prep, cleanup }
          if (booking < periods + rest * (periods - 1) + prep + cleanup) {
            assert.throws(() => timetable(options), RangeError)
            continue
          }
          const t = timetable(options)
          assert.ok(t.minutes > 0 && Number.isInteger(t.minutes))
          assert.equal(t.rounds.length, periods)
          assert.equal(t.play + t.breaks + prep + t.finish, booking)
          assert.ok(t.finish >= cleanup && t.finish < cleanup + periods)
        }
      }
    }
  }
})

test('네 경로에서 경기 시간표를 찾을 수 있고 각 스토어는 고정된 주소를 쓴다', () => {
  const text = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
  for (const file of ['index.html', 'rotation.html', 'futsal-10.html']) {
    assert.ok(text(file).includes('href="timetable.html"'),file)
  }
  const canonical = 'https://www.moaplay.co.kr/timetable.html'
  assert.ok(text('sitemap.xml').includes('<loc>' + canonical + '</loc>'))
  const html = text('timetable.html')
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'))
  assert.ok(html.includes('name="apple-itunes-app" content="app-id=6758687299"'))
  assert.ok(html.includes('href="https://apps.apple.com/kr/app/id6758687299"'))
  const play = new URL(html.match(/href="(https:\/\/play\.google\.com\/[^"]+)"/)[1].replaceAll('&amp;', '&'))
  assert.equal(play.searchParams.get('id'),'com.moasoccer.lineup')
  assert.equal(play.searchParams.get('referrer'),'utm_source=moa_timetable&utm_medium=referral&utm_campaign=pregame')
  assert.match(html, /connect-src 'none'; form-action 'none'/)
  assert.match(html, /name="referrer" content="no-referrer"/)
  const image = readFileSync(new URL('../images/timetable.png', import.meta.url))
  assert.equal(image.subarray(1, 4).toString(), 'PNG')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
})
