// 선발판과 10명 예시에 공통으로 쓰는 고정 출처. 현재 주소의 다른 값은 옮기지 않는다.
export function starterLinks(search, playHref) {
  const entries = new URLSearchParams(search).getAll('src')
  const source = entries.length === 1 && ['card', 'facebook', 'instagram'].includes(entries[0]) ? entries[0] : ''
  if (!source) return { source, practice: 'futsal-10.html#app', play: playHref }

  const play = new URL(playHref)
  const referral = new URLSearchParams(play.searchParams.get('referrer'))
  referral.set('utm_source', 'moa_' + source)
  play.searchParams.set('referrer', referral.toString())
  return { source, practice: 'futsal-10.html?src=' + source + '#app', play: play.href }
}
