import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { starterLinks, boardVideo, videoPlay, timetablePlay } from '../starter-links.mjs'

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

test('5·6·11인제의 설치 안내는 인원에 맞는 자료를 한 개씩 제공한다', () => {
  const board = readFileSync(new URL('../lineup.html', import.meta.url), 'utf8')
  const panel = board.split('id="app"')[1].split('</section>')[0]
  const links = [...panel.matchAll(/<a [^>]*data-practice="(\w+)"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
  for (const [tag] of links) assert.match(tag, /referrerpolicy="no-referrer"/)
  assert.deepEqual(links.map(([,id,href])=>[id,href]), [
    ['s11','lineup-video.html?src=lineup'],
    ['f5','moa-8-10-16.pdf#page=1'],
    ['f6','futsal-10.html#app'],
  ])
  assert.match(links[0][3], /16명.*4쿼터.*27초/)
  assert.match(links[1][3], /8명.*PDF/)
  assert.match(links[2][3], /10명.*5쿼터/)
})

test('선발판을 거쳐 16명 배정 영상을 보면 기존 16명 릴스와 경로를 구분한다', () => {
  const original = playOn('lineup-video')
  for (const value of ['facebook','instagram','card','', '선수이름','card&src=facebook','__proto__']) {
    const safe = ['facebook','instagram','card'].includes(value) ? value : ''
    const href = boardVideo('?src='+value+'&player=비공개&team=비공개&referrer=other')
    assert.equal(href, 'lineup-video.html?src=lineup' + (safe ? '-' + safe : ''))
    const link = new URL(videoPlay(new URL(href,'https://www.moaplay.co.kr/').search,original))
    assert.equal(link.origin + link.pathname, 'https://play.google.com/store/apps/details')
    assert.deepEqual([...link.searchParams], [
      ['id','com.moasoccer.lineup'],
      ['referrer','utm_source=moa_' + (safe || 'lineup') + '&utm_medium=referral&utm_campaign=starters16']
    ])
  }
})

test('공식 영상 원래 주소와 기존 페이스북 릴스, 잘못 섞인 출처를 구분한다', () => {
  const original = playOn('lineup-video')
  const previous = '?utm_source=facebook&utm_medium=organic_social&utm_campaign=lineup16'
  assert.equal(new URL(videoPlay(previous+'&fbclid=sample',original)).searchParams.get('referrer'),
    'utm_source=moa_facebook&utm_medium=referral&utm_campaign=lineup16')
  for (const search of ['', '?src=facebook','?src=lineup-unknown','?src=lineup-facebook&src=lineup',
    '?src=lineup-%ED%8C%80','?src=lineup&utMreferrer=ignore&utm_campaign=bad',
    previous + '&src=lineup', previous + '&utm_medium=organic_social', '?utm_source=facebook']) {
    assert.equal(videoPlay(search,original),original)
  }
})

test('유튜브 프로필에서 16명 영상을 거쳐 앱을 받으면 고정 출처만 전달한다', () => {
  const original = playOn('lineup-video')
  const profile = '?utm_source=youtube&utm_medium=organic_social&utm_campaign=lineup16'
  for (const extra of ['', '&team=private&name=sample&referrer=other&si=abc']) {
    const play = new URL(videoPlay(profile + extra, original))
    assert.equal(play.origin + play.pathname, 'https://play.google.com/store/apps/details')
    assert.deepEqual([...play.searchParams], [
      ['id', 'com.moasoccer.lineup'],
      ['referrer', 'utm_source=moa_youtube&utm_medium=referral&utm_campaign=lineup16']
    ])
  }
  for (const query of ['?utm_source=youtube', profile + '&src=lineup',
    profile + '&utm_source=facebook', profile + '&utm_source=youtube',
    profile + '&utm_campaign=lineup16', profile + '&utm_medium=organic_social',
    profile.replace('youtube', 'youtube%26name%3Dplayer'),
    profile.replace('organic_social', 'paid'), profile.replace('lineup16', 'other'),
    '?src=lineup-youtube']) {
    assert.equal(videoPlay(query, original), original, query)
  }
})

test('시간표의 5쿼터 스토리에서 온 경우에만 채널을 구분하고 다른 값은 버린다', () => {
  const direct = playOn('timetable')
  for (const source of ['instagram','facebook']) {
    const sample = '?src=' + source + '-story5&name=비공개&team=private&fbclid=device123&referrer=abc'
    const url = new URL(timetablePlay(sample,direct))
    assert.equal(url.origin + url.pathname, 'https://play.google.com/store/apps/details')
    assert.deepEqual([...url.searchParams.keys()], ['id','referrer'])
    assert.equal(url.searchParams.get('id'), 'com.moasoccer.lineup')
    assert.equal(url.searchParams.get('referrer'), 'utm_source=moa_' + source + '&utm_medium=referral&utm_campaign=quarters5_story')
    assert.equal(starterLinks(sample,playOn('lineup')).source, '')
    assert.equal(videoPlay(sample,playOn('lineup-video')), playOn('lineup-video'))
  }
  for (const search of ['', '?src=facebook', '?src=instagram', '?src=card-story5', '?src=team',
    '?src=abc-story5','?src=instagram-story5&src=instagram-story5','?src=facebook-story5&src=instagram-story5',
    '?src=facebook-story5%26extra%3D1','?src=instagram-story5&utm_campaign=rotation',
    '?src=facebook-story5&utm_medium=other','?utm_source=facebook&src=facebook-story5']) {
    assert.equal(timetablePlay(search, direct),direct,search)
  }
})

test('앱 받기 위치에 5·6쿼터 입력 방법, 권한과 자동 등록 제한을 함께 보여 준다', () => {
  const page = readFileSync(new URL('../timetable.html',import.meta.url),'utf8')
  const section = page.split('id="app"')[1].split('</section>')[0]
  for (const text of ['경기 관리 권한','새 경기','오른쪽 위 메뉴','쿼터제','‘쿼터 수’에 5나 6','칸 밖','자동 등록되지 않아요','App Store','Google Play','웹에서 moa 열기']) {
    assert.ok(section.includes(text),text)
  }
  assert.equal(page.match(/https:\/\/apps.apple.com\/kr\/app\/id6758687299"/g).length,1)
  assert.ok(page.includes('rel="canonical" href="https://www.moaplay.co.kr/timetable.html"'))
  assert.ok(page.includes('name="referrer" content="no-referrer"'))
})
