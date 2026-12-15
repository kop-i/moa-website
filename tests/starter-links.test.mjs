import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { starterLinks } from '../starter-links.mjs'

const playOn = page => {
  const html = readFileSync(new URL('../' + page + '.html', import.meta.url), 'utf8')
  return html.match(/href="(https:\/\/play\.google\.com\/store\/apps\/details[^"]+)"/)[1].replaceAll('&amp;', '&')
}

test('선발판에서 10명 예시로 갈 때 지정한 경로 하나만 남기고 페이지별 캠페인은 구별한다', () => {
  for (const source of ['facebook', 'instagram', 'card']) {
    const board = starterLinks('?src=' + source + '&names=선수들&team=비공개&referrer=other', playOn('lineup'))
    assert.equal(board.source, source)
    assert.equal(board.practice, 'futsal-10.html?src=' + source + '#app')
    const guide = starterLinks(new URL(board.practice, 'https://www.moaplay.co.kr').search, playOn('futsal-10'))
    for (const [result, campaign] of [[board, 'starters'], [guide, 'futsal10']]) {
      const play = new URL(result.play)
      assert.equal(play.origin + play.pathname, 'https://play.google.com/store/apps/details')
      assert.deepEqual([...play.searchParams], [
        ['id','com.moasoccer.lineup'],
        ['referrer','utm_source=moa_' + source + '&utm_medium=referral&utm_campaign=' + campaign]
      ])
    }
  }
})

test('출처 생략·중복·미등록 값은 각각 원래 설치 링크로 연결한다', () => {
  for (const search of ['', '?src=', '?src=facebook&src=facebook', '?src=card&src=instagram',
    '?src=홍길동', '?src=card%26team%3Dexample', '?src=Facebook', '?utm_source=facebook', '?src=__proto__']) {
    for (const page of ['lineup', 'futsal-10']) {
      const original = playOn(page)
      assert.deepEqual(starterLinks(search, original), {
        source: '', practice: 'futsal-10.html#app', play: original
      })
    }
  }
})
