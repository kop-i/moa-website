import test from 'node:test'
import assert from 'node:assert/strict'
import { presetSettings, rotation, rotationSummary } from '../rotation.mjs'

const explain = settings => rotationSummary(settings, rotation(settings))

test('8명에서 10명으로 바꾸면 첫 휴식 번호와 인원별 설명이 함께 바뀐다', () => {
  const eight = explain(presetSettings('futsal8'))
  assert.equal(eight.first, '1Q 휴식 6·7·8번')
  assert.match(eight.detail, /2명은 3쿼터\(45분\)/)
  assert.match(eight.detail, /5명은 2쿼터\(30분\)/)
  const ten = explain(presetSettings('futsal10'))
  assert.equal(ten.first, '1Q 휴식 7·8·9·10번')
  assert.equal(ten.keeper, '골키퍼 1번')
  assert.equal(ten.title, '6인제 · 10명이 5쿼터를 나누면')
  assert.match(ten.detail, /4명이 쉬어요/)
  assert.match(ten.detail, /10명 모두 3쿼터\(36분\)/)
  assert.match(explain(presetSettings('futsal10', 10)).detail, /3쿼터\(30분\)/)
})

test('전원 출전, 골키퍼 두 명의 홀수 쿼터, 미출전 선수를 구분한다', () => {
  const same = explain({ ...presetSettings('futsal8'), total: 5 })
  assert.equal(same.first, '1Q 전원 출전')
  assert.match(same.detail, /전원/)
  const odd = explain({ ...presetSettings('soccer16'), periods: 5 })
  assert.match(odd.detail, /1번은 45분, 2번은 30분/)
  const lots = explain({ ...presetSettings('futsal8'), total: 30, periods: 2 })
  assert.equal(lots.first, '1Q 휴식 25명')
  assert.match(lots.detail, /21명은 출전하지 못해요/)
})

test('순서 변경은 첫 쿼터에 바로 반영하고 이름은 미리보기에 넣지 않는다', () => {
  const s = { ...presetSettings('futsal10'), offset: 1, names: '가상선수' }
  const result = explain(s)
  assert.equal(result.first, '1Q 휴식 1·8·9·10번')
  assert.equal(result.keeper, '골키퍼 2번')
  assert.ok(!JSON.stringify(result).includes(s.names))
})
