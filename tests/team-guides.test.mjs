import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import * as planner from '../rotation.mjs'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const html = name => file(name + '.html').toString('utf8')

test('세 팀 예시는 60분 경기로 열고, 직접 고른 쿼터 시간은 유지한다', () => {
  const buttons = [...html('rotation').matchAll(/data-preset="([^"]+)"/g)].map(match => match[1])
  assert.deepEqual(buttons, ['futsal8', 'futsal10', 'soccer16'])
  const values = [[5, 8, 4, 15, 1], [6, 10, 5, 12, 0], [11, 16, 4, 15, 2]]
  for (const [index, team] of buttons.entries()) {
    const [size, total, periods, minutes, keepers] = values[index]
    const settings = { size, total, periods, minutes, keepers, offset: 0 }
    assert.deepEqual(planner.presetSettings(team), settings)
    assert.equal(periods * minutes, 60)
    assert.deepEqual(planner.presetSettings(team, 20), { ...settings, minutes: 20 })
    assert.deepEqual(planner.readSettings(new URL(planner.settingsLink(settings)).hash), settings)
  }
  for (const unknown of [null, '', 'other', 'constructor', '__proto__']) {
    assert.deepEqual(planner.presetSettings(unknown), planner.presetSettings('futsal8'))
  }
})

test('대관팀 안내문의 QR 설정은 10명 모두 30분씩 뛸 때의 순서다', () => {
  const settings = planner.presetSettings('futsal10', 10)
  assert.equal(planner.settingsLink(settings), 'https://www.moaplay.co.kr/rotation.html?src=team#r1=6-10-5-10-0-0')
  const { counts, consecutive } = planner.rotation(settings)
  assert.deepEqual(counts, Array(10).fill(3))
  assert.equal(consecutive, false)
  assert.equal(counts[0] * settings.minutes, 30)
})

test('계산기와 안내문에서 명단이 없는 인쇄본을 받고 예전 주소도 유지한다', () => {
  const calc = html('rotation')
  assert.match(calc, /<noscript>.*href="moa-8-10-16\.pdf".*<\/noscript>/)
  assert.equal((calc.match(/href="moa-8-10-16\.pdf"/g) || []).length, 3)
  const posters = ['moa-futsal-poster.pdf', 'moa-futsal-two-cards.pdf']
  for (const poster of posters) assert.ok(html('futsal-10').includes('href="' + poster + '"'))
  for (const name of ['moa-rotation.pdf', 'moa-8-10-16.pdf', ...posters]) {
    assert.equal(file(name).subarray(0, 5).toString(), '%PDF-')
  }
})

test('공개 페이지마다 Safari 배너에는 moa 앱 번호만 지정한다', () => {
  for (const page of ['index', 'rotation', 'lineup-video', 'futsal-10']) {
    const metas = html(page).match(/<meta name="apple-itunes-app"[^>]*>/g)
    assert.equal(metas?.length, 1, page)
    assert.ok(metas[0].includes('content="app-id=6758687299"'))
  }
})
