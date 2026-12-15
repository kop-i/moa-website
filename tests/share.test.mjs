import test from 'node:test'
import assert from 'node:assert/strict'
import { sizes, rotation, settingsLink, readSettings } from '../rotation.mjs'

test('팀 링크에는 경기 숫자만 담고 원래 주소나 입력한 이름은 담지 않는다', () => {
  const match = { size: 6, total: 10, periods: 3, minutes: 20, keepers: 0, offset: 8 }
  const href = settingsLink({ ...match, names: '가상 선수', src: 'example', url: 'https://example.org/other' })
  assert.equal(href, 'https://www.moaplay.co.kr/rotation.html?src=team#r1=6-10-3-20-0-8')
  const received = readSettings(new URL(href).hash)
  assert.deepEqual(received, match)
  assert.deepEqual(rotation(received), rotation(match))
  assert.equal(readSettings('#app'), null)
})

test('교대 순서를 바꾼 뒤에도 모든 설정과 분 단위를 그대로 복원한다', () => {
  for (const size of sizes) {
    for (let total = size; total <= 30; total++) {
      for (const keepers of [0, 1, 2]) {
        if (total - keepers < size - 1) continue
        for (let periods = 2; periods <= 8; periods++) {
          for (let offset = 0; offset < total - keepers; offset++) {
            const match = { size, total, periods, minutes: 1 + (size * periods + offset) % 45, keepers, offset }
            assert.deepEqual(readSettings(new URL(settingsLink(match)).hash), match)
          }
        }
      }
    }
  }
})

test('알 수 없는 버전, 불가능한 인원이나 시간, 임의 문자열은 거부한다', () => {
  for (const input of ['#r2=5-8-4-15-1-0', '#r1=5-5-4-15-2-0', '#r1=5-8-4-15-1-7',
    '#r1=5-8-4-15-1-0&name=test', '#r1=5-8-4-15-1-0\n', '#r1=5-8-4-15-1-0-',
    '#r1=5-8-4-0-1-0', '#r1=5-8-4-46-1-0', '#r1=5-8-4-1e1-1-0',
    '#r1=5-8-4-15-1', '#r1=6-7-4-15-3-0', '#r1=5-8-8-15-1--1',
    '#r1=12-12-3-20-0-0', '#r1=5-31-8-15-1-0', '#r1=5-8-9-15-1-0', '#r1=안녕하세요']) {
    assert.equal(readSettings(input), null, input)
  }
  const base = { size: 5, total: 8, periods: 4, minutes: 15, keepers: 1, offset: 0 }
  for (const invalid of [{ minutes: -1 }, { offset: 9 }, { total: '8' }, { size: null }, { minutes: 1.2 }]) {
    assert.throws(() => settingsLink({ ...base, ...invalid }), RangeError)
  }
})
