// Приложение агентства «Алекса и партнёры» для телефонов сыщиков.
// Вход — по личному коду агента (его выдаёт пульт агентства → «Приложение»). Данные — из базы (js/api.js),
// правила званий — js/rules.js, материалы дел — js/cases.js. Экраны: вход, сводка, доска почёта, дела, удостоверение.
(() => {
  'use strict';
  const R = window.RULES, CFG = window.CLUB_CONFIG || {}, API = window.ClubApi.make(CFG), CASES = window.CASE_INFO || {};
  const READY = !!window.CLUB_DEMO_API || !!(CFG.url && CFG.key);
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); };
  const day = v => new Date(typeof v === 'string' && v.length <= 10 ? v + 'T12:00:00' : v);
  const fmt = (v, o) => { const d = day(v); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', o || { day: 'numeric', month: 'long' }); };
  const fmtT = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); };
  const pic = s => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : '';
  const codeFmt = c => String(c || '').replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');

  // ——— память телефона: код агента и последний ответ базы (чтобы открываться сразу и без сети) ———
  const LS = k => { try { return JSON.parse(localStorage.getItem('agentstvo-' + k)); } catch (e) { return null; } };
  const SV = (k, v) => { try { if (v == null) localStorage.removeItem('agentstvo-' + k); else localStorage.setItem('agentstvo-' + k, JSON.stringify(v)); } catch (e) {} };
  const S = { code: LS('code') || '', data: LS('state'), synced: LS('synced') || '', offline: false, busy: false, loginMsg: '' };
  const keep = () => { SV('state', S.data); SV('synced', S.synced); };

  const club = () => (S.data && S.data.club) || {};
  const byId = id => (club().members || []).find(m => m.id === id) || null;
  const ME = () => { const me = S.data && S.data.me; return me ? byId(me.id) || { id: me.id, name: me.chief ? 'Шеф' : 'Сыщик', chief: !!me.chief, no: '' } : null; };
  const fullName = m => m ? m.name + (m.callsign && !m.chief ? ' «' + m.callsign + '»' : '') : '';
  const gone = 'Код агента больше не действует. Спроси у Шефа новый.';

  // ——— значки ———
  const P = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    home: P('<path d="M12 3.5l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"/>'),
    board: P('<path d="M4 20h16M6 20v-5h4v5M10 20V9h4v11M14 20v-8h4v8"/>'),
    cases: P('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    me: P('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14.5 10h4M14.5 13h3"/>'),
    back: P('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    next: P('<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    yes: P('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    no: P('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
    heart: P('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    doc: P('<path d="M7 3.5h7l4 4v13H7z M14 3.5v4h4 M9.5 12h6 M9.5 15h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
    play: P('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>')
  };
  const STAR = '<svg viewBox="0 0 24 22"><path d="M12 1L14.65 8.36L22.46 8.6L16.28 13.39L18.47 20.9L12 16.5L5.53 20.9L7.72 13.39L1.54 8.6L9.35 8.36Z"/></svg>';
  const PAW = '<svg viewBox="0 0 100 100"><ellipse cx="50" cy="66" rx="20" ry="16"/><ellipse cx="27" cy="42" rx="8" ry="10.5" transform="rotate(-25 27 42)"/><ellipse cx="42" cy="29" rx="8" ry="11"/><ellipse cx="58" cy="29" rx="8" ry="11"/><ellipse cx="73" cy="42" rx="8" ry="10.5" transform="rotate(25 73 42)"/></svg>';
  const TH = new Set(R.LADDER.map(([n]) => n).filter(n => n > 0));
  const ava = (m, size = 40, me = false) => `<span class="ava${me ? ' me' : ''}" style="--s:${size}px" aria-hidden="true">${m && pic(m.photo) ? `<img src="${pic(m.photo)}" alt="">` : m && m.cat ? PAW : esc(String((m && m.name) || '?')[0])}</span>`;
  const srow = n => { let g = ''; for (let i = 1; i <= 15; i++) g += `<i class="${n >= i ? 'on' : ''}${TH.has(i) ? ' th' : ''}">${STAR}</i>`; return `<div class="srow" role="img" aria-label="${plural(n, 'звезда', 'звезды', 'звёзд')} из 15">${g}</div>`; };
  const pill = (m, me) => `<span class="pill${me && m.id === me.id ? ' me' : ''}">${ava(m, 28)}${esc(m.name)}</span>`;

  // ——— каркас ———
  const tbar = on => `<nav class="tbar" aria-label="Разделы">${[['home', 'Сводка', IC.home], ['board', 'Доска', IC.board], ['cases', 'Дела', IC.cases], ['me', 'Я', IC.me]]
    .map(([k, t, i]) => `<a href="#${k}" class="${on === k ? 'on' : ''}"${on === k ? ' aria-current="page"' : ''}>${i}<span>${t}</span></a>`).join('')}</nav>`;
  const top = (title, back, noMe) => `<header class="top">${back ? `<a class="back" href="${back[0]}">${IC.back}${esc(back[1])}</a>` : ''}<h1>${esc(title)}</h1>${back || noMe ? '' : `<a class="me" href="#me" aria-label="Моё удостоверение">${ava(ME(), 40)}</a>`}</header>`;
  function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  const modal = document.getElementById('modal');
  function openModal(html) { modal.innerHTML = `<div class="box">${html}<button class="btn close" data-act="close">Закрыть</button></div>`; modal.classList.add('on'); }
  function closeModal() { modal.classList.remove('on'); modal.innerHTML = ''; }   // innerHTML = '' останавливает видео
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-act="close"]')) closeModal(); });

  // ——— вход по коду агента ———
  function vLogin() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const how = ios
      ? '<ol><li>Открой эту страницу в Safari.</li><li>Нажми «Поделиться» — квадрат со стрелкой.</li><li>Выбери «На экран „Домой“» и нажми «Добавить».</li><li>Открой «Агентство» с экрана телефона и введи код.</li></ol>'
      : '<ol><li>Открой эту страницу в Chrome.</li><li>Нажми ⋮ в правом верхнем углу.</li><li>Выбери «Установить приложение» или «Добавить на главный экран».</li><li>Открой «Агентство» с экрана телефона и введи код.</li></ol>';
    return `<main class="view login"><img class="emb" src="img/emblem.png" alt=""><h1>Алекса и партнёры</h1><div class="tg">детективное агентство · частный сыск</div>
      ${READY ? '' : '<p class="warn" role="alert">Приложение ещё настраивается. Шеф пришлёт приглашение, когда всё будет готово.</p>'}
      ${S.loginMsg ? `<p class="warn" role="alert">${esc(S.loginMsg)}</p>` : ''}
      <form id="loginForm" novalidate><label>Код агента<input id="code" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000" maxlength="14" value="${esc(codeFmt(S.code))}"${READY ? '' : ' disabled'}></label>
        <button class="btn primary big" type="submit"${READY ? '' : ' disabled'}>Войти</button></form>
      <p class="hint">Код пришлёт Шеф в личном сообщении. Телефон его запомнит.</p>
      ${installed ? '' : `<details class="howto"><summary>Как поставить приложение на экран телефона</summary>${how}</details>`}</main>`;
  }

  // ——— Сводка ———
  function vHome() {
    const me = ME(), n = club().next, h = new Date().getHours();
    const hi = h < 6 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    let x = `<main class="view">${top('Сводка')}<p class="hello">${hi}, ${esc(me.name)}.</p>`;
    x += n && n.date ? folder(me, n) : `<section class="folder" aria-label="Следующее дело"><div class="kick">Следующее дело</div><div class="ttl">Дата ещё не назначена</div><div class="where">Шеф объявит её здесь.</div></section>`;
    if (me.chief) x += chiefPanel(n);
    else if (R.plays(me)) x += rankCard(me);
    x += newsBlock(me);
    if (S.synced) x += `<p class="sync">${S.offline ? 'Нет связи · данные от ' : 'Обновлено '}${esc(fmtT(S.synced))} · <button data-act="refresh">Обновить</button></p>`;
    return x + '</main>' + tbar('home');
  }
  function folder(me, n) {
    const d = R.daysTo(n.date), past = d < 0, s = R.rsvpSummary(club(), S.data.rsvp), mine = s.by[me.id], info = CASES[n.caseId] || {};
    const when = d === 0 ? 'сегодня!' : d === 1 ? 'завтра' : d > 1 ? 'через ' + plural(d, 'день', 'дня', 'дней') : 'вечер прошёл';
    let x = `<section class="folder" aria-label="Следующее дело"><div class="kick">Следующее дело${n.caseNo ? ' · № ' + esc(n.caseNo) : ''}</div>
      <div class="ttl">${n.title ? '«' + esc(n.title) + '»' : 'Дело в сейфе Шефа'}</div><span class="stamp">Совершенно секретно</span>
      <div class="when">${esc(fmt(n.date, { weekday: 'long', day: 'numeric', month: 'long' }))}${n.time ? ' · ' + esc(n.time) : ''}</div>${n.place ? `<div class="where">${esc(n.place)}</div>` : ''}<span class="chip">${when}</span>`;
    if (R.plays(me) && !past) x += `<div class="rsvp" role="group" aria-label="Придёшь?">
      <button class="yes${mine === 'yes' ? ' on' : ''}" data-act="rsvp" data-v="yes" aria-pressed="${mine === 'yes'}">${IC.yes}Приду</button>
      <button class="no${mine === 'no' ? ' on' : ''}" data-act="rsvp" data-v="no" aria-pressed="${mine === 'no'}">${IC.no}Не смогу</button></div>`;
    if (!past) x += `<div class="going"><span class="stack">${s.yes.slice(0, 6).map(m => ava(m, 30)).join('')}</span><span>Придут <b>${s.yes.length}</b> из ${s.all.length}${s.wait.length ? ' · не ответили ' + s.wait.length : ''}</span></div>`;
    return x + `<div class="facts"><button class="btn paper" data-act="pov">${IC.doc}Повестка</button>${info.teaser ? `<button class="btn paper" data-act="teaser">${IC.play}Тизер</button>` : ''}</div></section>`;
  }
  function chiefPanel(n) {
    const c = club(), pushed = S.data.pushed_at;
    let x = '<section class="card chief" aria-label="Пульт Шефа"><div class="kick">Пульт Шефа</div>';
    if (!(c.members || []).length) x += '<p>Пульт агентства ещё не присылал сыщиков. На компьютере: пульт агентства → «Приложение» → «Отправить в приложение».</p>';
    else if (n && n.date && R.daysTo(n.date) >= 0) {
      const s = R.rsvpSummary(c, S.data.rsvp);
      const grp = (cls, t, ms) => `<div class="rl"><div class="rh ${cls}">${t} · ${ms.length}</div>${ms.length ? `<div class="ms">${ms.map(m => pill(m)).join('')}</div>` : ''}</div>`;
      x += grp('yes', 'Придут', s.yes) + grp('no', 'Не смогут', s.no) + grp('wait', 'Молчат', s.wait);
      const t = R.answeredWithin(c, S.data.rsvp, S.data.announced_at, 48);
      if (t && t.of) {
        const need = Math.ceil(t.of * 2 / 3);
        x += `<p class="metric">Проверка: за первые 48 часов в приложении ответили <b>${t.n} из ${t.of}</b>${t.closed
          ? (t.n >= need ? ' — порог 2/3 взят ✓' : ` — до порога 2/3 не хватило ${need - t.n}`)
          : ` · отсчёт идёт до ${esc(fmtT(Date.parse(S.data.announced_at) + 48 * 36e5))}`}.</p>`;
      }
    } else x += '<p class="mute">Дату следующего вечера назначает пульт агентства на компьютере.</p>';
    return x + `<div class="compose"><label for="newsText">Новость для сыщиков</label>
      <textarea id="newsText" rows="3" maxlength="1000" placeholder="Например: новое дело уже у меня на столе. Явка — 14 февраля в 19:00."></textarea>
      <button class="btn primary" data-act="post">Отправить новость</button></div>
      <p class="mute small">Сыщики, дата вечера и итоги приходят из пульта агентства${pushed ? ' · последний раз ' + esc(fmtT(pushed)) : ''}.</p></section>`;
  }
  function rankCard(me) {
    const c = club(), s = R.stars(c, me), nx = R.nextRank(c, me);
    return `<section class="card" aria-label="Моё звание"><div class="rankcard">${ava(me, 64, true)}<div><div class="nm">${esc(fullName(me))}</div><div class="rk">${esc(R.rankName(c, me))}</div></div></div>${srow(s)}
      ${nx ? `<div class="mute">До звания «${esc(nx.name.toLowerCase())}» — ${plural(nx.need, 'победа', 'победы', 'побед')}</div><div class="bar"><i style="width:${nx.pct}%"></i></div>` : '<div class="mute">Высшее звание</div>'}
      <a class="link" href="#me">Моё удостоверение ${IC.next}</a></section>`;
  }
  function newsBlock(me) {
    const ns = (S.data && S.data.news) || [];
    if (!ns.length) return me.chief ? '' : '<h2>От Шефа</h2><div class="empty">Новостей пока нет.</div>';
    return `<h2>От Шефа</h2><section class="card">${ns.map(nw => `<article class="news"><div class="d">${esc(fmt(nw.at))}</div><div class="t">${esc(nw.body)}</div>
      <button class="heart${nw.mine ? ' on' : ''}" data-act="like" data-id="${+nw.id}" aria-pressed="${!!nw.mine}" aria-label="Нравится, ${+nw.likes}">${IC.heart}${+nw.likes}</button>
      ${me.chief ? `<button class="del" data-act="delnews" data-id="${+nw.id}">Удалить</button>` : ''}</article>`).join('')}</section>`;
  }

  // ——— Доска почёта ———
  function vBoard() {
    const me = ME(), c = club(), rows = R.board(c), L = R.LADDER;
    if (!rows.length) return `<main class="view">${top('Доска почёта')}<div class="empty">Доска появится, когда Шеф отправит сыщиков из пульта агентства.</div></main>` + tbar('board');
    const pills = i => rows.filter(r => r.rank === i).map(r => `<span class="pill${r.m.id === me.id ? ' me' : ''}">${ava(r.m, 28)}${esc(r.m.name)} · ★${r.stars}</span>`).join('');
    return `<main class="view">${top('Доска почёта')}<p class="hello">Одна победа команды — одна звезда каждому её сыщику.</p>
      <div class="ladder">${L.map((l, i) => i).reverse().map(i => `<div class="step${i === L.length - 1 ? ' peak' : ''}"><div class="h"><span class="rn">${L[i][1]}</span><span class="need">${L[i][0] ? 'от ' + plural(L[i][0], 'победы', 'побед', 'побед') : 'с первого дня'}</span></div><div class="who">${pills(i)}</div></div>`).join('')}</div>
      <h2>Места</h2><section class="card rows">${rows.map(r => `<div class="r${r.m.id === me.id ? ' me' : ''}"><span class="pl">${r.place}</span>${ava(r.m, 40)}<span><span class="nm">${esc(fullName(r.m))}</span><br><span class="sub">${esc(R.rankName(c, r.m))} · ${plural(r.cases, 'дело', 'дела', 'дел')}</span></span><span class="st">★ ${r.stars}</span></div>`).join('')}</section></main>` + tbar('board');
  }

  // ——— Дела ———
  function vCases() {
    const c = club(), n = c.next, hs = (c.history || []).slice().reverse();
    let x = `<main class="view">${top('Дела')}`;
    if (n && n.date && R.daysTo(n.date) >= 0) x += `<a class="card case soon" href="#home"><div class="no">Скоро · ${esc(fmt(n.date))}</div><div class="tt">${n.title ? '«' + esc(n.title) + '»' : 'Следующее дело'}</div><div class="mute">Совершенно секретно. Подробности — на вечере.</div></a>`;
    x += hs.length ? hs.map(h => {
      const w = (h.teams || [])[h.winner], others = (h.teams || []).filter((t, i) => i !== h.winner), best = byId(h.bestId);
      return `<a class="card case" href="#case-${esc(h.id)}"><div class="no">${esc(fmt(h.date, { day: 'numeric', month: 'long', year: 'numeric' }))} · Дело № ${esc(h.caseNo)}</div><div class="tt">«${esc(h.caseTitle)}»</div>
        <div class="res">${w ? `<span>★ <b>${esc(w.name)}</b> ${+w.total || 0} : ${others.map(t => +t.total || 0).join(' : ')}</span>` : ''}<span>${best || h.best ? 'Лучший сыщик: ' + esc(best ? best.name : h.best) : ''}</span></div><div class="go">${IC.next}</div></a>`;
    }).join('') : '<div class="empty">Раскрытые дела появятся здесь после первого вечера.</div>';
    return x + '</main>' + tbar('cases');
  }
  function vCase(id) {
    const c = club(), h = (c.history || []).find(x => x.id === id);
    if (!h) return vCases();
    const me = ME(), best = byId(h.bestId), info = CASES[h.caseId] || {}, promo = R.promotions(c, h), frames = info.frames || [];
    return `<main class="view">${top('«' + h.caseTitle + '»', ['#cases', 'Дела'])}<p class="hello">${esc(fmt(h.date, { day: 'numeric', month: 'long', year: 'numeric' }))} · Дело № ${esc(h.caseNo)}${info.era ? ' · ' + esc(info.era) : ''}</p>
      <section class="card">${(h.teams || []).map((t, i) => `<div class="team${i === h.winner ? ' w' : ''}"><span class="tn">${i === h.winner ? '★ ' : ''}${esc(t.name)}</span><span class="tt">${+t.total || 0}</span><div class="ms">${(t.members || []).map(byId).filter(Boolean).map(m => pill(m, me)).join('')}</div></div>`).join('')}
        ${best || h.best ? `<div class="mute" style="margin-top:12px">Лучший сыщик вечера — <b style="color:var(--gold-l)">${esc(best ? fullName(best) : h.best)}</b></div>` : ''}</section>
      ${promo.length ? `<h2>Приказ о повышении</h2><section class="card"><ul class="promo">${promo.map(p => `<li><span>${esc(fullName(p.m))}</span><b>${esc(p.to.toLowerCase())}</b></li>`).join('')}</ul></section>` : ''}
      ${frames.length ? `<h2>Кадры дела</h2><div class="grid2">${frames.map((f, i) => `<button class="shot" data-act="shot" data-c="${esc(h.caseId)}" data-i="${i}"><img src="${esc(f.src)}" alt="${esc(f.cap)}" loading="lazy"><span>${esc(f.cap)}</span></button>`).join('')}</div>` : ''}
    </main>` + tbar('cases');
  }

  // ——— Удостоверение ———
  function vMe() {
    const m = ME(), c = club(), s = R.stars(c, m), nx = R.nextRank(c, m);
    const F = (l, v) => `<div class="f"><div class="l">${l}</div><div class="v">${esc(v) || '&nbsp;'}</div></div>`;
    return `<main class="view">${top('Удостоверение', null, true)}
      <div class="idw" id="idw"><div class="idc" data-act="flip" role="button" aria-label="Перевернуть удостоверение" tabindex="0">
        <div class="ids"><div class="hd"><div class="ag">Алекса и партнёры</div><div class="tg">детективное агентство · частный сыск</div></div>
          <div class="num"><i></i>Удостоверение <b>№ ${esc(m.no)}</b><i></i></div>
          <div class="body"><div class="ph">${ava(m, 64)}</div><div>${F('Имя', m.name)}${F('Позывной', m.callsign ? '«' + m.callsign + '»' : '')}${F('Звание', R.rankName(c, m))}${F('Специализация', m.spec)}</div></div>
          <div class="stars">${m.chief ? '<div class="cap">Вне званий. Шеф не собирает звёзды — Шеф их раздаёт.</div>' : srow(s) + '<div class="cap">Одна победа — одна звезда</div>'}</div></div>
        <div class="ids back"><img src="img/emblem.png" alt=""><div class="p">Предъявителю сего оказывать всяческое содействие в раскрытии преступлений</div><div class="s">При обнаружении вернуть Шефу.<br>Коту Сириусу не отдавать.</div></div>
      </div></div><p class="fliphint">Нажми на удостоверение, чтобы перевернуть</p>
      ${R.plays(m) ? `<section class="card"><div class="stats"><div><b>${R.casesOf(c, m.id)}</b><span>дел</span></div><div><b>${s}</b><span>звёзд</span></div><div><b>${R.bestsOf(c, m.id)}</b><span>лучший сыщик</span></div></div>
        ${nx ? `<div class="mute" style="margin-top:14px">До звания «${esc(nx.name.toLowerCase())}» — ${plural(nx.need, 'победа', 'победы', 'побед')}</div><div class="bar"><i style="width:${nx.pct}%"></i></div>` : ''}</section>` : ''}
      <section class="card"><div class="kick">Код агента</div><p class="mute" style="margin:8px 0 12px">Нужен, чтобы войти на другом телефоне. Никому его не показывай.</p><button class="btn" data-act="showcode">Показать мой код</button></section>
      <button class="btn big" data-act="logout">Выйти</button></main>` + tbar('me');
  }

  // ——— отрисовка и адреса (#home, #board, #cases, #case-<id>, #me) ———
  function render(toTop) {
    const kept = {}, focus = document.activeElement && document.activeElement.id;
    ['newsText', 'code'].forEach(id => { const el = document.getElementById(id); if (el) kept[id] = el.value; });
    app.classList.toggle('still', !toTop);   // фоновое обновление — без анимации появления
    if (!S.code || !S.data) app.innerHTML = vLogin();
    else {
      const r = location.hash.replace(/^#\/?/, ''), page = r.startsWith('case-') ? 'case' : r;
      app.innerHTML = page === 'board' ? vBoard() : page === 'cases' ? vCases() : page === 'case' ? vCase(r.slice(5)) : page === 'me' ? vMe() : vHome();
    }
    Object.keys(kept).forEach(id => { const el = document.getElementById(id); if (el) el.value = kept[id]; });
    if (focus) { const el = document.getElementById(focus); if (el) el.focus(); }
    if (toTop) window.scrollTo(0, 0);
  }
  addEventListener('hashchange', () => { closeModal(); render(true); });

  // ——— связь с базой ———
  let lastSync = 0;
  async function sync(loud) {
    if (!S.code || S.busy || !READY) return;
    S.busy = true; lastSync = Date.now();
    try {
      const st = await API.state(S.code);
      S.busy = false;
      if (st == null) return logout(gone);
      S.data = st; S.offline = false; S.synced = new Date().toISOString(); keep();
    } catch (e) {
      S.busy = false; S.offline = true;
      if (!S.data) S.loginMsg = e.offline ? 'Нет связи с базой. Проверь интернет и нажми «Войти».' : 'База не ответила. Попробуй чуть позже.';
      else if (loud) toast(e.offline ? 'Нет связи — показываю сохранённое' : 'База не ответила. Попробуй чуть позже.');
    }
    render(false);
  }
  function logout(msg) {
    S.code = ''; S.data = null; S.synced = ''; S.loginMsg = msg || '';
    SV('code', null); SV('state', null); SV('synced', null);
    closeModal(); history.replaceState(null, '', location.pathname); render(true);
  }
  const failed = err => toast(err.offline ? 'Нет связи — не ушло. Попробуй ещё раз.' : 'Не получилось: ' + err.message);

  // ——— действия ———
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'loginForm') return;
    e.preventDefault();
    const code = document.getElementById('code').value.replace(/\D/g, ''), btn = e.target.querySelector('button');
    if (code.length !== 12) { S.loginMsg = 'В коде агента 12 цифр. Проверь, все ли на месте.'; return render(false); }
    btn.disabled = true; btn.textContent = 'Проверяю код…';
    try {
      const st = await API.state(code);
      if (st == null) { S.loginMsg = 'Такого кода нет. Проверь цифры или спроси у Шефа.'; return render(false); }
      S.code = code; S.data = st; S.synced = new Date().toISOString(); S.offline = false; S.loginMsg = '';
      SV('code', code); keep(); lastSync = Date.now();
      history.replaceState(null, '', '#home'); render(true); toast('Добро пожаловать в агентство');
    } catch (err) {
      S.loginMsg = err.offline ? 'Нет связи с базой. Проверь интернет и попробуй ещё раз.' : 'База не ответила: ' + err.message;
      render(false);
    }
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'code') return;
    const el = e.target, v = codeFmt(el.value.replace(/\D/g, '').slice(0, 12));
    if (el.value !== v) el.value = v;
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b || !S.data && b.dataset.act !== 'close') return;
    const a = b.dataset.act, me = ME();
    if (a === 'rsvp') {
      const v = b.dataset.v, before = S.data.rsvp || [], cur = (before.find(r => r.id === me.id) || {}).a, ans = cur === v ? '' : v, now = new Date().toISOString();
      S.data.rsvp = before.filter(r => r.id !== me.id).concat(ans ? [{ id: me.id, a: ans, first: now, at: now }] : []);
      render(false);   // сразу показываем ответ, база подтвердит
      try {
        const r = await API.rsvp(S.code, ans);
        if (r == null) return logout(gone);
        S.data.rsvp = r.rsvp; keep(); render(false);
        toast(ans === 'yes' ? 'Записано: ты придёшь ✓' : ans === 'no' ? 'Записано: в этот раз без тебя' : 'Ответ снят');
      } catch (err) { S.data.rsvp = before; render(false); failed(err); }
    } else if (a === 'like') {
      const id = +b.dataset.id, before = S.data.news;
      S.data.news = before.map(nw => nw.id === id ? Object.assign({}, nw, { mine: !nw.mine, likes: +nw.likes + (nw.mine ? -1 : 1) }) : nw);
      render(false);
      const nb = document.querySelector(`.heart[data-id="${id}"]`); if (nb && nb.classList.contains('on')) nb.classList.add('pop');
      try { const r = await API.like(S.code, id); if (r == null) return logout(gone); S.data.news = r.news; keep(); }
      catch (err) { S.data.news = before; render(false); failed(err); }
    } else if (a === 'post') {
      const ta = document.getElementById('newsText'), body = (ta.value || '').trim();
      if (!body) { ta.focus(); return toast('Сначала напиши новость'); }
      b.disabled = true;
      try {
        const r = await API.postNews(S.code, body);
        if (r == null) return logout(gone);
        S.data.news = r.news; keep(); ta.value = ''; render(false); toast('Новость ушла сыщикам');
      } catch (err) { b.disabled = false; failed(err); }
    } else if (a === 'delnews') {
      if (!confirm('Удалить эту новость? У сыщиков она тоже пропадёт.')) return;
      try { const r = await API.deleteNews(S.code, +b.dataset.id); if (r == null) return logout(gone); S.data.news = r.news; keep(); render(false); toast('Новость удалена'); }
      catch (err) { failed(err); }
    } else if (a === 'flip') document.getElementById('idw').classList.toggle('flip');
    else if (a === 'pov') {
      const n = club().next || {};
      openModal(`<div class="pov"><div class="ag">Алекса и партнёры</div><div class="big">ПОВЕСТКА</div><div class="no">${n.caseNo ? 'ПО ДЕЛУ № ' + esc(n.caseNo) : 'ПО НОВОМУ ДЕЛУ'}</div>
        <p>Кому: ${esc(fullName(me))}</p><p>Вы вызываетесь для раскрытия нового дела. Подробности — совершенно секретно. Клиент ждёт.</p>
        <div class="when">${esc(fmt(n.date, { weekday: 'long', day: 'numeric', month: 'long' }))}${n.time ? ' · ' + esc(n.time) : ''}</div>${n.place ? `<p style="font-style:italic;color:#6d6458">${esc(n.place)}</p>` : ''}<div class="sig">Алекса</div></div>`);
    } else if (a === 'teaser') {
      const n = club().next || {}, info = CASES[n.caseId] || {};
      if (info.teaser) openModal(`<div class="card vid"><div class="kick">Тизер${n.caseNo ? ' дела № ' + esc(n.caseNo) : ''}</div><video src="${esc(info.teaser)}" poster="${esc(info.poster || '')}" controls playsinline preload="metadata"></video></div>`);
    } else if (a === 'shot') {
      const f = ((CASES[b.dataset.c] || {}).frames || [])[+b.dataset.i];
      if (f) openModal(`<img class="full" src="${esc(f.src)}" alt=""><div class="cap">${esc(f.cap)}</div>`);
    } else if (a === 'showcode') openModal(`<div class="card codebox"><div class="kick">Твой код агента</div><div class="code">${esc(codeFmt(S.code))}</div><p class="mute">Введи его на другом телефоне. Никому не показывай.</p></div>`);
    else if (a === 'logout') { if (confirm('Выйти из приложения? Чтобы войти снова, понадобится код агента.')) logout(''); }
    else if (a === 'refresh') sync(true);
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.idc')) { e.preventDefault(); document.getElementById('idw').classList.toggle('flip'); }
    if (e.key === 'Escape') closeModal();
  });
  // вернулись в приложение — подтягиваем свежее (не чаще раза в 30 секунд)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastSync > 30000) sync(false); });

  // ——— запуск ———
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.CLUB_DEMO_API) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.code && !S.data) { app.innerHTML = '<main class="view login"><img class="emb" src="img/emblem.png" alt=""><p class="hint">Открываю дело…</p></main>'; sync(false); }
  else { render(true); if (S.code) sync(false); }
})();
