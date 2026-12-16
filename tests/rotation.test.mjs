import test from 'node:test'
import assert from 'node:assert/strict'
import { rotation, parseNames, sizes, nextOrder, toggleOrder, settingsLink, readSettings } from '../rotation.mjs'

test('인쇄용 예시와 같은 휴식 순서', () => {
  const rests = (size, total, keepers) => rotation({ size, total, keepers, periods: 4 }).rounds.map(r => r.rest)
  assert.deepEqual(rests(5, 8, 1), [[6,7,8], [2,3,4], [5,7,8], [3,4,6]])
  assert.deepEqual(rests(11, 16, 2), [[2,4,5,6,7], [1,3,8,9,10], [2,4,11,12,13], [1,3,14,15,16]])
})

test('모든 경기 설정에서 중복 없이 인원과 출전 수를 지킨다', () => {
  for (const size of sizes) {
    for (let total = size; total <= 30; total++) {
      for (const keepers of [0, 1, 2]) {
        if (total - keepers < size - 1) continue
        for (let periods = 2; periods <= 8; periods++) {
          for (let offset = 0; offset < total - keepers; offset++) {
            const { rounds, counts, consecutive } = rotation({ size, total, keepers, periods, offset })
            assert.equal(rounds.length, periods)
            assert.equal(counts.length, total)
            const squad = Array.from({length: total}, (_, i) => i + 1)
            const played = Array(total).fill(0)
            let previous = []
            let repeated = false
            for (const [i, round] of rounds.entries()) {
              const { keeper, field, rest } = round
              assert.equal(field.length, size - 1)
              assert.equal(rest.length, total - size)
              assert.deepEqual([keeper, ...field, ...rest].sort((a,b) => a - b), squad)
              if (keepers) assert.equal(keeper, 1 + i % keepers)
              assert.ok(field.every(p => p > keepers))
              for (const id of [keeper, ...field]) played[id - 1]++
              if (rest.some(p => previous.includes(p))) repeated = true
              previous = rest
            }
            assert.deepEqual(counts, played)
            assert.equal(consecutive, repeated)
            const pool = counts.slice(keepers)
            assert.ok(Math.max(...pool) - Math.min(...pool) <= 1)
            assert.equal(repeated, total - keepers > 2 * (size - (keepers ? 1 : 0)))
          }
        }
      }
    }
  }
})

test('선택 불가한 인원과 명단 처리', () => {
  const options = { size: 5, total: 8, keepers: 1, periods: 4 }
  for (const invalid of [{size: 4}, {total: 4}, {total: 31}, {total: 5, keepers: 2}, {keepers: 3}, {periods: 9}, {periods: 1.5}, {offset: -1}]) {
    assert.throws(() => rotation({...options, ...invalid}), RangeError)
  }
  assert.deepEqual(parseNames('  민수, 지훈\r\nAlex Kim\n\n 수빈 '), ['민수', '지훈', 'Alex Kim', '수빈'])
  assert.deepEqual(parseNames('민수 지훈  수빈'), ['민수', '지훈', '수빈'])
  assert.deepEqual(parseNames('  '), [])
})

test('5쿼터에서 두 골키퍼의 출전 시간이 다른 두 표를 번갈아 보고 현재 표만 공유한다', () => {
  const settings = { size: 5, total: 8, periods: 5, minutes: 15, keepers: 2, keeperField: true, offset: 0 }
  const first = rotation(settings)
  const changed = nextOrder({ ...settings, names: '명단' })
  const second = rotation({ ...settings, ...changed })
  assert.deepEqual(changed, { offset: 1, alternate: 0, restored: false })
  assert.deepEqual(first.rounds.map(r => r.keeper), second.rounds.map(r => r.keeper))
  assert.deepEqual(first.counts.slice(0, 2).map(n => n * 15), [60, 45])
  assert.deepEqual(second.counts.slice(0, 2).map(n => n * 15), [45, 60])
  let order = changed
  for (const expected of [first, second, first, second]) {
    order = toggleOrder(order)
    const current = { ...settings, ...order }
    assert.deepEqual(rotation(current), expected)
    const shared = readSettings(new URL(settingsLink(current)).hash)
    assert.deepEqual(shared, { ...settings, offset: order.offset })
    assert.deepEqual(rotation(shared), expected)
  }
})

test('마지막에서 처음으로 넘어간 뒤에도 직전 표를 복원하고 새 변경은 현재 표에서 시작한다', () => {
  const settings = { size: 5, total: 8, periods: 4, keepers: 1, offset: 6 }
  const wrapped = nextOrder(settings)
  assert.equal(wrapped.offset, 0)
  const previous = toggleOrder(wrapped)
  assert.deepEqual(previous, { offset: 6, alternate: 0, restored: true })
  assert.deepEqual(nextOrder({ ...settings, ...previous }), wrapped)
  assert.deepEqual(nextOrder({ ...settings, ...wrapped }), { offset: 1, alternate: 0, restored: false })
  assert.deepEqual(toggleOrder({ offset: 0 }), { offset: 0 })
})
