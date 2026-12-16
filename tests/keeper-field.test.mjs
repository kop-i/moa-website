import test from 'node:test'
import assert from 'node:assert/strict'
import * as planner from '../rotation.mjs'

const match = { size: 5, total: 8, periods: 4, minutes: 15, keepers: 2, offset: 0 }
const pair = { ...match, keeperField: true }

test('전담 두 명은 각 30분, 필드도 선택한 예시는 골키퍼 두 번과 필드 한 번으로 각 45분', () => {
  const fixed = planner.rotation(match)
  assert.deepEqual(fixed.counts.slice(0, 2), [2, 2])
  const both = planner.rotation(pair)
  assert.deepEqual(both.counts.slice(0, 2), [3, 3])
  for (const id of [1, 2]) {
    assert.equal(both.rounds.filter(r => r.keeper === id).length, 2)
    assert.equal(both.rounds.filter(r => r.field.includes(id)).length, 1)
  }
  assert.match(planner.rotationSummary(pair, both).detail, /골키퍼 2쿼터.*필드 1쿼터.*45분/)
})

test('새 링크만 필드 선택을 담고 이전 링크는 전담으로 유지한다', () => {
  const url = 'https://www.moaplay.co.kr/rotation.html?src=team#r1=5-8-4-15-2-0'
  assert.equal(planner.settingsLink(match), url)
  assert.equal(planner.settingsLink({ ...pair, names: '이름' }), url + '-1')
  assert.deepEqual(planner.readSettings(new URL(url).hash), match)
  assert.deepEqual(planner.readSettings(new URL(url + '-1').hash), pair)
  for (const tail of ['1-0-1', '0-0-1', '2-0-0', '2-0-01', '2-0-2', '2-0-1-1', '2-8-1']) {
    assert.equal(planner.readSettings('#r1=5-8-4-15-' + tail), null)
  }
  for (const input of [{ keepers: 0 }, { keepers: 1 }, { keeperField: '1' }, { keeperField: 1 }, { keeperField: null }]) {
    assert.throws(() => planner.rotation({ ...pair, ...input }), RangeError)
    assert.throws(() => planner.settingsLink({ ...pair, ...input }), RangeError)
  }
})

test('5명 전원 출전, 10명 홀수 쿼터, 30명 중 일부 미출전도 실제 시간에 맞게 설명한다', () => {
  const all = { ...pair, total: 5, periods: 5 }
  assert.deepEqual(planner.rotation(all).counts, [5,5,5,5,5])
  const ten = { ...pair, size: 6, total: 10, periods: 5, minutes: 12 }
  const result = planner.rotation(ten)
  assert.deepEqual(result.counts, Array(10).fill(3))
  assert.match(planner.rotationSummary(ten, result).detail, /1번.*골키퍼 3쿼터.*2번.*골키퍼 2쿼터.*필드 1쿼터.*36분/)
  const lots = { ...pair, total: 30, periods: 2 }
  assert.match(planner.rotationSummary(lots, planner.rotation(lots)).detail, /20명은 출전하지 못해요/)
})

test('모든 인원·쿼터·순서에서 중복 없이 교대하고 불필요한 연속 휴식을 피한다', () => {
  for (const size of planner.sizes) {
    for (let total = size; total <= 30; total++) {
      const ids = Array.from({length: total}, (_, i) => i + 1)
      for (let periods = 2; periods <= 8; periods++) {
        const options = { ...pair, size, total, periods }
        const steps = planner.rotationSteps(options)
        assert.ok(steps > 0 && steps <= total)
        assert.throws(() => planner.rotation({ ...options, offset: steps }), RangeError)
        const sum = Array(total).fill(0)
        for (let offset = 0; offset < steps; offset++) {
          const settings = { ...options, offset, minutes: offset % 2 ? 1 : 45 }
          assert.deepEqual(planner.readSettings(new URL(planner.settingsLink(settings)).hash), settings)
          const { rounds, counts, consecutive } = planner.rotation(settings)
          assert.equal(rounds.length, periods)
          const actual = Array(total).fill(0)
          for (const [i, {keeper, field, rest}] of rounds.entries()) {
            assert.equal(keeper, 1 + i % 2)
            assert.equal(field.length, size - 1)
            assert.deepEqual([keeper, ...field, ...rest].sort((a,b) => a - b), ids)
            for (const id of [keeper, ...field]) {
              actual[id - 1]++
              sum[id - 1]++
            }
            if (i && total <= 2 * size) assert.ok(!rest.some(id => rounds[i-1].rest.includes(id)))
          }
          assert.deepEqual(actual, counts)
          assert.equal(consecutive, total > 2 * size)
          const pool = total <= 2 * size ? counts : counts.slice(2)
          assert.ok(Math.max(...pool) - Math.min(...pool) <= 1)
          if (total >= 2 * size) assert.equal(counts[0] + counts[1], periods)
        }
        const start = total >= 2 * size ? 2 : Number(Math.ceil(periods / 2) > Math.floor(size * periods / total))
        assert.equal(new Set(sum.slice(start)).size, 1)
      }
    }
  }
})
