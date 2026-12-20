// Правила агентства «Алекса и партнёры» — те же, что в пульте агентства (js/agency.js пульта).
// Чистые функции над снимком агентства { members, history, next }: без сети, без базы, без экрана.
// Проверки — в «Приложение клуба/проверка/rules.test.js» (node --test).
(function (root) {
  'use strict';
  const LADDER = [[0, 'Стажёр'], [1, 'Лейтенант'], [2, 'Капитан'], [4, 'Майор'], [6, 'Полковник'], [15, 'Генерал']];
  const list = club => (club && club.members) || [];
  const evenings = club => (club && club.history) || [];
  const inTeam = (t, id) => !!t && (t.members || []).includes(id);

  // играет в зачёт: не Шеф, не кот, не в архиве
  const plays = m => !!m && !m.chief && !m.cat && !m.archived;

  // звёзды = победы команды за первые `upto` вечеров (все, если не задано) + «звёзды до пульта»
  function stars(club, m, upto) {
    if (!m) return 0;
    if (m.cat) return 15;
    const hs = upto == null ? evenings(club) : evenings(club).slice(0, upto);
    return hs.reduce((n, h) => n + (h.winner != null && inTeam((h.teams || [])[h.winner], m.id) ? 1 : 0), 0) + (+m.extra || 0);
  }
  function rankIdx(n) { let r = 0; LADDER.forEach(([t], i) => { if (n >= t) r = i; }); return r; }
  function rankName(club, m) {
    if (!m) return '';
    if (m.chief) return 'Шеф агентства';
    if (m.cat) return 'Генерал';
    return LADDER[rankIdx(stars(club, m))][1];
  }
  // следующее звание: сколько побед не хватает и сколько пройдено от прошлой ступени (pct)
  function nextRank(club, m) {
    if (!plays(m)) return null;
    const s = stars(club, m), i = rankIdx(s);
    if (i >= LADDER.length - 1) return null;
    const from = LADDER[i][0], to = LADDER[i + 1][0];
    return { name: LADDER[i + 1][1], need: to - s, pct: Math.max(0, Math.min(100, Math.round((s - from) / (to - from) * 100))) };
  }
  const casesOf = (club, id) => evenings(club).filter(h => (h.teams || []).some(t => inTeam(t, id))).length;
  const bestsOf = (club, id) => evenings(club).filter(h => h.bestId === id).length;

  // доска почёта: по звёздам, потом по числу дел, потом по имени; равные звёзды — одно место
  function board(club) {
    const rows = list(club).filter(plays).map(m => ({ m, stars: stars(club, m), cases: casesOf(club, m.id) }))
      .sort((a, b) => b.stars - a.stars || b.cases - a.cases || String(a.m.name).localeCompare(String(b.m.name), 'ru'));
    rows.forEach(r => { r.place = 1 + rows.filter(o => o.stars > r.stars).length; r.rank = rankIdx(r.stars); });
    return rows;
  }

  // приказ о повышении: кто из победителей вечера поднялся на ступень именно этим вечером
  function promotions(club, h) {
    const i = evenings(club).indexOf(h);
    if (i < 0 || h.winner == null) return [];
    const ids = ((h.teams || [])[h.winner] || {}).members || [];
    return ids.map(id => list(club).find(m => m.id === id)).filter(plays)
      .map(m => ({ m, before: rankIdx(stars(club, m, i)), after: rankIdx(stars(club, m, i + 1)) }))
      .filter(x => x.after > x.before)
      .map(x => ({ m: x.m, to: LADDER[x.after][1] }));
  }

  // ответы на ближайший вечер: rsvp = [{ id, a: 'yes'|'no', first, at }]
  function rsvpSummary(club, rsvp) {
    const by = {};
    (rsvp || []).forEach(r => { by[r.id] = r.a; });
    const all = list(club).filter(plays);
    return { all, by, yes: all.filter(m => by[m.id] === 'yes'), no: all.filter(m => by[m.id] === 'no'), wait: all.filter(m => !by[m.id]) };
  }

  // проверка главного риска (EXP-001): сколько сыщиков ответили в приложении за первые `hours` часов после анонса
  function answeredWithin(club, rsvp, announcedAt, hours, now) {
    if (!announcedAt) return null;
    const limit = Date.parse(announcedAt) + hours * 36e5, ids = new Set(list(club).filter(plays).map(m => m.id));
    const n = (rsvp || []).filter(r => ids.has(r.id) && Date.parse(r.first || r.at) <= limit).length;
    return { n, of: ids.size, closed: (now == null ? Date.now() : now) > limit };
  }

  // сколько дней до даты 'ГГГГ-ММ-ДД' (0 — сегодня, отрицательное — прошла)
  function daysTo(iso, now) {
    const t = new Date(now == null ? Date.now() : now); t.setHours(0, 0, 0, 0);
    return Math.round((new Date(iso + 'T00:00:00') - t) / 864e5);
  }

  const api = { LADDER, plays, stars, rankIdx, rankName, nextRank, casesOf, bestsOf, board, promotions, rsvpSummary, answeredWithin, daysTo };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RULES = api;
})(typeof window !== 'undefined' ? window : globalThis);
