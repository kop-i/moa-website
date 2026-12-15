import test from 'node:test'
import assert from 'node:assert/strict'
import { newBoard, selectSlot, undo, parseRoster, importList } from '../lineup.mjs'

const players = '하늘 바다 노을 새별 새봄 겨울 가람 여름 한결 새벽 별빛'.split(' ')

test('지금 배치의 대분류만 붙인다. 등번호를 만들거나 입력 순서를 바꾸지 않는다', () => {
  for (const [id, shape, letters] of [
    ['s11', '4-4-2', 'GDDDDMMMMFF'], ['s11', '4-3-3', 'GDDDDMMMFFF'],
    ['f5', '2-2', 'GDDFF'], ['f5', '1-2-1', 'GDMMF'],
    ['f6', '2-2-1', 'GDDMMF'], ['f6', '2-1-2', 'GDDMFF']
  ]) {
    const board = { ...newBoard(id), shape }
    const roster = parseRoster(players.slice(0, letters.length).join(','), letters.length)
    const before = structuredClone(board)
    const result = importList(board, roster)
    const roles = { G:'GK', D:'DF', M:'MF', F:'FW' }
    assert.deepEqual(result, { text: [...letters].map((ch,i)=>players[i]+' '+roles[ch]).join('\n'), warning:'' })
    assert.deepEqual(board, before)
  }
})

test('두 명을 바꾸거나 되돌리면 현재 골키퍼를 정확히 반영한다', () => {
  const board = newBoard('f6')
  const roster = parseRoster(players.slice(0,6).join(','), 6)
  const picked = selectSlot(board, 1)
  assert.deepEqual(importList(picked, roster), importList(board, roster))
  const swap = selectSlot(picked, 5)
  assert.equal(importList(swap, roster).text, '하늘 MF\n바다 DF\n노을 DF\n새별 MF\n새봄 GK\n겨울 FW')
  assert.deepEqual(importList(undo(swap), roster),importList(board, roster))
  assert.match(importList({...swap,shape:'2-1-2'},roster).text, /^하늘 FW\n/)
})

test('미입력, 중복, 인원 불일치, 앱이 등번호나 포지션으로 읽는 이름을 무단 변환하지 않는다', () => {
  const board = newBoard('f5')
  const check = t=>importList(board, parseRoster(t,5))
  for (const list of ['', '하나,둘', '가,가,나,다,라', '길이가일곱글자,가,나,다,라']) {
    assert.equal(check(list).text,'')
  }
  for (const alias of ['7','GK','선수 9','박 st','LeE Cb','F W 01','gK 봄','LM']) {
    const result = check('가,나,'+alias+',다,라')
    assert.equal(result.text, '')
    assert.match(result.warning,/3번/)
  }
  assert.equal(check('가,나,김  민,김 민,라').text,'')
  assert.equal(check('가,GK봄,7번,다,라').text,'가 GK\nGK봄 DF\n7번 DF\n다 FW\n라 FW')
})
