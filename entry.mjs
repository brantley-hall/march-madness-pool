import {kickoffOrder, matchup, reconcilePicks} from './entry-rules.mjs';

const byId = id => document.getElementById(id);
const form = byId('entry-form');
const nameInput = byId('name');
const review = byId('review');
const submit = byId('submit');
const edit = byId('edit');
const draftKey = 'march-madness-entry-2027';

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey)) || {};
  } catch {
    return {};
  }
}

function clearDraft(receipt) {
  try {
    if (readDraft().receipt === receipt) localStorage.removeItem(draftKey);
  } catch {
    // Storage is optional.
  }
}

function matchupFavorite(game, teams, marketLines, ratings) {
  if (!teams.every(Boolean)) return null;
  const [favorite, opponent, spread] = marketLines[game.name] ?? [];
  if (teams.includes(favorite) && teams.includes(opponent)) {
    return spread > 0 ? {team: favorite, margin: spread, source: 'Market spread'} : null;
  }
  const [first, second] = teams.map(team => ratings[team]);
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null;
  const gap = Math.round((first - second) * 10) / 10;
  return gap ? {team: teams[gap > 0 ? 0 : 1], margin: Math.abs(gap), source: 'ESPN FPI projection'} : null;
}

function gameRow(game, index) {
  const row = node('fieldset', '', game.points >= 40 ? 'game playoff' : 'game');
  row.tabIndex = -1;
  const teams = node('div', '', 'teams');
  const controls = [0, 1].map(side => {
    const label = node('label', '', 'team');
    const input = node('input');
    input.type = 'radio';
    input.name = 'game-' + index;
    input.value = String(side);
    const text = node('span', '', 'team-name');
    const name = node('span');
    const record = node('span', '', 'team-record');
    text.append(name, ' ', record);
    const strength = node('span', '', 'favorite-label');
    strength.hidden = true;
    label.append(input, text, strength);
    teams.append(label);
    return {label, input, name, record, strength};
  });
  const context = game.date + ' · ' + game.time + ' · ' + game.points + ' pts';
  const info = node('p', context, 'game-info');
  row.append(node('legend', game.name), info, teams);
  return {row, controls, info, context};
}

async function postEntry(entry) {
  const ticketResponse = await fetch('/api/entry-ticket?id=' + encodeURIComponent(entry.receipt));
  if (!ticketResponse.ok) throw new Error('The entry form is temporarily unavailable. Please try again.');
  const {ticket} = await ticketResponse.json();
  const response = await fetch('/api/entries', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Entry-Ticket': ticket},
    body: JSON.stringify(entry)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Your entry could not be sent. Please try again.');
  return result;
}

function render(games, spreads, ratings, records) {
  const draft = readDraft();
  const savedPicks = reconcilePicks(games, Array.isArray(draft.picks) ? draft.picks : []);
  const savedName = typeof draft.name === 'string' ? draft.name : '';
  const savedCount = savedPicks.filter(Boolean).length;
  let picks = games.map(() => null);
  let receipt = crypto.randomUUID();
  const sorted = games.map((game, index) => ({index, time: kickoffOrder(game)}))
    .sort((a, b) => a.time - b.time || a.index - b.index)
    .map(({index}) => index);
  const rows = games.map(gameRow);
  const champIndex = games.findIndex(game => game.points === 150);
  byId('matchups').append(...sorted.map(index => rows[index].row));
  const hasMarket = Boolean(spreads.asOf);
  const hasRatings = Object.keys(ratings).length > 0;
  byId('market-as-of').textContent = spreads.asOf || '';
  byId('market-source').hidden = !hasMarket;
  byId('projection-source').hidden = !hasRatings;
  byId('favorite-guide').hidden = !hasMarket && !hasRatings;
  byId('record-date').textContent = records.asOf ? ' · Records through ' + records.asOf : '';

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({name: nameInput.value, picks, receipt}));
    } catch {
      // The form still works when the browser blocks local storage.
    }
  }

  function refresh() {
    games.forEach((game, index) => {
      const teams = matchup(game, picks);
      const favorite = matchupFavorite(game, teams, spreads.games ?? {}, ratings);
      const {info, context, controls} = rows[index];
      info.textContent = favorite?.source === 'ESPN FPI projection' ? context + ' · FPI projection' : context;
      controls.forEach(({label, input, name, record, strength}, side) => {
        const team = teams[side];
        const teamRecord = records.teams?.[team];
        name.textContent = team || 'Pick an earlier winner';
        record.textContent = teamRecord ? '(' + teamRecord.replace('-', '–') + ')' : '';
        input.disabled = !team;
        input.checked = Boolean(team) && team === picks[index];
        const isFavorite = Boolean(favorite) && team === favorite.team;
        strength.hidden = !isFavorite;
        if (isFavorite) {
          const tier = favorite.margin >= 14 ? 'Overwhelming' : favorite.margin >= 7 ? 'Heavy' : 'Slight';
          label.dataset.favorite = tier.toLowerCase();
          label.title = favorite.source + ' · ' + favorite.margin + (favorite.margin === 1 ? ' point' : ' points');
          strength.textContent = tier + ' favorite';
        } else {
          delete label.dataset.favorite;
          label.removeAttribute('title');
          strength.textContent = '';
        }
      });
    });
    byId('progress').textContent = picks.filter(Boolean).length + ' of ' + games.length + ' picks made';
  }

  function changed() {
    receipt = crypto.randomUUID();
    byId('form-message').textContent = '';
    saveDraft();
  }

  nameInput.addEventListener('input', changed);
  rows.forEach(({controls}, index) => {
    controls.forEach(({input}, side) => input.addEventListener('change', () => {
      picks[index] = matchup(games[index], picks)[side];
      picks = reconcilePicks(games, picks);
      refresh();
      changed();
    }));
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      byId('form-message').textContent = 'Enter your name.';
      nameInput.focus();
      return;
    }
    const missing = sorted.find(index => !picks[index]);
    if (missing !== undefined) {
      byId('form-message').textContent = 'Choose a winner for each game. Next up is ' + games[missing].name + '.';
      rows[missing].controls.find(({input}) => !input.disabled)?.input.focus();
      return;
    }
    saveDraft();
    byId('review-message').textContent = '';
    byId('review-summary').textContent = name + ' · ' + games.length + ' picks · Champion ' + picks[champIndex];
    const items = sorted.map(index => {
      const li = node('li');
      li.append(node('span', games[index].name), node('strong', picks[index]));
      return li;
    });
    byId('review-picks').replaceChildren(...items);
    review.showModal();
    byId('review-title').scrollIntoView({block: 'start'});
  });
  review.addEventListener('cancel', event => {
    if (submit.disabled) event.preventDefault();
  });
  edit.addEventListener('click', () => review.close());
  submit.addEventListener('click', async () => {
    submit.disabled = true;
    edit.disabled = true;
    byId('review-message').textContent = 'Sending your picks…';
    try {
      const result = await postEntry({name: nameInput.value.trim(), picks, receipt});
      clearDraft(receipt);
      review.close();
      form.hidden = true;
      byId('submission-detail').textContent = result.name + ' · ' + games.length +
        ' picks · Champion ' + picks[champIndex];
      byId('submission-confirmation').hidden = false;
      byId('submission-confirmation').focus();
    } catch (error) {
      byId('review-message').textContent = error.message || 'Your entry could not be sent. Please try again.';
    } finally {
      submit.disabled = false;
      edit.disabled = false;
    }
  });

  function showForm(focusName = false) {
    byId('draft-choice').hidden = true;
    refresh();
    form.hidden = false;
    if (focusName) nameInput.focus();
  }

  byId('loading').hidden = true;
  if (!savedName.trim() && !savedCount) {
    showForm();
    return;
  }

  byId('draft-detail').textContent = savedCount + ' of ' + games.length +
    ' picks saved' + (savedName.trim() ? ' for ' + savedName.trim() : ' on this device') + '.';
  byId('draft-choice').hidden = false;
  byId('new-entry').addEventListener('click', () => {
    clearDraft(draft.receipt);
    nameInput.value = '';
    showForm(true);
  });
  byId('resume-draft').addEventListener('click', () => {
    picks = savedPicks;
    if (typeof draft.receipt === 'string') receipt = draft.receipt;
    nameInput.value = savedName;
    showForm(true);
  });
}

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load ' + path);
  return response.json();
}

Promise.all([
  fetchJson('/entry-schedule.json'),
  fetchJson('/entry-spreads.json').catch(() => ({})),
  fetchJson('/espn-fpi-2026.json').catch(() => ({})),
  fetchJson('/team-records-2026.json').catch(() => ({}))
])
  .then(([games, spreads, ratings, records]) => render(games, spreads, ratings, records))
  .catch(() => {
    byId('loading').textContent = 'The matchups could not be loaded. Refresh the page to try again.';
  });
