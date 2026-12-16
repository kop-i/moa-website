import { timeSlots } from './timetable.mjs'

const teams = ['A', 'B', 'C']
const checkTeam = team => {
  if (team !== '' && !teams.includes(team)) throw new RangeError('팀을 확인해 주세요.')
}

export function threeTeams({ start, booking, games, rest, prep, cleanup }) {
  if (![3, 6, 9, 12].includes(games)) throw new RangeError('경기 수는 3, 6, 9, 12 중에서 골라 주세요.')
  const slots = timeSlots({ start, booking, periods: games, rest, prep, cleanup })
  const matches = slots.rounds.map((span, i) => {
    const resting = teams[(i + 2) % 3]
    const playing = teams.filter(t => t !== resting)
    return { span, playing, resting }
  })
  const teamGames = games / 3 * 2
  return { ...slots, rest, prep, matches, teamGames, teamMinutes: teamGames * slots.minutes }
}

export function matchLabel({ playing, resting }, team = '') {
  if (!team) return playing.join('팀 vs ') + '팀 · ' + resting + '팀 휴식'
  if (team === resting) return '휴식'
  return playing.find(t => t !== team) + '팀과 경기'
}

export function teamNotice(plan, team = '') {
  checkTeam(team)
  const { minutes, matches, rest, prep, finish, teamGames, teamMinutes } = plan
  return [
    '[3파전' + (team ? ' ' + team + '팀' : '') + '] ' + plan.interval,
    '한 경기 ' + minutes + '분 · ' + (rest ? '사이 휴식 ' + rest + '분' : '경기 사이 휴식 없음'),
    (team ? team + '팀 ' : '팀당 ') + teamGames + '경기 · ' + teamMinutes + '분',
    prep && '준비 ' + prep + '분',
    ...matches.map((m, i) => (i + 1) + '경기 ' + m.span + ' · ' + matchLabel(m, team)),
    finish && '정리 ' + finish + '분',
  ].filter(Boolean).join('\n')
}

export function teamLink(settings, team = '') {
  checkTeam(team)
  threeTeams(settings)
  const { start, booking, games, rest, prep, cleanup } = settings
  const values = [start.replace(':',''), booking, games, rest, prep, cleanup, team || 'all']
  return 'https://www.moaplay.co.kr/three-teams.html#t1=' + values.join('-')
}

export function readTeamLink(hash) {
  if (typeof hash !== 'string' || hash.length > 42) return null
  const parts = /^#t1=(\d{2})(\d{2})-(\d{1,3})-(3|6|9|12)-(\d{1,3})-(\d{1,3})-(\d{1,3})-([ABC]|all)$/.exec(hash)
  if (!parts) return null
  const [, hour, minute, booking, games, rest, prep, cleanup, target] = parts
  const settings = { start: hour + ':' + minute, booking: +booking, games: +games, rest: +rest, prep: +prep, cleanup: +cleanup }
  const team = target === 'all' ? '' : target
  try {
    threeTeams(settings)
    return { settings, team }
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}
