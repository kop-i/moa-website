// 1번 슬롯은 골키퍼. 나머지는 formation.html의 번호를 수비부터 왼쪽 순서로 읽는다.
// 인원마다 앞의 두 배치는 formation.html의 그림과 같고, 고를 수 있는 배치는 moa 앱과 같다.
// 선수 번호는 자리를 바꿀 때도 선수를 따라다닌다.
export const formats = {
  s11: {
    title: '11인제 축구', size: 11, example: 'soccer16', total: 16,
    shapes: {
      '4-4-2': [[2,3,4,5], [6,7,8,9], [10,11]],
      '4-3-3': [[2,3,4,5], [6,7,8], [10,11,9]],
      '4-2-3-1': [[2,3,4,5], [7,8], [6,10,9], [11]],
      '3-5-2': [[2,3,4], [6,7,8,9,5], [10,11]],
      '3-4-3': [[2,3,4], [6,7,8,5], [10,11,9]],
      '5-3-2': [[6,2,3,4,5], [7,8,9], [10,11]]
    }
  },
  f5: {
    title: '5인제 풋살', size: 5, example: 'futsal8', total: 8,
    shapes: {
      '2-2': [[2,3], [4,5]],
      '1-2-1': [[2], [4,3], [5]],
      '3-1': [[4,2,3], [5]],
      '1-3': [[2], [4,5,3]],
      '1-1-2': [[2], [3], [4,5]],
      '2-1-1': [[2,3], [4], [5]]
    }
  },
  f6: {
    title: '6인제 풋살', size: 6, example: 'futsal10', total: 10,
    shapes: {
      '2-2-1': [[2,3], [4,5], [6]],
      '2-1-2': [[2,3], [4], [6,5]],
      '1-2-2': [[2], [4,3], [6,5]],
      '1-3-1': [[2], [4,5,3], [6]],
      '3-2': [[4,2,3], [6,5]]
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
  const last = rows.length - 1
  const titles = rows.map((_, row) => ['골키퍼','수비'][row] ?? (row === last ? '공격' : '중앙'))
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
  // 다 넣지 않아도 넣은 이름부터 보여 주고 나머지는 번호로 둔다.
  if (names.length > size) {
    error = names.length + '명이에요. 선발 ' + size + '명만 남겨 주세요.'
  } else if (invalid !== -1) {
    error = (invalid + 1) + '번 이름을 6자 이내로 줄여 주세요.'
  }
  return { names, duplicate, error }
}

// ‘선수 → 여러 명 추가’에서 숫자와 포지션 코드는 이름과 별도로 읽힌다.
// 화면에 표시한 번호는 이름을 찾는 데만 사용하고 실제 등번호로 만들지 않는다.
const positionCode = { 골키퍼: 'GK', 수비: 'DF', 중앙: 'MF', 공격: 'FW' }
const appToken = /^(?:\d{1,3}|GK|DF|MF|FW|ST|LW|RW|CAM|CM|CDM|LM|RM|CB|LB|RB)$/i

export function importList(board, { names, error, duplicate }) {
  if (error || duplicate || names.length !== board.order.length) return { text: '', warning: '' }
  const normalized = names.map(name => name.replace(/\s+/g,' '))
  const conflict = normalized.findIndex(name => name.split(' ').some(part => appToken.test(part)))
  if (conflict !== -1) {
    return { text: '', warning: (conflict+1) + '번 이름에 앱이 등번호나 포지션으로 읽는 부분이 있어요. 별명을 쓰면 포지션까지 복사할 수 있어요.' }
  }
  if (new Set(normalized).size < normalized.length) {
    return { text: '', warning: '앱에서 공백을 정리하면 같은 이름이 돼요. 서로 다른 별명을 써 주세요.' }
  }
  const codes = []
  for (const { role, number } of lineupRows(board).flat()) {
    codes[number-1] = positionCode[role]
  }
  return { text: normalized.map((name,i) => name + ' ' + codes[i]).join('\n'), warning: '' }
}
