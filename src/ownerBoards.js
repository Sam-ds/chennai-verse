import { initAuth, getAccount, signInWithGoogle, signOut, onAccount } from './account.js?v=7';
import { db, supabaseReady } from './supabase.js?v=6';
import { track } from './analytics.js';

const $ = (id) => document.getElementById(id);

const signin = $('bd-signin');
const message = $('bd-message');
const dash = $('bd-dash');
const totalsEl = $('bd-totals');
const gridEl = $('bd-grid');
const userEl = $('bd-user');
const googleBtn = $('bd-google');
const signoutBtn = $('bd-signout');
const noteEl = $('bd-signin-note');

const state = {
  forId: '',
  loading: false,
  error: '',
  rows: [],
};

// ---------------------------------------------------------------- date helpers
const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function istKey(date = new Date()) {
  return dayFmt.format(date);
}

function lastDays(count) {
  const today = Date.now();
  const days = [];
  for (let i = count - 1; i >= 0; i--) days.push(istKey(new Date(today - i * 86400000)));
  return days;
}

const TODAY = istKey();
const MONTH = TODAY.slice(0, 7);
const YEAR = TODAY.slice(0, 4);
const SPARK_DAYS = lastDays(14);

// ---------------------------------------------------------------- formatting
const num = (n) => Number(n || 0).toLocaleString('en-IN');

function ctr(impressions, clicks) {
  if (!impressions) return clicks ? '—' : '0%';
  return `${((clicks / impressions) * 100).toFixed(1)}%`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// ---------------------------------------------------------------- grouping
function groupBoards(rows) {
  const boards = new Map();
  for (const row of rows) {
    if (!row || !row.slot_id) continue;
    let board = boards.get(row.slot_id);
    if (!board) {
      board = {
        slotId: row.slot_id,
        brand: row.brand_name || row.slot_id,
        zone: row.zone_id || '',
        impressions: 0,
        clicks: 0,
        today: { impressions: 0, clicks: 0 },
        month: { impressions: 0, clicks: 0 },
        year: { impressions: 0, clicks: 0 },
        days: new Map(),
      };
      boards.set(row.slot_id, board);
    }
    if (!row.day) continue;
    const day = String(row.day);
    const impressions = Number(row.impressions) || 0;
    const clicks = Number(row.clicks) || 0;
    board.impressions += impressions;
    board.clicks += clicks;
    board.year.impressions += impressions;
    board.year.clicks += clicks;
    if (day.startsWith(MONTH)) {
      board.month.impressions += impressions;
      board.month.clicks += clicks;
    }
    if (day === TODAY) {
      board.today.impressions += impressions;
      board.today.clicks += clicks;
    }
    board.days.set(day, {
      impressions: (board.days.get(day)?.impressions || 0) + impressions,
      clicks: (board.days.get(day)?.clicks || 0) + clicks,
    });
  }
  return [...boards.values()].sort((a, b) => (b.impressions + b.clicks) - (a.impressions + a.clicks));
}

// ---------------------------------------------------------------- rendering
function renderChrome(account) {
  if (account) {
    userEl.hidden = false;
    $('bd-user-name').textContent = account.name || 'Owner';
    $('bd-user-email').textContent = account.email || '';
    const avatar = $('bd-avatar');
    if (account.avatar) {
      avatar.src = account.avatar;
      avatar.hidden = false;
    } else {
      avatar.removeAttribute('src');
      avatar.hidden = true;
    }
  } else {
    userEl.hidden = true;
  }
}

function showMessage(title, body, isError = false) {
  message.hidden = false;
  message.replaceChildren();
  if (title) {
    const strong = el('strong', null, title);
    message.appendChild(strong);
    if (body) message.appendChild(document.createTextNode(` ${body}`));
  } else if (body) {
    message.textContent = body;
  }
  message.classList.toggle('is-error', isError);
  dash.hidden = true;
}

function periodBox(label, data) {
  const box = el('div', 'bd-period');
  box.appendChild(el('span', null, label));
  box.appendChild(el('b', null, num(data.impressions)));
  box.appendChild(el('small', null, `${num(data.clicks)} clicks`));
  return box;
}

function spark(board) {
  const wrap = el('div', 'bd-spark');
  const max = Math.max(1, ...SPARK_DAYS.map((day) => board.days.get(day)?.impressions || 0));
  let any = false;
  for (const day of SPARK_DAYS) {
    const value = board.days.get(day)?.impressions || 0;
    if (value) any = true;
    const bar = el('i');
    bar.style.height = `${Math.max(2, Math.round((value / max) * 100))}%`;
    bar.title = `${day}: ${num(value)} impressions`;
    wrap.appendChild(bar);
  }
  if (!any) {
    wrap.replaceChildren(el('span', 'bd-spark-empty', 'No impressions yet this year.'));
  }
  return wrap;
}

function boardCard(board) {
  const card = el('article', 'bd-board');

  const head = el('div', 'bd-board-head');
  const copy = el('div');
  copy.appendChild(el('b', null, board.brand));
  copy.appendChild(el('small', null, board.zone ? `${board.zone} · ${board.slotId}` : board.slotId));
  head.appendChild(copy);
  head.appendChild(el('span', 'bd-chip', board.zone || 'Board'));
  card.appendChild(head);

  const periods = el('div', 'bd-periods');
  periods.appendChild(periodBox('Today', board.today));
  periods.appendChild(periodBox('This month', board.month));
  periods.appendChild(periodBox('This year', board.year));
  card.appendChild(periods);
  card.appendChild(spark(board));
  return card;
}

function renderDashboard(boards) {
  const all = boards.reduce((acc, b) => ({
    impressions: acc.impressions + b.year.impressions,
    clicks: acc.clicks + b.year.clicks,
    today: acc.today + b.today.impressions,
  }), { impressions: 0, clicks: 0, today: 0 });

  totalsEl.replaceChildren();
  const totals = [
    ['Boards', num(boards.length), 'reserved under your account'],
    ['Impressions', num(all.impressions), 'this year · unique sessions'],
    ['Clicks', num(all.clicks), 'this year · board opens'],
    ['Click rate', ctr(all.impressions, all.clicks), `${num(all.today)} views today`],
  ];
  for (const [label, value, hint] of totals) {
    const box = el('div', 'bd-total');
    box.appendChild(el('span', null, label));
    box.appendChild(el('b', null, value));
    box.appendChild(el('em', null, hint));
    totalsEl.appendChild(box);
  }

  gridEl.replaceChildren();
  for (const board of boards) gridEl.appendChild(boardCard(board));
  dash.hidden = false;
  message.hidden = true;
}

// ---------------------------------------------------------------- data
async function load() {
  const account = getAccount();
  renderChrome(account);

  if (!account) {
    state.forId = '';
    signin.hidden = false;
    message.hidden = true;
    dash.hidden = true;
    return;
  }

  signin.hidden = true;

  if (!supabaseReady) {
    showMessage('Stats are offline right now.', 'The database is not configured on this build.');
    return;
  }

  if (state.forId === account.id && !state.loading && !state.error) return;
  state.forId = account.id;
  state.loading = true;
  state.error = '';

  if (!dash.hidden) {
    // keep the current numbers on screen while refreshing
  } else {
    showMessage('', 'Loading your board numbers…');
  }

  try {
    const { data, error } = await db.rpc('my_board_stats');
    if (error) throw error;
    state.rows = Array.isArray(data) ? data : [];
    state.loading = false;
    const boards = groupBoards(state.rows);
    if (!boards.length) {
      showMessage(
        'No boards found for this account.',
        'Reserve a board inside the city or on the founding page using this email, then come back.',
      );
      track('board_dashboard_empty');
      return;
    }
    renderDashboard(boards);
    track('board_dashboard_view', { boards: boards.length });
  } catch (e) {
    state.loading = false;
    state.error = e?.message || 'Could not load board stats.';
    const missingFn = /function|schema|permission|does not exist|Could not find/i.test(state.error);
    showMessage(
      'Live stats are not connected yet.',
      missingFn
        ? 'Run the board metrics section of supabase/schema.sql, then reload. Until then, clicks and impressions are kept in this browser.'
        : state.error,
      true,
    );
  }
}

// ---------------------------------------------------------------- auth
googleBtn.addEventListener('click', async () => {
  noteEl.textContent = 'Opening Google…';
  track('board_dashboard_signin');
  try {
    await signInWithGoogle();
  } catch (e) {
    noteEl.textContent = e.message || 'Could not start Google sign-in.';
  }
});

signoutBtn.addEventListener('click', async () => {
  await signOut();
  state.forId = '';
  state.rows = [];
  await load();
});

onAccount(() => {
  // hydrate() may emit before the page has painted
  setTimeout(load, 0);
});

renderChrome(getAccount());
load();
initAuth().then(() => load());
track('board_dashboard_page');
