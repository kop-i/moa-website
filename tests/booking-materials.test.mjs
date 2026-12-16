import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { teamRotation, timetable } from '../timetable.mjs'
import { readSettings, rotation } from '../rotation.mjs'

const asset = path => readFileSync(new URL('../' + path, import.meta.url))
const page = path => asset(path).toString('utf8')
const downloads = html => [...html.matchAll(/<a href="([^"]+)" download>([^<]+)<\/a>/g)]
  .map(([, path, label]) => [path, label])
const bookingFiles = [['images/futsal-60.png', '10분×5 이미지'], ['moa-60.pdf', '10분×5 PDF']]

test('60분 대관과 순수 경기 60분의 출전 시간 및 내려받기 링크를 분리한다', () => {
  const ten = page('futsal-10.html')
  const play = ten.split('id="play-60"')[1].split('</section>')[0]
  const booking = ten.split('id="book-60"')[1].split('</section>')[0]
  assert.ok(play.includes('36분'))
  assert.deepEqual(downloads(play), [['images/futsal-10.png', '12분×5 이미지'], ['moa-futsal-10.pdf', '12분×5 PDF']])
  assert.ok(booking.includes('30분'))
  assert.deepEqual(downloads(booking), bookingFiles)
  assert.equal(downloads(ten).length, 4)
})

test('인원이나 시간을 바꿔도 자료는 저녁 8시 고정 예시로 안내하며 두 곳에서 같은 파일을 받는다', () => {
  const tips = page('timetable.html').split('id="tips"')[1].split('</article>')[0]
  const booking = page('futsal-10.html').split('id="book-60"')[1].split('</section>')[0]
  for (const section of [tips, booking]) {
    assert.match(section, /20시.{0,20}예시/)
    assert.ok(section.includes('정리 2분'))
    assert.deepEqual(downloads(section), bookingFiles)
  }
  assert.match(tips, /6인제.{0,8}10명/)
  const png = asset(bookingFiles[0][0])
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
  assert.equal(asset(bookingFiles[1][0]).subarray(0, 5).toString(), '%PDF-')
})

test('인쇄본의 다섯 경기 시작·종료 시각과 선수 번호를 시간표와 교대표에서 재현한다', () => {
  const plan = timetable({ start: '20:00', booking: 60, periods: 5, rest: 2, prep: 0, cleanup: 0 })
  const {href} = teamRotation(plan, 6, 10)
  const settings = readSettings(new URL(href, 'https://www.moaplay.co.kr').hash)
  const {counts, rounds} = rotation(settings)
  assert.equal(plan.breaks, 8)
  assert.equal(plan.finish, 2)
  assert.deepEqual(counts.map(n => n * settings.minutes), Array(10).fill(30))
  assert.deepEqual(rounds.map(({keeper, field, rest}, n) => [plan.rounds[n], keeper, field, rest]), [
    ['20:00~20:10', 1, [2,3,4,5,6], [7,8,9,10]],
    ['20:12~20:22', 7, [1,2,8,9,10], [3,4,5,6]],
    ['20:24~20:34', 3, [4,5,6,7,8], [1,2,9,10]],
    ['20:36~20:46', 9, [1,2,3,4,10], [5,6,7,8]],
    ['20:48~20:58', 5, [6,7,8,9,10], [1,2,3,4]],
  ])
})

test('3시간 고정 예시의 내려받기와 교대표가 60분 예시 및 사용자 입력과 분리된다', () => {
  const html = page('timetable.html')
  const six = html.match(/<article id="six">([\s\S]*?)<\/article>/)?.[1]
  assert.ok(six, '3시간 대관 예시가 필요합니다.')
  assert.match(html, /href="#tips"[^>]*>[^<]*60분[^<]*3시간/)
  assert.match(six, /3시간[^<]+6쿼터/)
  assert.match(six, /11인제[^<]+16명/)
  assert.match(six, /8시[^<]+예시/)
  assert.match(six, /25분씩[^<]+5분씩[^<]+정리 5분/)
  assert.match(six, /125분[^<]+100분/)
  assert.deepEqual(downloads(six), [['images/soccer-180.png', '25분×6 이미지'], ['moa-180.pdf', '25분×6 PDF']])
  const png = asset('images/soccer-180.png')
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
  assert.equal(asset('moa-180.pdf').subarray(0, 5).toString(), '%PDF-')
  const plan = timetable({ start: '08:00', booking: 180, periods: 6, rest: 5, prep: 0, cleanup: 5 })
  const {href} = teamRotation(plan, 11, 16)
  assert.ok(six.includes('href="' + href.slice(1) + '"'))
  assert.equal(downloads(html).length, 4)
  assert.match(html, /경기 관리 권한[^<]+/)
  assert.match(html, /쿼터 수[^<]+6[^<]+6Q/)
  assert.match(six, /긴급 골키퍼[^<]+출전량/)
  assert.match(html, /같은 쿼터[^<]+다시[^<]+교체/)
  assert.match(html, /결과 기록 권한[^<]+심판 배정/)
})

test('16명이 6쿼터를 뛸 때 인쇄물의 선수 번호와 시간, 연속 휴식 여부가 맞는다', () => {
  const plan = timetable({ start: '08:00', booking: 180, periods: 6, rest: 5, prep: 0, cleanup: 5 })
  assert.deepEqual([plan.play, plan.breaks, plan.finish], [150, 25, 5])
  const {href} = teamRotation(plan, 11, 16)
  assert.equal(href, '/rotation.html?src=team#r1=11-16-6-25-0-0')
  const settings = readSettings(new URL(href, 'https://www.moaplay.co.kr').hash)
  const {counts, rounds, consecutive} = rotation(settings)
  assert.equal(consecutive, false)
  assert.deepEqual(counts.map(n => n * settings.minutes), [125, 125, ...Array(14).fill(100)])
  assert.deepEqual(rounds.map(({keeper, rest}, i) => [plan.rounds[i], keeper, rest]), [
    ['08:00~08:25', 1, [12,13,14,15,16]],
    ['08:30~08:55', 12, [7,8,9,10,11]],
    ['09:00~09:25', 7, [2,3,4,5,6]],
    ['09:30~09:55', 2, [1,13,14,15,16]],
    ['10:00~10:25', 13, [8,9,10,11,12]],
    ['10:30~10:55', 8, [3,4,5,6,7]],
  ])
})
