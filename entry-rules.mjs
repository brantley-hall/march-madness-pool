export function matchup(game, picks) {
  return game.from.map((source, side) => source === null
    ? [game.home, game.away][side]
    : picks[source]);
}

export function reconcilePicks(games, input) {
  const picks = [];
  games.forEach((game, index) => {
    const teams = matchup(game, picks);
    picks.push(typeof input[index] === 'string' && teams.includes(input[index])
      ? input[index]
      : null);
  });
  return picks;
}

export function kickoffOrder(game) {
  const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const [month, day] = game.date.split(' ');
  const [hour, minute, period] = game.time.split(/[: ]/);
  return (((months.indexOf(month) * 31 + Number(day)) * 24 + Number(hour) % 12 +
    (period === 'PM' ? 12 : 0)) * 60) + Number(minute);
}
