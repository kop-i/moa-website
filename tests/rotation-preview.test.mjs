import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { presetSettings, rotation } from '../rotation.mjs'

test('공유 미리보기는 한 팀의 실제 표 대신 세 경기 방식별 휴식 인원을 예시로 보여 준다', () => {
  const html = readFileSync(new URL('../rotation.html', import.meta.url), 'utf8')
  const image = 'https://www.moaplay.co.kr/images/rotation-examples.png'
  const examples = ['futsal8', 'futsal10', 'soccer16'].map(key => {
    const settings = presetSettings(key)
    const resting = settings.total - settings.size
    assert.ok(rotation(settings).rounds.every(round => round.rest.length === resting))
    return `${settings.size}인제 ${settings.total}명 중 ${resting}명`
  })
  const alt = '한 쿼터에 쉬는 인원 예시. ' + examples.join(', ')
  assert.ok(html.includes(`property="og:image:alt" content="${alt}"`))
  assert.ok(html.includes(`property="og:image" content="${image}"`))
  assert.ok(html.includes(`name="twitter:image" content="${image}"`))
  assert.ok(html.includes(`name="twitter:image:alt" content="${alt}"`))
  assert.equal((html.match(/property="og:image"/g) || []).length, 1)
  const png = readFileSync(new URL('..' + new URL(image).pathname, import.meta.url))
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})
