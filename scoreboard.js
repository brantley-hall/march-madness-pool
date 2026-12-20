const byId = id => document.getElementById(id);
const isPlayoff = game => game.points >= 40; // Late rounds (Sweet 16 and beyond)
const seasonStartYear = 2026;
const seasonMonths = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];

function kickoffMinutes(time) {
  const kickoff = time.match(/^(\d{1,2}):(\d{2})\s+(AM|PM)$/i);
  return kickoff
    ? (Number(kickoff[1]) % 12) * 60 + Number(kickoff[2]) + (kickoff[3].toUpperCase() === 'PM' ? 720 : 0)
    : 1440;
}

function kickoffOrder(game) {
  const [month, day] = game.date.split(' ');
  const monthIndex = seasonMonths.indexOf(month);
  if (monthIndex < 0 || !Number(day)) return Number.POSITIVE_INFINITY;
  return (monthIndex * 31 + Number(day)) * 1441 + kickoffMinutes(game.time);
}

const initialsByName = new Map([
  ['Brantley', 'BH'],
  ['Patti', 'PSH'],
  ['Hank', 'HH'],
  ['Jack', 'JH'],
  ['Xiaofang', 'XJ'],
  ['Rebecca', 'RSH'],
  ['Rhonda', 'RhH'],
  ['Mackenzie', 'MRH'],
  ['Michael', 'MMH'],
  ['Michael Hall', 'MMH'],
  ['Mike Adams', 'MA'],
  ['Mike McAdams', 'MA'],
  ['Rodd', 'RAH'],
  ['David Hall', 'DH'],
  ['Courtney', 'CH'],
  ['Courtney Hall', 'CH'],
  ['Scout', 'STH'],
  ['Scout Hall', 'STH']
]);

const teamAbbreviations = new Map(Object.entries({
  'Air Force': 'AFA',
  Alabama: 'ALA',
  'Appalachian State': 'APP',
  Arizona: 'ARIZ',
  'Arizona State': 'ASU',
  Army: 'ARMY',
  Auburn: 'AUB',
  Baylor: 'BAY',
  'Boise State': 'BSU',
  Buffalo: 'BUFF',
  'Central Michigan': 'CMU',
  Cincinnati: 'CIN',
  Clemson: 'CLEM',
  Delaware: 'DEL',
  Duke: 'DUKE',
  'East Carolina': 'ECU',
  Florida: 'FLA',
  'Florida Atlantic': 'FAU',
  'Fresno State': 'FRES',
  Georgia: 'UGA',
  'Georgia Southern': 'GASO',
  Houston: 'HOU',
  Illinois: 'ILL',
  Indiana: 'IND',
  Iowa: 'IOWA',
  'Iowa State': 'ISU',
  'Jacksonville State': 'JVST',
  'James Madison': 'JMU',
  'Kennesaw State': 'KENN',
  Kentucky: 'Ky',
  Liberty: 'LIB',
  Louisiana: 'ULL',
  'Louisiana Tech': 'LaTech',
  Louisville: 'LOU',
  Marshall: 'MRSH',
  Memphis: 'MEM',
  'Miami (FL)': 'MIA',
  'Miami (Ohio)': 'M-OH',
  'Middle Tennessee': 'MTSU',
  Minnesota: 'MINN',
  Missouri: 'MIZ',
  Nebraska: 'NEB',
  'New Mexico': 'UNM',
  'North Carolina': 'UNC',
  'North Dakota State': 'NDSU',
  'North Texas': 'UNT',
  Northwestern: 'NU',
  'Notre Dame': 'ND',
  Ohio: 'OHIO',
  Oklahoma: 'OU',
  'Oklahoma State': 'OKST',
  'Ole Miss': 'MISS',
  Oregon: 'ORE',
  'Oregon State': 'ORST',
  'Penn State': 'PSU',
  Pitt: 'PITT',
  'San Diego State': 'SDSU',
  'South Alabama': 'USA',
  'South Carolina': 'SC',
  Stanford: 'STAN',
  Tennessee: 'TENN',
  Texas: 'TEX',
  'Texas State': 'TXST',
  'Texas Tech': 'TTU',
  Toledo: 'TOL',
  Tulane: 'TUL',
  Tulsa: 'TLSA',
  Utah: 'UTAH',
  Virginia: 'UVA',
  'Virginia Tech': 'VT',
  'Wake Forest': 'WF',
  Washington: 'WASH',
  'Western Michigan': 'WMU',
  Wisconsin: 'WIS',
  Wyoming: 'WYO'
}));

function node(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function abbreviatedTeam(team, outcome = '') {
  const label = node('abbr', teamAbbreviations.get(team) || team, outcome === 'Winner' ? 'game-winner' : '');
  label.title = outcome ? team + ' · ' + outcome : team;
  if (outcome) label.append(node('span', ' ' + outcome, 'visually-hidden'));
  return label;
}

function matchupTeams(game, picks) {
  return [game.home, game.away].map((team, index) => {
    const prior = game.from[index];
    return team === 'TBD' && prior !== null ? picks[prior] || 'TBD' : team;
  });
}

function liveLeader(game) {
  if (!game.live || game.winner || game.live.homePoints === game.live.awayPoints) return null;
  return game.live.homePoints > game.live.awayPoints ? game.home : game.away;
}

function liveScoreText(game) {
  return bowlScoreText(game, game.live) + ' · ' + game.live.detail;
}

function bowlScoreText(game, score) {
  const home = game.home + ' ' + score.homePoints;
  const away = game.away + ' ' + score.awayPoints;
  return score.awayPoints > score.homePoints ? away + ', ' + home : home + ', ' + away;
}

function finalResultId(index) {
  return 'final-result-' + (index + 1);
}

let hasShownView = false;
function revealFinalResult(id) {
  const result = byId(id);
  if (!result) return;

  result.focus({preventScroll: true});
  result.scrollIntoView({block: 'nearest'});
}

function finalResultLink(index, ...content) {
  const link = node('a', '', 'final-result-link');
  const id = finalResultId(index);
  link.href = '#' + id;
  link.append(...content);
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== '#' + id) location.hash = id;
    else revealFinalResult(id);
  });
  return link;
}

function personalLeverage(game, index, pick, members, viableTeams) {
  if (!(game.points >= 30) || game.winner || !pick || !viableTeams.has(pick)) return 0;
  const gainOn = members.filter(member => member.picks[index] !== pick).length;
  return gainOn * 2 > members.length ? gainOn : 0;
}

function pickRow(game, index, pick, picks, highLeverage) {
  const row = node('article', '', isPlayoff(game) ? 'pick-row playoff-game' : 'pick-row');
  const matchup = node('div', game.name, 'matchup');
  const knownMatchup = game.home !== 'TBD' && game.away !== 'TBD';
  const teams = matchupTeams(game, picks);
  const detail = node('div', '', 'matchup-teams');
  const matchupLabel = game.winner ? finalResultLink(index) : detail;
  if (game.winner) detail.append(matchupLabel);
  for (const [side, team] of teams.entries()) {
    if (side > 0) matchupLabel.append(' v. ');
    const selected = team === pick;
    const result = game.winner && knownMatchup ? (team === game.winner ? 'Winner' : 'Loser') : '';
    const label = node('span', team, selected ? 'matchup-pick' : (result === 'Winner' ? 'correct' : ''));
    const description = [selected ? 'Picked' : '', result].filter(Boolean).join(' · ');
    if (description) label.append(node('span', ' · ' + description, 'visually-hidden'));
    matchupLabel.append(label);
  }
  if (!knownMatchup && game.from.some(index => index !== null)) {
    matchup.append(node('div', 'Projected from bracket picks', 'pick-context'));
  }
  matchup.append(detail);
  if (game.live) matchup.append(node('div', 'Live ' + liveScoreText(game), 'live-score'));
  if (game.finalScore) matchup.append(node('div', 'Final · ' + bowlScoreText(game, game.finalScore), 'live-score'));
  matchup.append(node('div', game.date + ' · ' + game.time + ' ET', 'pick-context'));
  const correct = game.winner === pick;
  const result = game.winner ? (correct ? '+' + game.points + ' pts' : '0 pts') : game.points + ' pts available';
  const status = node('div', result, 'pick-status ' + (game.winner ? (correct ? 'correct' : 'missed') : 'muted'));
  if (game.winner) status.append(node('div', 'Winner: ' + game.winner, 'pick-context'));
  const leading = pick && pick === liveLeader(game);
  const pickBox = node('div', pick || 'No pick submitted', leading ? 'pick-team live-leading' : 'pick-team');
  if (leading) pickBox.append(node('span', ' · Pick is currently ahead', 'visually-hidden'));
  if (highLeverage) {
    row.classList.add('high-leverage');
    status.append(node('span', 'High leverage', 'leverage-badge'),
      node('div', 'Gain on ' + highLeverage + ' entries', 'pick-context'));
  }
  row.append(pickBox, matchup, status);
  return row;
}

function traditionalTable(openGames, completedGames, members) {
  const table = node('table', '', 'score-table');
  const heading = node('thead', '');
  const header = node('tr', '');
  const matchup = node('th', 'Matchup');
  matchup.scope = 'col';
  header.append(matchup);
  for (const member of members) {
    const cell = node('th', '');
    cell.scope = 'col';
    const initials = initialsByName.get(member.name) ||
      member.name.trim().split(/\s+/).map(word => word.charAt(0)).join('').toUpperCase();
    const link = node('a', initials);
    link.title = member.name;
    link.setAttribute('aria-label', initials + ' · ' + member.name);
    link.href = '#' + member.key;
    cell.append(link);
    header.append(cell);
  }
  heading.append(header);

  const body = node('tbody', '');
  const completed = node('tbody', '', 'completed-games');
  completed.setAttribute('aria-label', 'Completed games');
  function appendRow(section, label, cells, className) {
    const row = node('tr', '', className);
    label.scope = 'row';
    row.append(label, ...cells);
    section.append(row);
  }

  appendRow(heading, node('th', 'Best Possible'), members.map(member => node('td', member.score + member.remaining)), 'best-row');
  appendRow(heading, node('th', 'Current points'), members.map(member => {
    const cell = node('td', '');
    const link = node('a', member.score, 'score-total-link');
    link.href = '#' + member.key;
    link.setAttribute('aria-label', member.name + ' · ' + member.score + ' points · view progress');
    cell.append(link);
    return cell;
  }));
  appendRow(heading, node('th', 'Correct picks'), members.map(member => node('td', member.correct)));

  for (const {game, index} of [...openGames, ...completedGames]) {
    const label = node('th', '');
    const homeOutcome = game.home === game.winner ? 'Winner' : '';
    const awayOutcome = game.away === game.winner ? 'Winner' : '';
    const teams = [
      abbreviatedTeam(game.home, homeOutcome),
      ' vs ',
      abbreviatedTeam(game.away, awayOutcome)
    ];
    label.append(
      ...(game.winner ? [finalResultLink(index, ...teams)] : teams),
      ' ',
      node('span', game.points + ' pts', 'matchup-points')
    );
    const leader = liveLeader(game);
    const cells = members.map(member => {
      const pick = member.picks[index];
      const correct = Boolean(game.winner && game.winner === pick);
      const leading = pick && pick === leader;
      const cell = node('td', pick ? '' : '—', correct ? 'correct' : leading ? 'live-leading' : '');
      if (pick) {
        const outcome = game.winner ? (correct ? 'Correct pick' : 'Incorrect pick') : leading ? 'Pick is currently ahead' : '';
        cell.append(abbreviatedTeam(pick, outcome));
      }
      return cell;
    });
    appendRow(game.winner ? completed : body, label, cells, isPlayoff(game) ? 'playoff-game' : '');
  }
  table.append(heading, body);
  if (completedGames.length) table.append(completed);
  return table;
}

function renderUpsetPicks(schedule, members, spreads) {
  const upsets = schedule.flatMap(({game, index}) => {
    const [favorite, underdog, margin] = spreads.games[game.name] ?? [];
    const teams = [game.home, game.away];
    if (!teams.includes(favorite) || !teams.includes(underdog) || !(margin > 0)) return [];
    const names = members.filter(member => member.picks[index] === underdog).map(member => member.name);
    return names.length ? [{favorite, underdog, margin, points: game.points, names}] : [];
  });
  const cards = upsets.sort((a, b) => b.margin - a.margin).slice(0, 3).map(upset => {
    const item = node('li', '');
    const title = node('div', '', 'news-upset-title');
    title.append(
      node('strong', upset.underdog + ' over ' + upset.favorite),
      node('span', '+' + upset.margin, 'news-upset-line')
    );
    item.append(
      title,
      node('div', upset.names.join(', ') + ' · ' + upset.points + ' contest pts', 'news-upset-detail')
    );
    return item;
  });
  byId('news-upsets').replaceChildren(...(cards.length ? cards : [node('li', 'No underdog picks to show.', 'muted')]));
  byId('news-upset-source').textContent = 'Vegas point spreads as of ' + spreads.asOf;
}

function tallyPicks(picks) {
  const counts = new Map();
  for (const team of picks) counts.set(team, (counts.get(team) || 0) + 1);
  return [...counts].sort(([aTeam, aCount], [bTeam, bCount]) => bCount - aCount || aTeam.localeCompare(bTeam));
}

function pickGainLines(game, index, members, tally, viableTeams) {
  if (game.winner || tally.length < 2) return [];
  const formatNames = new Intl.ListFormat('en-US');
  const gainPicks = tally[0][1] > tally[1][1] ? tally.slice(1) : tally;
  return gainPicks.filter(([team]) => viableTeams.has(team)).map(([team]) => {
    const names = members.filter(member => member.picks[index] === team).map(member => member.name);
    const gain = node('span', '', 'news-pick-gain');
    gain.append(
      formatNames.format(names) + ' can make up ',
      node('strong', game.points + ' points'),
      ' on the field if ' + team + ' wins.'
    );
    return gain;
  });
}

function leverageSplit(game, index, members) {
  if (game.points < 30) return null;
  const picks = members.map(member => member.picks[index]).filter(Boolean);
  const tally = tallyPicks(picks);
  return tally.length && tally[0][1] * 4 < picks.length * 3 ? {picks, tally} : null;
}

function renderLeverageGames(schedule, members, percent, viable) {
  const confirmed = [];
  const projected = [];
  for (const {game, index} of schedule) {
    const distribution = leverageSplit(game, index, members);
    if (!distribution) continue;
    const {picks, tally} = distribution;
    const isProjected = game.home === 'TBD' || game.away === 'TBD';
    const name = isProjected ? game.name : game.home + ' vs ' + game.away;
    const title = node('div', '', 'news-upset-title');
    title.append(node('strong', name), node('span', game.points + ' contest pts', 'news-leverage-points'));
    const split = tally.map(([team, count]) => team + ' ' + count + '/' + picks.length +
      ' (' + percent.format(count / picks.length) + ')').join(' · ');
    const item = node('li', '');
    item.append(title, node('div', split, 'news-upset-detail'), ...pickGainLines(game, index, members, tally, viable[index]));
    (isProjected ? projected : confirmed).push(item);
  }
  byId('news-leverage-confirmed').replaceChildren(...(confirmed.length ? confirmed :
    [node('li', 'No confirmed matchups meet the cutoff.', 'news-empty muted')]));
  byId('news-leverage-projected-list').replaceChildren(...projected);
  byId('news-leverage-projected').hidden = !projected.length;
  byId('news-leverage-projected-heading').textContent = 'Projected playoff games (' + projected.length + ')';
}

function renderNextBowls(schedule, members, viable, spreads, now = new Date()) {
  const eastern = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
  });
  const clock = Object.fromEntries(eastern.formatToParts(now).map(({type, value}) => [type, Number(value)]));
  const today = Date.UTC(clock.year, clock.month - 1, clock.day);
  const minutesNow = clock.hour * 60 + clock.minute;
  const nextDays = new Map();
  for (const {game, index} of schedule) {
    const [month, day] = game.date.split(' ');
    const monthIndex = seasonMonths.indexOf(month);
    if (game.winner || game.live || monthIndex < 0 || !Number(day)) continue;
    const date = Date.UTC(monthIndex === 0 ? seasonStartYear : seasonStartYear + 1, (monthIndex + 11) % 12, Number(day));
    if (date < today || (date === today && kickoffMinutes(game.time) <= minutesNow)) continue;
    if (!nextDays.has(date)) {
      if (nextDays.size === 2) break;
      nextDays.set(date, []);
    }
    nextDays.get(date).push({game, index});
  }

  const labels = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'});
  const groups = [...nextDays].map(([date, games]) => {
    const group = node('div', '');
    const list = node('ul', '', 'news-list');
    for (const {game, index} of games) {
      const row = node('li', '', 'next-bowl');
      const hasMatchup = game.home !== 'TBD' && game.away !== 'TBD';
      const teams = hasMatchup ? game.home + ' vs. ' + game.away : game.name;
      const description = node('div', '');
      description.append(node('span', teams, 'next-bowl-matchup'));
      description.append(node('span', (hasMatchup ? game.name + ' · ' : '') + game.points + ' pts', 'next-bowl-meta'));
      const checked = spreads?.favoriteCheck?.games[game.name];
      const favorite = checked ?? spreads?.games[game.name]?.[0];
      const asOf = checked ? spreads.favoriteCheck.asOf : spreads?.asOf;
      if (hasMatchup && (favorite === game.home || favorite === game.away)) {
        const line = node('span', '', 'next-bowl-favorite');
        line.append('Favorite ', node('strong', favorite), ' · as of ' + asOf);
        description.append(line);
      }
      const tally = tallyPicks(members.map(member => member.picks[index]).filter(Boolean));
      description.append(...pickGainLines(game, index, members, tally, viable[index]));
      const time = kickoffMinutes(game.time) < 1440 ? game.time + ' ET' : 'Time TBD';
      row.append(node('span', time, 'next-bowl-time'), description);
      list.append(row);
    }
    group.append(node('h4', labels.format(date)), list);
    return group;
  });
  byId('next-bowl-days').replaceChildren(...(groups.length ? groups : [node('p', 'No upcoming games.', 'muted')]));
}

function appendUpsetAlert(item, team, picks, total) {
  if (!team || picks * 2 >= total) return;
  item.classList.add('upset-alert');
  item.append(node('span', 'Upset Alert · ' + picks + ' of ' + total + ' picked ' + team, 'upset-alert-label'));
}

function gameRecap(game) {
  if (game.playRecap) return game.playRecap;
  const winner = game.winner;
  const loser = winner === game.home ? game.away : game.home;
  if (!game.finalScore) return winner + ' beat ' + loser + ' in the ' + game.name + '.';
  const {homePoints, awayPoints} = game.finalScore;
  const high = Math.max(homePoints, awayPoints), low = Math.min(homePoints, awayPoints);
  if (winner === 'Tulsa' && loser === 'Kennesaw State' && high === 29 && low === 23)
    return 'Kennesaw State took a 23–21 lead on Daniel Kinney’s 51-yard field goal with 2:37 left. With 14 seconds remaining, Dexter Williams II found Oran Singleton Jr. for a 31-yard touchdown to win it for Tulsa.';
  if (winner === 'North Texas' && loser === 'Buffalo' && high === 44 && low === 35)
    return 'Buffalo erased a 28–20 halftime deficit and led 29–28 entering the fourth quarter. Tayven Jackson’s 4-yard touchdown pass to Kyle Koch put North Texas back in front and started a run of 16 unanswered points.';
  const [w,l] = game.periods ?? [];
  const sum = a => a.reduce((n,v) => n + v, 0);
  if (w?.length >= 4 && w.length === l?.length && [...w,...l].every(Number.isInteger) && sum(w) === high && sum(l) === low) {
    if (w.length > 4) return winner + ' outscored ' + loser + ' ' + sum(w.slice(4)) + '–' + sum(l.slice(4)) + ' in overtime to win the ' + game.name + '.';
    for (const n of [3,2]) {
      const a = sum(w.slice(0,n)), b = sum(l.slice(0,n));
      const when = n === 3 ? 'entering the fourth quarter' : 'at halftime';
      const span = n === 3 ? 'fourth quarter' : 'second half';
      if (a <= b) return (a === b ? 'The teams were tied ' + a + '–' + b : winner + ' trailed ' + b + '–' + a) + ' ' + when + '. ' + winner + ' outscored ' + loser + ' ' + (high-a) + '–' + (low-b) + ' in the ' + span + ' to win.';
    }
    return winner + ' led ' + sum(w.slice(0,2)) + '–' + sum(l.slice(0,2)) + ' at halftime and finished with a ' + (high-low) + '-point win over ' + loser + '.';
  }
  return low === 0 ? winner + ' shut out ' + loser + ' in the ' + game.name + '.' : winner + ' beat ' + loser + ' by ' + (high-low) + ' points in the ' + game.name + '.';
}

function renderBowlScores(schedule, members) {
  const liveGames = schedule.filter(({game}) => game.live && !game.winner).map(({game, index}) => {
    const leader = liveLeader(game);
    const picksForLeader = leader ? members.filter(member => member.picks[index] === leader).length : 0;
    const item = node('li', '');
    item.append(node('strong', 'LIVE · ' + game.name), node('span', liveScoreText(game), 'live-score'));
    if (game.live.highlight) item.append(node('div', game.live.highlight, 'live-highlight'));
    appendUpsetAlert(item, leader, picksForLeader, members.length);
    return item;
  });
  const formatNames = new Intl.ListFormat('en-US');
  const finished = schedule.filter(({game}) => game.winner).reverse();
  const finals = finished.map(({game, index}) => {
    const names = members.filter(member => member.picks[index] === game.winner).map(member => member.name);
    const score = game.finalScore ? bowlScoreText(game, game.finalScore) : game.winner + ' wins';
    const item = node('li', '');
    item.id = finalResultId(index);
    item.append(node('strong', game.name + ' · ' + game.date));
    item.tabIndex = -1;
    item.append(node('span', 'Final · ' + score, 'live-score'));
    appendUpsetAlert(item, game.winner, names.length, members.length);
    item.append(node('p', gameRecap(game), 'game-recap'));
    const points = names.length ? game.points + ' contest pts each · ' + formatNames.format(names) : 'No entries earned points.';
    item.append(node('span', points, 'final-bowl-points'));
    return item;
  });
  byId('final-bowl-games').replaceChildren(...finals);
  byId('completed-empty').hidden = finished.length > 0;

  const board = byId('live-board');
  board.replaceChildren(...liveGames);
  board.hidden = !liveGames.length;
  const headline = byId('bowl-headline-scores');
  const latest = [];
  if (!liveGames.length && finished.length) {
    const {game, index} = finished[0];
    const item = node('li', '', 'live-score');
    const score = game.finalScore ? bowlScoreText(game, game.finalScore) : game.winner + ' wins';
    item.append(finalResultLink(index, 'Final · ' + score));
    appendUpsetAlert(item, game.winner, members.filter(member => member.picks[index] === game.winner).length, members.length);
    latest.push(item);
  }
  headline.replaceChildren(...latest);
  headline.hidden = !latest.length;
  return finished;
}

function renderDailyBrief(finished, members) {
  byId('daily-brief').hidden = !finished.length;
  if (!finished.length) return;

  const undefeated = members.filter(member => member.correct === finished.length).length;
  const standings = byId('daily-brief-standings');
  const entryCount = members.length + (members.length === 1 ? ' entry' : ' entries');
  standings.textContent = entryCount + '.';
  if (members.length) {
    const topScore = members[0].score;
    const leaders = members.filter(member => member.score === topScore);
    const leaderText = leaders.length <= 3
      ? new Intl.ListFormat('en-US').format(leaders.map(member => member.name))
      : leaders.length + ' entries';
    const record = undefeated ? undefeated + ' of ' + entryCount +
      (undefeated === 1 ? ' is still undefeated.' : ' are still undefeated.') : entryCount + ' in the pool.';
    standings.textContent = record + ' ' + leaderText + (leaders.length === 1 ? ' leads' : ' lead') +
      ' with ' + topScore + ' points.';

    const winless = members.filter(member => member.correct === 0);
    if (finished.length === 2 && winless.length === 1 && winless[0].name === 'Rodd') {
      standings.append(' Rodd is 0–2 and making an early run at the worst-picks prize.');
    }
  }

  const latestDate = finished[0].game.date;
  byId('daily-brief-date').textContent = 'Final scores · ' + latestDate;
  const latestFinals = finished.filter(({game}) => game.date === latestDate).reverse();
  byId('daily-brief-finals').replaceChildren(...latestFinals.map(({game, index}) => {
    const item = node('li', '');
    const score = game.finalScore ? bowlScoreText(game, game.finalScore) : game.winner + ' wins';
    item.append(finalResultLink(index, score));
    return item;
  }));
}

function renderNews(games, schedule, members, viable) {
  const finished = renderBowlScores(schedule, members);
  renderDailyBrief(finished, members);
  renderNextBowls(schedule, members, viable);
  byId('news-entry-count').textContent = members.length + (members.length === 1 ? ' approved entry' : ' approved entries');
  const championship = games.findIndex(game => game.points === 150);
  const picks = members.map(member => member.picks[championship]).filter(Boolean);
  const percent = new Intl.NumberFormat('en-US', {style: 'percent', maximumFractionDigits: 1});
  const breakdown = tallyPicks(picks)
    .map(([team, count]) => {
      const item = node('li', '', 'news-champion');
      item.append(node('strong', team), node('span', percent.format(count / picks.length) +
        ' (' + count + ' of ' + picks.length + ')'));
      if (['Notre Dame', 'Miami (FL)', 'Utah'].includes(team)) {
        const names = members.filter(m => m.picks[championship] === team).map(m => m.name);
        item.append(node('span', new Intl.ListFormat('en-US').format(names), 'champion-names'));
      }
      return item;
    });
  byId('news-champions').replaceChildren(...(breakdown.length ? breakdown : [node('li', 'No title picks yet.', 'muted')]));
  renderLeverageGames(schedule, members, percent, viable);


  fetch('entry-spreads.json').then(response => {
    if (!response.ok) throw new Error('Point spreads unavailable');
    return response.json();
  }).then(spreads => {
    renderNextBowls(schedule, members, viable, spreads);
    renderUpsetPicks(schedule, members, spreads);
  }).catch(() => {
    byId('news-upsets').replaceChildren(node('li', 'Point spreads unavailable.', 'muted'));
  });
}

function differentPicks(schedule, members, viable) {
  return schedule.flatMap(({game, index}) => {
    const picks = members.map(member => member.picks[index]);
    if (new Set(picks).size < 2) return [];
    const canScore = picks.map(pick => !game.winner && viable[index].has(pick));
    const pointsOnLine = canScore.some(Boolean) ? game.points : 0;
    return [{game, picks, pointsOnLine, canScore}];
  });
}

function renderPickComparison(container, differences, members, {showSummary = true} = {}) {
  if (!differences.length) {
    container.replaceChildren(node('p', 'These entries have identical picks.', 'muted'));
    return;
  }

  const region = node('div', '', 'score-table-region');
  region.tabIndex = 0;
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', 'Games with differing picks');
  const table = node('table', '', 'score-table');
  const header = table.createTHead().insertRow();
  for (const label of ['Matchup', 'Points', ...members.map(member => member.name)]) {
    const heading = node('th', label);
    heading.scope = 'col';
    header.append(heading);
  }
  const body = table.createTBody();
  for (const {game, picks, pointsOnLine} of differences) {
    const row = body.insertRow();
    if (isPlayoff(game)) row.className = 'playoff-game';
    const matchup = game.home === 'TBD' || game.away === 'TBD' ? game.name : game.home + ' vs. ' + game.away;
    const heading = node('th', matchup);
    heading.scope = 'row';
    const points = game.points + ' pts' + (game.winner ? ' · Final' : pointsOnLine ? '' : ' · No live picks');
    if (game.live) heading.append(' ', node('span', 'Live ' + liveScoreText(game), 'live-score'));
    const leader = liveLeader(game);
    row.append(heading, node('td', points), ...picks.map(pick => {
      const cell = node('td', pick || '—', pick && pick === game.winner ? 'correct' : pick && pick === leader ? 'live-leading' : '');
      if (pick && pick === leader) cell.append(node('span', ' · Pick is currently ahead', 'visually-hidden'));
      return cell;
    }));
  }
  region.append(table);
  container.replaceChildren(region);
  if (!showSummary) return;

  const summary = node('p', '', 'ceiling');
  const total = differences.reduce((points, row) => points + row.pointsOnLine, 0);
  summary.append(node('strong', total + ' pts'), node('span', 'still on the line · ' +
    differences.length + ' differing ' + (differences.length === 1 ? 'pick' : 'picks')));
  container.prepend(summary);
  if (members.length === 3) {
    const pairs = node('ul', '', 'compare-pairs');
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
      const rows = differences.filter(({picks}) => picks[a] !== picks[b]);
      const points = rows.reduce((sum, {game, canScore}) =>
        sum + (canScore[a] || canScore[b] ? game.points : 0), 0);
      pairs.append(node('li', members[a].name + ' vs. ' + members[b].name + ' · ' +
        rows.length + (rows.length === 1 ? ' difference' : ' differences') + ' · ' + points + ' pts on the line'));
    }
    summary.after(pairs);
  }
}

function setupPickComparisons(schedule, members, viable) {
  const choices = byId('compare-choices');
  const previous = [...choices.querySelectorAll('[aria-pressed=true]')].map(button => button.textContent);
  const selected = new Set(previous.map(name => members.find(member => member.name === name)).filter(Boolean));
  const status = byId('compare-status');
  const results = byId('compare-results');
  function updateChoices() {
    for (const [index, choice] of buttons.entries()) {
      const active = selected.has(members[index]);
      choice.setAttribute('aria-pressed', String(active));
      choice.disabled = !active && selected.size === 3;
    }
    const compared = [...selected];
    const differences = compared.length < 2 ? [] : differentPicks(schedule, compared, viable);
    status.textContent = members.length < 2 ? 'Two approved entries are needed to compare picks.' :
      compared.length + ' of 3 selected' + (compared.length < 2 ? '' : ' · ' + differences.length + ' differing picks');
    if (compared.length < 2) results.replaceChildren();
    else renderPickComparison(results, differences, compared);
  }
  const buttons = members.map(member => {
    const button = node('button', member.name);
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      if (selected.has(member)) selected.delete(member);
      else if (selected.size < 3) selected.add(member);
      updateChoices();
    });
    return button;
  });
  choices.replaceChildren(...buttons);
  updateChoices();

  const featured = ['Rodd', 'Hank', 'Jack'].map(name => members.find(member => member.name === name));
  if (featured.every(Boolean)) {
    const differences = differentPicks(schedule, featured, viable);
    renderPickComparison(byId('news-comparison-results'), differences, featured, {showSummary: false});
    byId('news-comparison').hidden = false;
  }
}

function setupTraditionalScroll(grid, listenerOptions) {
  const controls = byId('traditional-scroll-controls');
  const left = byId('traditional-scroll-left');
  const right = byId('traditional-scroll-right');
  const pinnedColumn = grid.querySelector('thead th');

  function update() {
    const maxScroll = grid.scrollWidth - grid.clientWidth;
    controls.hidden = grid.clientWidth === 0 || maxScroll <= 1;
    left.disabled = grid.scrollLeft <= 1;
    right.disabled = maxScroll - grid.scrollLeft <= 1;
  }

  function scrollPage(direction) {
    const frozenWidth = pinnedColumn?.offsetWidth ?? 0;
    const pageWidth = Math.max(44, grid.clientWidth - frozenWidth - 16);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    grid.scrollBy({left: direction * pageWidth, behavior: reduceMotion ? 'instant' : 'smooth'});
  }

  left.addEventListener('click', () => scrollPage(-1), listenerOptions);
  right.addEventListener('click', () => scrollPage(1), listenerOptions);
  grid.addEventListener('scroll', update, listenerOptions);
  const observer = new ResizeObserver(update);
  observer.observe(grid);
  listenerOptions.signal.addEventListener('abort', () => observer.disconnect(), {once: true});
  update();
}

let viewListeners;

function render({games, entries}) {
  viewListeners?.abort();
  viewListeners = new AbortController();
  const listenerOptions = {signal: viewListeners.signal};
  const schedule = games.map((game, index) => ({game, index, kickoff: kickoffOrder(game)}))
    .sort((a, b) => a.kickoff - b.kickoff || a.index - b.index);
  const openGames = schedule.filter(({game}) => !game.winner);
  const completedGames = schedule.filter(({game}) => game.winner);
  const roster = byId('roster');
  const familyView = byId('family-view');
  const traditionalView = byId('traditional-view');
  const compareView = byId('compare-view');
  const familyLink = byId('family-view-link');
  const traditionalLink = byId('traditional-view-link');
  const compareLink = byId('compare-view-link');
  const grid = byId('traditional-grid');
  const sheet = byId("sheet");
  roster.before(sheet);
  sheet.hidden = true;
  roster.replaceChildren();
  const viable = [];
  games.forEach((game, i) => {
    viable[i] = new Set(game.winner ? [game.winner] : game.from.flatMap((source, side) => {
      if (source !== null) return [...viable[source]];
      return [side === 0 ? game.home : game.away];
    }));
  });
  const members = entries.map((entry, index) => {
    const member = {...entry, key: 'entry-' + (index + 1), score: 0, remaining: 0, correct: 0};
    games.forEach((game, i) => {
      const pick = entry.picks[i];
      if (game.winner && game.winner === pick) {
        member.score += game.points;
        member.correct++;
      }
      if (!game.winner && viable[i].has(pick)) member.remaining += game.points;
    });
    return member;
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  let currentSort = 'score';
  const sortButtons = document.querySelectorAll('[data-sort]');

  function sortMembers() {
    const sorted = [...members];
    if (currentSort === 'score') {
      sorted.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    } else if (currentSort === 'wins') {
      sorted.sort((a, b) => b.correct - a.correct || b.score - a.score || a.name.localeCompare(b.name));
    } else if (currentSort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }

  function updateRoster() {
    const sortedMembers = sortMembers();
    roster.replaceChildren();
    const links = sortedMembers.map(member => {
      const link = node('a', '', 'roster-link');
      link.href = '#' + member.key;
      link.setAttribute('aria-controls', 'sheet');
      link.setAttribute('aria-expanded', 'false');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || location.hash !== link.hash) return;
        event.preventDefault();
        history.replaceState(null, '', '#family');
        link.removeAttribute('aria-current');
        sheet.hidden = true;
        link.setAttribute('aria-expanded', String(!sheet.hidden));
      });
      const totals = node('span', '', 'roster-totals');
      totals.append(node('strong', (member.score + member.remaining) + ' possible'), node('span', member.score + ' now'));
      link.append(node('span', member.name), totals);
      roster.append(link);
      return link;
    });
    return {links};
  }

  sortButtons.forEach(button => {
    button.addEventListener('click', () => {
      currentSort = button.dataset.sort;
      sortButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn === button)));
      ({links} = updateRoster());
      members.length = 0;
      members.push(...sortMembers());
      renderNews(games, schedule, members, viable);
      setupPickComparisons(schedule, members, viable);
      grid.replaceChildren(members.length ? traditionalTable(openGames, completedGames, members) : node('p', 'No entries recorded yet.', 'muted'));
      setupTraditionalScroll(grid, listenerOptions);
      if (selected) {
        const memberIndex = members.findIndex(m => m.key === selected.key);
        if (memberIndex !== -1) {
          selected = members[memberIndex];
          selectMember(selected.key, false);
        }
      }
    }, listenerOptions);
  });

  let links;
  ({links} = updateRoster());
  members.length = 0;
  members.push(...sortMembers());
  renderNews(games, schedule, members, viable);
  setupPickComparisons(schedule, members, viable);
  if (!members.length) roster.append(node('p', 'No entries recorded yet.', 'muted'));
  const scrollPosition = grid.scrollLeft;
  grid.replaceChildren(members.length ? traditionalTable(openGames, completedGames, members) : node('p', 'No entries recorded yet.', 'muted'));
  grid.scrollLeft = scrollPosition;
  setupTraditionalScroll(grid, listenerOptions);

  const search = byId('search');
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const previousQuery = search.value;
  const previousCategory = buttons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.filter;
  let selected;
  let category = 'all';

  function showPicks() {
    const query = search.value.trim().toLowerCase();
    const matchingRows = gamesForSection => gamesForSection.flatMap(({game, index}) => {
      const pick = selected.picks[index];
      const lateRound = isPlayoff(game);
      if ((category === 'late' && !lateRound) || (category === 'early' && lateRound)) return [];
      if (![pick, game.name].some(value => value?.toLowerCase().includes(query))) return [];
      return [pickRow(game, index, pick, selected.picks, personalLeverage(game, index, pick, members, viable[index]))];
    });
    const rows = matchingRows(openGames);
    const finals = matchingRows(completedGames);
    if (finals.length) rows.push(node('h3', 'Completed Games', 'completed-picks-title'), ...finals);
    byId('picks').replaceChildren(...(rows.length ? rows : [node('p', 'No picks match your search.', 'muted')]));
  }

  function setCategory(value) {
    category = value;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }

  function selectMember(key, moveFocus) {
    selected = members.find(member => member.key === key) || selected || members[0];
    if (!selected) return;
    const expanded = key === selected.key;
    sheet.hidden = !expanded;
    familyLink.href = '#family';
    for (const [index, link] of links.entries()) {
      link.setAttribute('aria-expanded', String(expanded && members[index] === selected));
      if (expanded && members[index] === selected) {
        link.after(sheet);
        link.setAttribute('aria-current', 'true');
      }
      else link.removeAttribute('aria-current');
    }
    const title = byId('entry-title');
    title.textContent = selected.name + '’s picks';
    const champion = selected.picks[games.findIndex(game => game.points === 150)];
    const graded = completedGames.filter(({index}) => selected.picks[index]).length;
    const rank = 1 + members.filter(member => member.score > selected.score).length;
    const tied = members.filter(member => member.score === selected.score).length > 1;
    byId('entry-rank').textContent = (tied ? 'Tied for ' : 'Rank ') + rank + ' of ' + members.length;
    byId('entry-champion').textContent = champion || '—';
    byId('entry-best').textContent = selected.score + selected.remaining;
    byId('entry-current').textContent = selected.score;
    byId('entry-record').textContent = selected.correct + '–' + (graded - selected.correct);
    byId('entry-progress').hidden = false;
    byId('entry-summary').textContent = selected.remaining + ' points still possible';
    byId('pick-controls').hidden = false;
    search.value = '';
    setCategory('all');
    showPicks();
    if (moveFocus && expanded) {
      const row = links[members.indexOf(selected)];
      row.focus({preventScroll:true});
      row.scrollIntoView({block:"start"});
    } else if (moveFocus && key === "family") roster.scrollIntoView();
  }


  function showView(moveFocus = false) {
    const key = location.hash.slice(1);
    const finalResult = /^final-result-\d+$/.test(key);
    const views = [
      ['family', familyView, familyLink],
      ['traditional', traditionalView, traditionalLink],
      ['news', byId('bowl-news'), byId('news-view-link')],
      ['completed', byId('final-bowls'), byId('completed-view-link')],
      ['compare', compareView, compareLink]
    ];
    const route = finalResult ? 'completed' : key;
    const active = views.find(([name]) => name === route) || views[0];
    for (const [name, panel, link] of views) {
      panel.hidden = name !== active[0];
      if (panel.hidden) link.removeAttribute('aria-current');
      else link.setAttribute('aria-current', 'page');
    }
    if (active[1] === familyView) selectMember(key, moveFocus);
    else if (finalResult && byId(key)) {
      if (moveFocus || !hasShownView) revealFinalResult(key);
    } else if (moveFocus) active[1].querySelector('h2').focus();
    hasShownView = true;
  }
  for (const button of buttons) button.addEventListener('click', () => {
    setCategory(button.dataset.filter);
    showPicks();
  }, listenerOptions);
  search.addEventListener('input', showPicks, listenerOptions);
  window.addEventListener('hashchange', () => showView(true), listenerOptions);
  showView();

  if (selected && previousCategory) {
    search.value = previousQuery;
    setCategory(previousCategory);
    showPicks();
  }
}

let previousScoreboard = '';
let scoreboardRefreshMs = 15 * 60_000;
async function refreshScoreboard() {
  try {
    const response = await fetch('contest.json');
    if (!response.ok) throw new Error('Contest data unavailable');
    const contest = await response.json();
    scoreboardRefreshMs = contest.refreshMs ?? scoreboardRefreshMs;
    const snapshot = JSON.stringify(contest, (key, value) => key === 'checkedAt' ? undefined : value);
    if (snapshot !== previousScoreboard) {
      render(contest);
      previousScoreboard = snapshot;
    }
  } catch {
    if (!previousScoreboard) {
      const message = 'Entries could not be loaded. Refresh to try again.';
      byId('roster').textContent = message;
      byId('traditional-grid').textContent = message;
      byId('compare-status').textContent = message;
    }
  } finally {
    setTimeout(refreshScoreboard, scoreboardRefreshMs);
  }
}

refreshScoreboard();
