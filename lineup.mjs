// 1번 슬롯은 골키퍼. 나머지는 formation.html의 번호를 수비부터 왼쪽 순서로 읽는다.
// 선수 번호는 자리를 바꿀 때도 선수를 따라다닌다.
export const formats = {
  s11: {
    title: '11인제 축구', size: 11, example: 'soccer16', total: 16,
    shapes: {
      '4-4-2': [[2,3,4,5], [6,7,8,9], [10,11]],
      '4-3-3': [[2,3,4,5], [6,7,8], [10,11,9]]
    }
  },
  f5: {
    title: '5인제 풋살', size: 5, example: 'futsal8', total: 8,
    shapes: {
      '2-2': [[2,3], [4,5]],
      '1-2-1': [[2], [4,3], [5]]
    }
  },
  f6: {
    title: '6인제 풋살', size: 6, example: 'futsal10', total: 10,
    shapes: {
      '2-2-1': [[2,3], [4,5], [6]],
      '2-1-2': [[2,3], [4], [6,5]]
    }
  }
}

export function pitch(id, shape) {
  return [[1], ...formats[id].shapes[shape]]
}

export function newBoard(id) {
  const { size, shapes } = formats[id]
  return { id, shape: Object.keys(shapes)[0], order: Array.from({length:size}, (_,i) => i+1),
    picked: null, history: [] }
}

export function selectSlot(board, slot) {
  const { picked, order, history } = board
  if (!Number.isInteger(slot) || slot < 1 || slot > order.length) return board
  if (slot === picked || picked === null) return { ...board, picked: slot === picked ? null : slot }
  const swapped = [...order]
  swapped[slot - 1] = order[picked - 1]
  swapped[picked - 1] = order[slot - 1]
  return { ...board, picked: null, order: swapped, history: [...history.slice(-29), order] }
}

export function undo(board) {
  const { history, order } = board
  return { ...board, picked: null, order: history.at(-1) ?? order, history: history.slice(0, -1) }
}

export function lineupRows({id, shape, order}, names = []) {
  const rows = pitch(id, shape)
  const titles = rows.length === 4 ? ['골키퍼','수비','중앙','공격'] : ['골키퍼','수비','공격']
  return rows.map((slots, row) => slots.map(slot => {
    const number = order[slot - 1]
    return { slot, number, role: titles[row], label: names[number - 1] ?? titles[row] }
  }))
}

const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('ko')
const lengthOf = text => segmenter ? [...segmenter.segment(text)].length : [...text].length

export function parseRoster(text, size) {
  const names = text.normalize('NFC').split(/[\r\n,\t，]+/)
    .map(s => s.replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,'').trim())
    .filter(Boolean)
  const duplicate = new Set(names).size < names.length
  const invalid = names.findIndex(name => name.length > 72 || lengthOf(name) > 6)
  let error = ''
  if (names.length && names.length !== size) {
    error = names.length + '명이에요. ' + size + '명에 맞추거나 명단을 비워 번호만 사용하세요.'
  } else if (invalid !== -1) {
    error = (invalid + 1) + '번 이름을 6자 이내로 줄여 주세요.'
  }
  return { names, duplicate, error }
}
