import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readSettings, rotation } from '../rotation.mjs'
import { cardData } from '../rotation-card.mjs'

const asset = name => readFileSync(new URL('../' + name, import.meta.url))
const example = asset('rotation.html').toString().split('<article id="two-teams">')[1].split('</article>')[0]
const pdf = asset('moa-5v5.pdf').toString('latin1')

test('두 팀 연습표는 사용자 입력을 담지 않는 별도 PDF와 그림이다', () => {
  const downloads = [...example.matchAll(/<a href="([^"]+)" download>/g)].map(m => m[1])
  assert.deepEqual(downloads, ['images/futsal-5v5.png', 'moa-5v5.pdf'])
  assert.match(example, /각 팀에서 1번/)
  assert.match(example, /이름과 설정은 들어가지 않아요/)
  const image = asset(downloads[0])
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1440, 2038])
  assert.ok(pdf.startsWith('%PDF-'))
  assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 1)
})

test('인쇄본 QR의 교대표와 필드·골키퍼·휴식 순서가 계속 일치한다', () => {
  // PDF 제작 도구가 구두점을 8진수로 저장한다.
  const urls = [...pdf.matchAll(/\/URI \(([^)]+)\)/g)].map(m =>
    m[1].replace(/\\([0-7]{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8))))
  const rows = [
    ['1:6', '6:5', '5:4', '4:3', '3:2', '2:1'],
    ['1:67', '6:45', '4:23', '2:17', '7:56', '5:34', '3:12'],
    ['1:678', '6:345', '3:128', '8:567', '5:234', '2:178', '7:456', '4:123']
  ]
  const expected = [
    'https://apps.apple.com/kr/app/id6758687299',
    'https://play.google.com/store/apps/details?id=com.moasoccer.lineup&referrer=utm_source%3Dmoa_field_kit%26utm_medium%3Dreferral%26utm_campaign%3Dpractice5'
  ]
  for (const printed of rows) {
    const n = printed.length
    const settings = readSettings('#r1=5-' + n + '-' + n + '-5-0-0')
    expected.push(cardData(settings).link)
    const { rounds } = rotation(settings)
    assert.deepEqual(rounds.map(r => r.keeper + ':' + r.rest.join('')), printed)
    assert.ok(example.includes((2 * n) + '명은 ' + (5 * n + n - 1) + '분'))
    for (let id = 1; id <= n; id++) {
      assert.equal(rounds.filter(r => r.field.includes(id)).length * settings.minutes, 20)
      assert.equal(rounds.filter(r => r.keeper === id).length * settings.minutes, 5)
    }
  }
  assert.deepEqual(urls.sort(), expected.sort())
})
