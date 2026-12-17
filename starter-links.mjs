// 허용한 출처 이름만 전달한다. 원래 주소의 나머지 값은 링크에 넣지 않는다.
const sources = ['card', 'facebook', 'instagram']

function single(query, key) {
  const values = query.getAll(key)
  return values.length === 1 ? values[0] : ''
}

function boardSource(search) {
  const value = single(new URLSearchParams(search), 'src')
  return sources.includes(value) ? value : ''
}

function playFor(playHref, source, campaign) {
  const play = new URL(playHref)
  const referral = new URLSearchParams(play.searchParams.get('referrer'))
  referral.set('utm_source', 'moa_' + source)
  if (campaign) referral.set('utm_campaign', campaign)
  play.searchParams.set('referrer', referral.toString())
  return play.href
}

export function starterLinks(search, playHref) {
  const source = boardSource(search)
  const suffix = source ? '?src=' + source : ''
  return {
    source,
    practice: 'futsal-10.html' + suffix + '#app',
    play: source ? playFor(playHref, source) : playHref,
  }
}

export function boardVideo(search) {
  const source = boardSource(search)
  return 'lineup-video.html?src=lineup' + (source ? '-' + source : '')
}

function hasCampaign(query) {
  return ['utm_source', 'utm_medium', 'utm_campaign'].some(key => query.has(key))
}

export function timetablePlay(search, playHref) {
  const query = new URLSearchParams(search)
  if (hasCampaign(query)) return playHref
  const key = single(query, 'src')
  const source = ['instagram', 'facebook'].find(s => key === s + '-story5')
  return source ? playFor(playHref, source, 'quarters5_story') : playHref
}

export function videoPlay(search, playHref) {
  const query = new URLSearchParams(search)
  if (query.has('src')) {
    if (hasCampaign(query)) return playHref
    const key = single(query, 'src')
    const source = key === 'lineup' ? 'lineup' : sources.find(s => key === 'lineup-' + s)
    return source ? playFor(playHref, source, 'starters16') : playHref
  }

  // 16명 영상과 연결한 공식 채널의 정해진 조합만 전달한다.
  const channel = single(query, 'utm_source')
  if (['facebook', 'youtube'].includes(channel) &&
      single(query, 'utm_medium') === 'organic_social' &&
      single(query, 'utm_campaign') === 'lineup16') {
    return playFor(playHref, channel, 'lineup16')
  }
  return playHref
}
