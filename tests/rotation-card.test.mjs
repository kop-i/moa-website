import { test } from 'node:test'
import assert from 'node:assert/strict'
import { presetSettings, rotation, readSettings, nextOrder, toggleOrder, rotationSteps, sizes } from '../rotation.mjs'
import { cardData } from '../rotation-card.mjs'

test('출전표 그림에는 이름·초대·사이트 매개변수 없이 명단 순번과 경기별 역할만 담는다', () => {
  const base = presetSettings('soccer16')
  const card = cardData({ ...base, names: ['우리선수'], src: 'else', code: 'abc987', logo: 'https://example.org/' })
  assert.deepEqual(card, cardData(base))
  assert.equal(card.link, 'https://www.moaplay.co.kr/rotation.html?src=card#r1=11-16-4-15-2-0')
  assert.equal(card.rows.length, 16)
  assert.deepEqual(card.rows[0], { number: 1, marks: ['G', '–', 'G', '–'], minutes: 30 })
  assert.deepEqual(card.rows[3], { number: 4, marks: ['–', '2', '–', '4'], minutes: 30 })
  assert.equal(card.rows.reduce((sum, player) => sum + player.minutes, 0), 11 * 4 * 15)
  assert.throws(() => cardData({ ...base, offset: 16 }), RangeError)
  assert.throws(() => cardData({ ...base, minutes: '30' }), RangeError)
})

test('필드도 뛰는 골키퍼는 순서를 바꾸고 돌아와도 현재 표와 같은 출전 분과 QR을 받는다', () => {
  const game = { ...presetSettings('futsal8'), periods: 5, keepers: 2, keeperField: true, offset: 0 }
  const change = nextOrder(game)
  const before = cardData(game)
  const after = cardData({ ...game, offset: change.offset })
  assert.deepEqual(before.rows.slice(0, 2).map(r => r.minutes), [60, 45])
  assert.deepEqual(after.rows.slice(0, 2).map(r => r.minutes), [45, 60])
  assert.notEqual(before.link, after.link)
  assert.deepEqual(cardData({ ...game, offset: toggleOrder(change).offset }), before)
})

test('5~11인제 2~8쿼터의 시작과 마지막 순서에서 QR로 복원한 출전·휴식과 각 칸이 같다', () => {
  for (const size of sizes) {
    for (const total of [size, size + 1, 30]) {
      for (const periods of [2, 3, 4, 5, 6, 7, 8]) {
        for (const mode of [0, 1, 2, 'pair']) {
          if (mode === 2 && size === total) continue
          const opts = { size, total, periods, minutes: 45, keepers: mode === 'pair' ? 2 : mode, keeperField: mode === 'pair' }
          for (const offset of [0, rotationSteps(opts) - 1]) {
            const game = { ...opts, offset }
            const card = cardData(game)
            const expected = rotation(game)
            assert.deepEqual(rotation(readSettings(new URL(card.link).hash)), expected)
            assert.equal(card.consecutive, expected.consecutive)
            assert.equal(card.absent, expected.counts.filter(n => !n).length)
            assert.equal(card.rows.length, total)
            for (const [i, row] of card.rows.entries()) {
              assert.equal(row.number, i + 1)
              assert.equal(row.minutes, expected.counts[i] * 45)
              assert.deepEqual(row.marks, expected.rounds.map((round, index) =>
                round.keeper === row.number ? 'G' : round.field.includes(row.number) ? String(index + 1) : '–'))
            }
          }
        }
      }
    }
  }
})
