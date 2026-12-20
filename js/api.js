// Связь приложения с базой (Supabase). Экран знает только эти шесть действий — базу можно заменить, не трогая экраны.
// Каждое действие несёт код агента; база сама проверяет его и отвечает null, если код не подходит.
(function () {
  'use strict';
  function supabase(cfg) {
    const url = String(cfg.url || '').replace(/\/+$/, ''), key = String(cfg.key || '');
    async function rpc(fn, args) {
      const headers = { 'Content-Type': 'application/json', apikey: key };
      if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key;   // старый ключ anon — это JWT
      let res;
      try {
        res = await fetch(url + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args || {}), cache: 'no-store' });
      } catch (e) {
        throw Object.assign(new Error('Нет связи'), { offline: true });
      }
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
      if (!res.ok) {
        const msg = (body && (body.message || body.hint)) || ('ошибка ' + res.status);
        throw Object.assign(new Error(msg), { status: res.status });
      }
      return body;
    }
    return {
      state: code => rpc('club_state', { p_code: code }),
      rsvp: (code, answer) => rpc('set_rsvp', { p_code: code, p_answer: answer || '' }),
      like: (code, id) => rpc('toggle_like', { p_code: code, p_news_id: id }),
      postNews: (code, body) => rpc('post_news', { p_code: code, p_body: body }),
      deleteNews: (code, id) => rpc('delete_news', { p_code: code, p_news_id: id })
    };
  }
  // проверочная база на компьютере (window.CLUB_DEMO_API) — только для страницы проверки
  window.ClubApi = { make: cfg => window.CLUB_DEMO_API || supabase(cfg) };
})();
