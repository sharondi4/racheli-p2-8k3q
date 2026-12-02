/* ההריון של רחלי 2.0 – לוגיקה ותצוגה */
(function () {
  'use strict';
  const KEY = 'racheli-pregnancy.cache.v1';
  const OLDKEY = 'rachel-pregnancy-2.v1';
  const MIGKEY = 'racheli-pregnancy.migrated';
  const DAY = 86400000;

  // ---------- state ----------
  let S = loadCache();
  const ui = { tab: 'home', viewWeek: null, filter: 'all', showOptional: true, pins: true };
  let kickTimer = null;
  let DB = null;
  const sync = { mode: 'init', pending: 0, err: null, savedAt: null, slow: false };

  function loadCache() {
    for (const k of [KEY, OLDKEY]) {
      try {
        const r = JSON.parse(localStorage.getItem(k));
        if (r && typeof r === 'object') return { settings: r.settings || null, entries: Array.isArray(r.entries) ? r.entries : [] };
      } catch (e) { /* ignore */ }
    }
    return { settings: null, entries: [] };
  }
  function saveCache() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const toDN = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
  const fromDN = n => new Date(n * DAY);
  const isoOf = n => fromDN(n).toISOString().slice(0, 10);
  const todayDN = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
  const fmtLong = n => fromDN(n).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fmtShort = n => fromDN(n).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  const fmtGA = d => { d = Math.round(d); return `${Math.floor(d / 7)}+${((d % 7) + 7) % 7}`; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const clean = o => JSON.parse(JSON.stringify(o));
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2800); }
  function askConfirm(msg, okLabel) {
    return new Promise(res => {
      const d = $('#dlg2'); let r = false;
      d.innerHTML = `<div class="form"><h2>${esc(msg)}</h2><div class="sticky-actions"><button class="btn danger" id="cOk">${esc(okLabel || 'אישור')}</button><button class="btn ghost" id="cNo">ביטול</button></div></div>`;
      $('#cOk', d).onclick = () => { r = true; d.close(); };
      $('#cNo', d).onclick = () => d.close();
      d.onclose = () => res(r);
      d.showModal();
    });
  }

  // ---------- sync code (non-Claude hosting) ----------
  const CODEKEY = 'racheli.sync.code';
  const IS_CLAUDE = !!(window.claude && window.claude.use);
  const CFG = window.FIREBASE_CFG || {};
  const hasCfg = !!(CFG.apiKey && CFG.projectId);
  const getCode = () => { try { return localStorage.getItem(CODEKEY) || ''; } catch (e) { return ''; } };
  const setCode = c => { try { if (c) localStorage.setItem(CODEKEY, c); else localStorage.removeItem(CODEKEY); } catch (e) { /* ignore */ } };
  const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const prettyCode = c => (c.match(/.{1,4}/g) || []).join('-');
  function genCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const a = new Uint8Array(12); crypto.getRandomValues(a);
    return [...a].map(x => abc[x % abc.length]).join('');
  }
  (function joinFromHash() {
    const m = /[#&]join=([A-Za-z0-9-]+)/.exec(location.hash || '');
    if (m && hasCfg) { setCode(normCode(m[1])); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } }
  })();

  // ---------- storage: cloud (db) + local cache ----------
  async function persist(fn) {
    saveCache();
    if (!DB) { sync.savedAt = Date.now(); renderStatus(); return true; }
    sync.pending++; renderStatus();
    try { await fn(DB); sync.err = null; sync.savedAt = Date.now(); return true; }
    catch (e) { sync.err = e; toast('השמירה בענן נכשלה – נסו שוב'); return false; }
    finally { sync.pending--; renderStatus(); }
  }
  const saveSettings = () => persist(db => db.doc('pregnancy/settings').set(clean(S.settings)));
  const saveEntry = e => persist(db => db.collection('entries').doc(e.id).set(clean(e)));
  const removeEntry = id => persist(db => db.collection('entries').doc(id).delete());

  async function initCloud() {
    let db = null;
    try { db = IS_CLAUDE ? await window.claude.use('db') : null; } catch (e) { db = null; }
    if (!db && !IS_CLAUDE && hasCfg && getCode() && window.makeRestDb) {
      db = window.makeRestDb(CFG, getCode(), {
        status: ({ pending }) => { sync.queue = pending; renderStatus(); },
        error: e => { sync.offline = !!e; renderStatus(); }
      });
      sync.rest = true;
    }
    if (!db) { sync.mode = 'local'; renderStatus(); render(); return; }
    DB = db; sync.mode = 'connecting'; renderStatus();
    const got = { s: false, e: false };
    let settingsDoc = null, entriesDocs = [];
    const timer = setTimeout(() => { if (!got.s || !got.e) { sync.slow = true; renderStatus(); } }, 10000);
    const apply = () => {
      if (!got.s || !got.e) return;
      clearTimeout(timer); sync.slow = false;
      const mk = MIGKEY + '.' + (sync.rest ? getCode() : 'claude'); let migrated = false; try { migrated = !!localStorage.getItem(mk); } catch (e) { /* ignore */ }
      if (!settingsDoc && !entriesDocs.length && !migrated && (S.settings || S.entries.length)) {
        try { localStorage.setItem(mk, '1'); } catch (e) { /* ignore */ }
        migrateLocal();
      } else {
        // מיזוג: פריטים שקיימים רק במכשיר (ולא בענן) נשמרים ונדחפים
        const ids = new Set(entriesDocs.map(e => e.id));
        const localOnly = (!migrated && sync.rest) ? S.entries.filter(e => !ids.has(e.id)) : [];
        S = { settings: settingsDoc || (!migrated && sync.rest ? S.settings : null), entries: entriesDocs.concat(localOnly) };
        try { localStorage.setItem(mk, '1'); } catch (e) { /* ignore */ }
        if (localOnly.length || (!settingsDoc && S.settings)) setTimeout(() => migrateLocal(), 0);
      }
      sync.mode = 'cloud'; saveCache(); renderStatus();
      const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('#dlg').open;
      if (!typing) render();
    };
    const errH = e => { sync.err = e; sync.mode = 'error'; renderStatus(); };
    db.doc('pregnancy/settings').onSnapshot(snap => { if (!snap.metadata.fromCache) got.s = true; settingsDoc = snap.exists ? clean(snap.data()) : null; apply(); }, errH);
    db.collection('entries').onSnapshot(snap => { if (!snap.metadata.fromCache) got.e = true; entriesDocs = snap.docs.map(d => clean(d.data())); apply(); }, errH);
  }
  async function migrateLocal() {
    if (S.settings) await saveSettings();
    for (const e of S.entries) await saveEntry(e);
    toast('הנתונים מהמכשיר הועברו לשמירה בענן');
  }

  function renderStatus() {
    let cls = 'ok', txt = 'נשמר ומסונכרן', icon = 'cloud';
    if (sync.err) { cls = 'bad'; txt = 'השמירה נכשלה'; icon = 'alert'; }
    else if (sync.offline && sync.rest) { cls = 'warn'; txt = 'אין חיבור. נשמר במכשיר ויסונכרן בהמשך'; icon = 'phone'; }
    else if (sync.pending > 0 || sync.queue > 0) { cls = 'busy'; txt = 'שומר…'; icon = 'cloud'; }
    else if (sync.mode === 'local') { cls = 'warn'; txt = 'נשמר במכשיר בלבד'; icon = 'phone'; }
    else if (sync.mode === 'init' || sync.mode === 'connecting') { cls = 'busy'; txt = sync.slow ? 'לא מצליח להתחבר – מוצגים נתונים מהמכשיר' : 'מתחבר לשמירה…'; icon = 'cloud'; if (sync.slow) cls = 'warn'; }
    ['sync', 'sync2'].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      el.className = 'sync ' + cls;
      el.innerHTML = ic(icon, 15) + '<span>' + txt + '</span>';
    });
  }
  function storageDialog() {
    const d = $('#dlg');
    const st = sync.mode === 'cloud' && sync.rest ? 'הנתונים נשמרים במכשיר ובענן (Firebase), ומסונכרנים בין כל המכשירים שחוברו באותו קוד שיתוף. סגירה או רענון לא מוחקים אותם, וגם בלי חיבור לאינטרנט הכול נשמר ויסונכרן כשהחיבור חוזר.'
      : sync.mode === 'cloud' ? 'הנתונים נשמרים בענן, בחשבון שבו פורסמה האפליקציה, ומסונכרנים בין כל המכשירים שפתחו אותה. סגירה, רענון או החלפת טלפון לא מוחקים אותם.'
      : sync.mode === 'local' ? 'כרגע הנתונים נשמרים רק בדפדפן של המכשיר הזה. כדי לשמור בענן יש לפתוח את האפליקציה דרך הקישור כשמחוברים לחשבון.'
        : 'מתחברים לשמירה בענן…';
    d.innerHTML = `<div class="form"><h2>איפה הנתונים נשמרים</h2><p style="margin:0">${st}</p>
      ${IS_CLAUDE ? '<p class="muted small" style="margin:0">כדי שגם רחלי תראה ותעדכן באותו מקום: לשתף את הדף דרך תפריט השיתוף (Share) בהרשאת Contributor לפחות. מי שרק צופה לא יוכל לשמור.</p>' : '<p class="muted small" style="margin:0">כדי שגם רחלי תראה ותעדכן באותו מקום: להעביר לה את קוד השיתוף מההגדרות.</p>'}
      ${sync.savedAt ? `<p class="muted small" style="margin:0">שמירה אחרונה: ${new Date(sync.savedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</p>` : ''}
      <div class="sticky-actions"><button class="btn ghost" id="cl" type="button">סגירה</button></div></div>`;
    $('#cl', d).onclick = () => d.close();
    d.showModal();
  }

  // ---------- dating engine ----------
  const METHODS = {
    lmp: 'תאריך וסת אחרונה',
    conception: 'תאריך ביוץ / הפרייה',
    ivf3: 'החזרת עובר – יום 3 (הפריה חוץ-גופית)',
    ivf5: 'החזרת עובר – יום 5 (הפריה חוץ-גופית)',
    edd: 'תאריך לידה משוער (שנקבע על ידי רופא/ה)'
  };
  const METHOD_DATE_LABEL = { lmp: 'תאריך הווסת האחרונה', conception: 'תאריך הביוץ / ההפרייה', ivf3: 'תאריך החזרת העובר', ivf5: 'תאריך החזרת העובר', edd: 'תאריך הלידה המשוער' };
  function baseLMP(s) {
    const d = toDN(s.date);
    switch (s.method) {
      case 'lmp': return d + ((+s.cycle || 28) - 28);
      case 'conception': return d - 14;
      case 'ivf3': return d - 17;
      case 'ivf5': return d - 19;
      case 'edd': return d - 280;
    }
    return d;
  }
  function redateEntry(excludeId) {
    const a = S.entries.filter(e => e.redate && e.redateGA != null && e.id !== excludeId).sort((x, y) => x.date < y.date ? -1 : 1);
    return a.length ? a[a.length - 1] : null;
  }
  function lmpDN(excludeId) {
    if (!S.settings || !S.settings.date) return null;
    const re = redateEntry(excludeId);
    return re ? toDN(re.date) - re.redateGA : baseLMP(S.settings);
  }
  const nick = () => (S.settings && S.settings.nick) || 'העובר';
  const inDays = n => n === 1 ? 'ביום אחד' : n === 2 ? 'ביומיים' : `ב-${n} ימים`;
  const gapDays = n => n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : `${n} ימים`;
  const redateThreshold = d => d < 63 ? 5 : d < 98 ? 7 : d < 112 ? 7 : d < 154 ? 10 : d < 196 ? 14 : 21;

  // ---------- formatting ----------
  const fmtLen = l => l < 1 ? `${Math.round(l * 10)} מ״מ` : `${l.toFixed(1).replace(/\.0$/, '')} ס״מ`;
  const fmtWt = g => g < 1 ? 'פחות מגרם' : g >= 1000 ? `${(g / 1000).toFixed(2).replace(/0$/, '')} ק״ג` : `${Math.round(g)} גרם`;

  // ---------- router ----------
  function setTab(t) { ui.tab = t; render(); window.scrollTo({ top: 0 }); }
  function render() {
    clearInterval(kickTimer);
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
    const v = $('#view'), sub = $('#subtitle');
    if ((!S.settings || !S.settings.date) && (sync.mode === 'init' || sync.mode === 'connecting' || sync.mode === 'error')) {
      sub.textContent = 'טוען את הנתונים השמורים';
      v.innerHTML = `<section class="card empty"><h2 style="justify-content:center">${ic('cloud', 22)} טוענים את הנתונים השמורים</h2><p class="muted" style="margin:6px 0 0">${sync.mode === 'error' ? 'אירעה שגיאה בחיבור לשמירה. נסו לרענן את הדף.' : sync.slow ? 'החיבור איטי. ממשיכים לנסות… אל תזינו נתונים חדשים עד שהטעינה תסתיים.' : 'רק רגע…'}</p></section>`;
      return;
    }
    if (!S.settings || !S.settings.date) {
      sub.textContent = 'בואו נתחיל לעקוב';
      v.innerHTML = setupCard(true) + (IS_CLAUDE ? '' : syncCard());
      bindSetup();
      return;
    }
    const lmp = lmpDN(), ga = todayDN() - lmp;
    sub.textContent = ga >= 0 ? `שבוע ${fmtGA(ga)} · תאריך לידה משוער ${fmtLong(lmp + 280)}` : 'ההריון עוד לא התחיל לפי התאריך שהוזן';
    ({ home: renderHome, timeline: renderTimeline, weeks: renderWeeks, settings: renderSettings })[ui.tab](v);
  }

  function measuredSize() {
    const list = S.entries.filter(e => e.kind === 'us' && e.us && (e.us.length || e.us.crl || e.us.efw || (e.us.bpd && e.us.hc && e.us.ac && e.us.fl))).sort((a, b) => a.date < b.date ? 1 : -1);
    if (!list.length) return null;
    const e = list[0], u = e.us;
    const len = u.length != null ? u.length : u.crl ? u.crl / 10 : null;
    const wt = u.efw || (u.bpd && u.hc && u.ac && u.fl ? Math.round(hadlockEFW(u.bpd / 10, u.hc / 10, u.ac / 10, u.fl / 10)) : null);
    if (len == null && wt == null) return null;
    return { date: e.date, len, wt, ga: toDN(e.date) - lmpDN(), crl: u.length == null && !!u.crl };
  }

  // ---------- HOME ----------
  function renderHome(v) {
    const lmp = lmpDN(), today = todayDN(), ga = today - lmp;
    const viewing = ui.viewWeek != null;
    const dd = viewing ? ui.viewWeek * 7 : clamp(ga, MIN_WEEK * 7, 40 * 7 + 6);
    const wk = clamp(Math.floor(dd / 7), MIN_WEEK, MAX_WEEK);
    const W = WEEKS[wk];
    const length = viewing ? W.l : expectedAt(clamp(dd, 28, 280), 'l');
    const weight = viewing ? W.w : expectedAt(clamp(dd, 28, 280), 'w');
    const bpm = fetalHR(wk);
    const st = fetusStage(wk);
    const tri = dd < 14 * 7 ? 'שליש ראשון' : dd < 28 * 7 ? 'שליש שני' : 'שליש שלישי';
    const pct = clamp(ga / 280, 0, 1) * 100;
    const left = 280 - ga;
    const gaTxt = viewing ? `${wk}` : fmtGA(ga >= 0 ? ga : 0);
    let notice = '';
    if (viewing) notice = `<div class="banner">מציגים שבוע ${wk}, לא השבוע הנוכחי <button class="btn sm ghost" id="backToday">חזרה להיום</button></div>`;
    else if (ga < 0) notice = `<div class="banner">לפי התאריך שהוזן ההריון עוד לא התחיל. כדאי לבדוק בהגדרות.</div>`;
    else if (ga < 28) notice = `<div class="banner">עדיין מוקדם מאוד, מציגים את שלב שבוע 4.</div>`;

    const re = redateEntry();
    const dateLine = `<div class="datebar"><span>${ic('calendar', 16)} ${re ? 'תאריך התחלה לפי אולטרסאונד' : S.settings.method === 'lmp' ? 'וסת אחרונה' : 'תאריך התחלה (שבוע 0)'}: <b>${fmtShort(re || S.settings.method !== 'lmp' ? lmp : toDN(S.settings.date))}</b>${re || S.settings.method !== 'lmp' ? ' (שבוע 0)' : ''}</span><button class="link" id="chgDate" type="button">שינוי</button></div>`;
    const countdown = viewing ? '' : `<div class="countdown"><span>יום <b>${ga + 1}</b> להריון</span><span>${left > 0 ? `נותרו <b>${left}</b> ימים (${Math.floor(left / 7)} שבועות ו-${left % 7} ימים)` : `חלפו <b>${-left}</b> ימים מהתאריך המשוער`}</span></div>`;
    const feats = featuresFor(wk);
    const ms = measuredSize();

    v.innerHTML = `
      <section class="card hero">
        <div class="scrub">
          <button class="icon-btn" id="prevW" aria-label="שבוע קודם" ${wk <= MIN_WEEK ? 'disabled' : ''}>${ic('chevR', 20)}</button>
          <div class="mid">
            <div class="wk"><small>שבוע</small> ${gaTxt}</div>
            <span class="chip ${dd < 98 ? 'amber' : dd < 196 ? 'sage' : 'violet'}">${tri}</span>
          </div>
          <button class="icon-btn" id="nextW" aria-label="שבוע הבא" ${wk >= MAX_WEEK ? 'disabled' : ''}>${ic('chevL', 20)}</button>
        </div>
        ${notice}
        <div class="progress" aria-hidden="true"><i style="width:${viewing ? (wk * 7 / 280) * 100 : pct}%"></i><span class="tri" style="inset-inline-start:${(98 / 280) * 100}%"></span><span class="tri" style="inset-inline-start:${(196 / 280) * 100}%"></span></div>
        ${countdown}
        ${dateLine}
        <div class="hero-grid">
          <div>
            <div class="fetus-wrap" id="fetus" title="גע/י כדי לגרום לבעיטה">${fetusSVG(wk, { pins: ui.pins })}</div>
            <div class="fetus-cap">${st.label}${bpm ? ` · <button class="hb" id="hbBtn" type="button" style="--beat:${(60 / bpm).toFixed(2)}s"><i>${ic('heart', 15)}</i> ~${bpm} פעימות בדקה ${ic('info', 14)}</button>` : ''}</div>
          </div>
          <div class="fruit-box">
            <div class="fruit-stage">${fruitSVG(W.f, 'pop')}</div>
            <div class="fruit-title">${esc(nick())} בגודל של <b>${W.n}</b></div>
            <div class="stats">
              <div class="stat"><b>${fmtLen(length)}</b><span>${viewing ? '' : 'ממוצע · '}${wk < 20 ? 'אורך (קרקפת-עכוז)' : 'אורך (ראש-עקב)'}</span></div>
              <div class="stat"><b>${fmtWt(weight)}</b><span>${viewing ? '' : 'ממוצע · '}משקל</span></div>
            </div>
            ${ms && !viewing ? `<div class="stats measured">
              ${ms.len != null ? `<div class="stat m"><b>${fmtLen(ms.len)}</b><span>נמדד באולטרסאונד ${fmtShort(toDN(ms.date))}</span></div>` : ''}
              ${ms.wt != null ? `<div class="stat m"><b>${fmtWt(ms.wt)}</b><span>משקל מוערך באולטרסאונד</span></div>` : ''}
            </div>` : ''}
          </div>
        </div>
      </section>

      <section class="card dev">
        <div class="row between"><h2>${ic('leaf', 20)} מה מתפתח בשבוע ${wk}</h2>
          <label class="switch"><input type="checkbox" id="pinsT" ${ui.pins ? 'checked' : ''}><span>סימונים על האיור</span></label></div>
        <h3 class="muted">${W.h}</h3>
        <div class="legend"><span><i class="dotc new"></i>כתום: מתחדש השבוע</span><span><i class="dotc"></i>אדום: כבר קיים</span></div>
        ${devHtml(feats, wk)}
        <hr class="sep">
        <ul class="facts">${W.p.map(p => `<li>${p}</li>`).join('')}</ul>
        <p class="small muted" style="margin:8px 0 0">האיור הוא המחשה סכמטית ולא תצלום רפואי. המספרים על האיור מתאימים לרשימה.</p>
      </section>

      ${latestUSCard()}
      ${upcomingCard()}
      <p class="disclaimer">המידע כללי ואינו תחליף לייעוץ רפואי. גדלים ומשקלים הם ממוצעים; לכל הריון קצב משלו.</p>`;

    $('#prevW').onclick = () => { ui.viewWeek = wk - 1; render(); };
    $('#nextW').onclick = () => { ui.viewWeek = wk + 1; render(); };
    const bt = $('#backToday'); if (bt) bt.onclick = () => { ui.viewWeek = null; render(); };
    $('#chgDate').onclick = () => setTab('settings');
    $('#pinsT').onchange = e => { ui.pins = e.target.checked; render(); };
    const hb = $('#hbBtn'); if (hb) hb.onclick = () => heartDialog(wk);
    bindEntryButtons(v);
    const svg = $('#fetus svg');
    $('#fetus').onclick = () => fetusKick(svg);
    if (wk >= 12) kickTimer = setInterval(() => fetusKick($('#fetus svg')), 4500 + Math.random() * 3000);
  }

  function devHtml(feats, wk) {
    const row = f => `<li><span class="num ${f.isNew ? 'new' : ''}">${f.n}</span><div><b>${f.name}</b>${f.isNew ? '<span class="chip amber tiny">חדש השבוע</span>' : `<span class="since">מאז שבוע ${f.since}</span>`}<div class="small ${f.isNew ? '' : 'muted'}">${f.isNew ? '<b>חדש:</b> ' : ''}${f.text}</div></div></li>`;
    const nw = feats.filter(f => f.isNew), old = feats.filter(f => !f.isNew);
    return (nw.length ? `<div class="dev-h">מתחדש השבוע</div><ul class="devlist">${nw.map(row).join('')}</ul>` : `<div class="dev-h">מתחדש השבוע</div><p class="small muted" style="margin:4px 0 0">אין אבן דרך חדשה באיברים המסומנים. ממשיכים לגדול ולהתחזק.</p>`)
      + (old.length ? `<div class="dev-h">כבר קיים (מתפתח לאורך ההריון)</div><ul class="devlist quiet">${old.map(row).join('')}</ul>` : '');
  }

  function heartDialog(wk) {
    const d = $('#dlg');
    const W = 320, H = 190, L = 34, R = 10, T = 12, B = 26;
    const x = w => L + (w - 5) / 35 * (W - L - R), y = b => T + (190 - b) / 110 * (H - T - B);
    const ws = []; for (let w = 5; w <= 40; w++) ws.push(w);
    const top = ws.map(w => `${x(w).toFixed(1)},${y(fhrAt(w).max).toFixed(1)}`);
    const bot = ws.slice().reverse().map(w => `${x(w).toFixed(1)},${y(fhrAt(w).min).toFixed(1)}`);
    const avg = ws.map((w, i) => `${i ? 'L' : 'M'}${x(w).toFixed(1)},${y(fhrAt(w).avg).toFixed(1)}`).join('');
    const cur = fhrAt(wk);
    const grid = [80, 100, 120, 140, 160, 180].map(b => `<line x1="${L}" x2="${W - R}" y1="${y(b)}" y2="${y(b)}" class="g"/><text x="${L - 6}" y="${y(b) + 3.5}" text-anchor="end" class="t">${b}</text>`).join('');
    const xt = [5, 10, 15, 20, 25, 30, 35, 40].map(w => `<text x="${x(w)}" y="${H - 8}" text-anchor="middle" class="t">${w}</text>`).join('');
    d.innerHTML = `<div class="form"><h2>הדופק העוברי</h2>
      <p style="margin:0">הלב הפועם באיור פועם בקצב הממוצע האופייני לשבוע ${wk} (כ-${cur.avg} פעימות בדקה). בבדיקת אולטרסאונד נמדד הדופק האמיתי, ואפשר לתעד אותו בשדה "דופק".</p>
      <svg viewBox="0 0 ${W} ${H}" class="hrchart" role="img" aria-label="גרף דופק עוברי לפי שבוע">
        ${grid}${xt}
        <polygon points="${top.concat(bot).join(' ')}" class="band"/>
        <path d="${avg}" class="avg"/>
        <line x1="${x(wk)}" x2="${x(wk)}" y1="${T}" y2="${H - B}" class="cur"/>
        <circle cx="${x(wk)}" cy="${y(cur.avg)}" r="4.5" class="dot"/>
        <text x="${W / 2}" y="${H - 0}" text-anchor="middle" class="t" style="opacity:.0">.</text>
      </svg>
      <div class="small muted" style="text-align:center;margin-top:-6px">שבוע הריון (ציר אופקי) · פעימות בדקה (ציר אנכי)</div>
      <ul class="facts" style="margin:0">
        <li>בשבוע 5–6 הדופק איטי יחסית: כ-90–120.</li>
        <li>הוא עולה במהירות ומגיע לשיא של כ-170 בשבועות 9–10.</li>
        <li>אחר כך הוא יורד בהדרגה, ובהמשך ההריון נע בדרך כלל בין 110 ל-160.</li>
        <li>דופק עוברי מהיר בערך פי שניים מדופק של מבוגר. טווחים מדויקים והערכה רפואית אצל הרופא/ה.</li>
      </ul>
      <div class="sticky-actions"><button class="btn ghost" id="cl" type="button">סגירה</button></div></div>`;
    $('#cl', d).onclick = () => d.close();
    d.showModal();
  }

  function latestUSCard() {
    const list = S.entries.filter(e => e.kind === 'us').sort((a, b) => a.date < b.date ? 1 : -1);
    if (!list.length) return `<section class="card"><h2>${ic('scan', 20)} אולטרסאונד אחרון</h2><div class="empty">עדיין לא תועד אולטרסאונד.<br><button class="btn" style="margin-top:10px" data-new="us-early">${ic('plus', 18)} הוספת אולטרסאונד</button></div></section>`;
    return `<section class="card"><div class="row between"><h2>${ic('scan', 20)} אולטרסאונד אחרון</h2><button class="btn sm ghost" data-new="us-other">${ic('plus', 16)} הוספה</button></div>${entryBody(list[0], true)}</section>`;
  }
  function upcomingCard() {
    const ga = todayDN() - lmpDN();
    const done = new Set(S.entries.map(e => e.typeId));
    const items = TESTS.filter(t => !done.has(t.id) && !t.optional && ga <= t.to * 7 + 6).sort((a, b) => a.from - b.from).slice(0, 3);
    if (!items.length) return '';
    return `<section class="card"><h2>${ic('calendar', 20)} הבא בתור</h2><div style="display:grid;gap:12px">${items.map(t => {
      const s = windowStatus(t, ga);
      return `<div class="row between" style="gap:10px"><div class="row" style="gap:10px;flex-wrap:nowrap"><span class="kind k-${t.kind}">${kindIc(t.kind, 18)}</span><div><b>${t.title}</b><div class="small muted">${t.wlabel || `שבועות ${t.from}–${t.to}`} · ${s.text}</div></div></div><button class="btn sm ghost" data-new="${t.id}">תיעוד</button></div>`;
    }).join('')}</div></section>`;
  }
  function windowStatus(t, ga) {
    if (ga >= t.from * 7 && ga <= t.to * 7 + 6) return { cls: 'amber', text: 'עכשיו בחלון הזמן', key: 'now' };
    if (ga < t.from * 7) { const d = t.from * 7 - ga; return { cls: 'gray', text: d < 14 ? `בעוד ${d} ימים` : `בעוד ${Math.round(d / 7)} שבועות`, key: 'future' }; }
    return { cls: 'gray', text: 'החלון חלף ולא תועד', key: 'late' };
  }

  // ---------- interpretation engine ----------
  const LVL_ICON = { ok: 'check', note: 'info', warn: 'alert', info: 'info' };
  function gaSource(u) {
    if (u.gaW != null) return { days: u.gaW * 7 + (u.gaD || 0), by: 'דו״ח הבדיקה' };
    if (u.crl && u.crl >= 10 && u.crl <= 84) return { days: Math.round(gaFromCRL(u.crl)), by: 'מדידת CRL' };
    return null;
  }
  function interpNT(nt, crl) {
    const o = [];
    const ctx = ' התוצאה הסופית של הסקר מחושבת יחד עם בדיקת הדם, גיל האם ופרמטרים נוספים.';
    if (nt < 2.0) o.push({ lv: 'ok', t: `שקיפות עורפית ${nt} מ״מ: בטווח התקין, סביב הממוצע (בערך 1.5–2 מ״מ בשבועות אלה).` });
    else if (nt < 2.5) o.push({ lv: 'ok', t: `שקיפות עורפית ${nt} מ״מ: בטווח התקין, מעט מעל הממוצע.` });
    else if (nt < 3.0) o.push({ lv: 'note', t: `שקיפות עורפית ${nt} מ״מ: בקצה העליון של הטווח, מעל הממוצע. מכבי מגדירה חריגה מ-3 מ״מ ומעלה, ובין 2.5 ל-3 מ״מ מומלץ להתייעץ.${ctx}` });
    else if (nt < 3.5) o.push({ lv: 'warn', t: `שקיפות עורפית ${nt} מ״מ: 3 מ״מ ומעלה נחשבת לפי מכבי שקיפות בלתי תקינה ומצריכה המשך בירור: ייעוץ גנטי, שקילת NIPT או בדיקה פולשנית, וסקירת מערכות מפורטת.` });
    else if (nt < 5) o.push({ lv: 'warn', t: `שקיפות עורפית ${nt} מ״מ: מעל 3.5 מ״מ קשורה גם למומי לב, ולכן מומלץ בנוסף אקו לב עובר. נדרש ייעוץ גנטי והמשך בירור.` });
    else o.push({ lv: 'warn', t: `שקיפות עורפית ${nt} מ״מ: מעל 5 מ״מ קשורה גם למומים שאינם גנטיים. נדרש בירור מורחב. לפי מכבי, כ-60% מהעוברים בקבוצה הזו תקינים לחלוטין.` });
    o.push({ lv: 'info', t: 'שקיפות גבוהה אינה אבחנה: זו בדיקת סקר שמעריכה סיכון.' });
    if (crl && (crl < 45 || crl > 84)) o.push({ lv: 'note', t: `ה-CRL (${crl} מ״מ) מחוץ לטווח 45–84 מ״מ שבו המדידה אמינה במיוחד.` });
    return o;
  }
  function interp(e) {
    const o = [];
    const lmp = e._live ? lmpDN(e.id) : lmpDN();
    const scanGA = toDN(e.date) - lmp; // ימים
    const u = e.us || {}, v = e.vals || {};
    if (e.kind === 'us') {
      const src = gaSource(u);
      if (u.crl && u.crl >= 10 && u.crl <= 84) {
        const gaC = gaFromCRL(u.crl), diff = Math.round(gaC - scanGA), thr = redateThreshold(scanGA);
        const big = Math.abs(diff) > thr && !e.redate;
        o.push({ lv: big ? 'note' : 'ok', t: `לפי CRL של ${u.crl} מ״מ העובר בשבוע ${fmtGA(gaC)}. לפי התיארוך הנוכחי: ${fmtGA(scanGA)} (${diff === 0 ? 'התאמה מלאה' : diff > 0 ? `גדול ${inDays(diff)}` : `קטן ${inDays(-diff)}`}).`, redateGA: big ? Math.round(gaC) : null });
      } else if (u.crl) o.push({ lv: 'info', t: 'CRL קטן מ-10 מ״מ: אומדן הגיל מהמדידה פחות מדויק.' });
      if (u.gaW != null) {
        const rep = u.gaW * 7 + (u.gaD || 0), diff = rep - Math.round(scanGA), thr = redateThreshold(scanGA);
        const big = Math.abs(diff) > thr && !e.redate;
        o.push({ lv: big ? 'note' : 'ok', t: `גיל ההריון בדו״ח: ${fmtGA(rep)}. לפי התיארוך הנוכחי: ${fmtGA(scanGA)}${diff ? ` (פער של ${gapDays(Math.abs(diff))})` : ' (התאמה מלאה)'}.`, redateGA: big && !o.some(x => x.redateGA) ? rep : null });
      }
      if (e.typeId === 'nt' || u.nt) {
        if (u.nt != null) interpNT(u.nt, u.crl).forEach(x => o.push(x));
        if (e.typeId === 'nt' && scanGA && (scanGA < 11 * 7 || scanGA >= 14 * 7)) o.push({ lv: 'note', t: `הבדיקה בוצעה בשבוע ${fmtGA(scanGA)}, מחוץ לחלון 11 עד 13+6 שבו השקיפות העורפית נמדדת.` });
      }
      if (u.cervix != null) o.push(u.cervix < 25 ? { lv: 'warn', t: `אורך צוואר הרחם ${u.cervix} מ״מ: קצר מ-25 מ״מ (לפי ספרות בינלאומית). מומלץ לדון בכך עם הרופא/ה.` } : { lv: 'ok', t: `אורך צוואר הרחם ${u.cervix} מ״מ: מעל 25 מ״מ.` });
      if (u.fhr) {
        const r = fhrAt(clamp(Math.floor(scanGA / 7), 5, 40));
        o.push(u.fhr >= r.min && u.fhr <= r.max ? { lv: 'ok', t: `דופק ${u.fhr} פעימות בדקה: בטווח האופייני לשבוע זה (${r.min}–${r.max}).` } : { lv: 'note', t: `דופק ${u.fhr} פעימות בדקה: מחוץ לטווח האופייני לשבוע זה (${r.min}–${r.max}). הפירוש הרפואי אצל הרופא/ה.` });
      }
      // ביומטריה
      if (scanGA >= 12 * 7 && (u.bpd || u.hc || u.ac || u.fl)) {
        const est = [];
        if (u.bpd) { const c = u.bpd / 10; est.push(['BPD', (9.54 + 1.482 * c + 0.1676 * c * c) * 7]); }
        if (u.hc) { const c = u.hc / 10; est.push(['HC', (8.96 + 0.540 * c + 0.0003 * c * c * c) * 7]); }
        if (u.ac) { const c = u.ac / 10; est.push(['AC', (8.14 + 0.753 * c + 0.0036 * c * c) * 7]); }
        if (u.fl) { const c = u.fl / 10; est.push(['FL', (10.35 + 2.460 * c + 0.170 * c * c) * 7]); }
        const far = est.filter(([, d]) => Math.abs(d - scanGA) > redateThreshold(scanGA) + 7);
        o.push({ lv: far.length ? 'note' : 'ok', t: `מדידות העובר מתאימות לשבועות: ${est.map(([k, d]) => `${k} ${fmtGA(d)}`).join(' · ')} (התיארוך הנוכחי: ${fmtGA(scanGA)}).${far.length ? ` ${far.map(f => f[0]).join(', ')} רחוקה מהתיארוך. כדאי לשאול את הרופא/ה.` : ''}` });
      }
      if (u.length != null && scanGA >= 140) {
        const exp = expectedAt(clamp(scanGA, 28, 280), 'l'), p = Math.round(u.length / exp * 100);
        o.push({ lv: p < 90 || p > 110 ? 'note' : 'ok', t: `אורך ${u.length} ס״מ: כ-${p}% מהממוצע לשבוע ${fmtGA(scanGA)} (${exp.toFixed(1)} ס״מ). הפרשנות המלאה אצל הרופא/ה.` });
      }
      let efw = u.efw;
      if (!efw && u.bpd && u.hc && u.ac && u.fl) efw = Math.round(hadlockEFW(u.bpd / 10, u.hc / 10, u.ac / 10, u.fl / 10));
      if (efw && scanGA >= 140) {
        const exp = expectedAt(clamp(scanGA, 28, 280), 'w'), p = Math.round(efw / exp * 100);
        o.push({ lv: p < 84 || p > 116 ? 'note' : 'ok', t: `משקל מוערך ${efw} גרם${u.efw ? '' : ' (חושב מהמדידות)'}: כ-${p}% מהחציון לשבוע ${fmtGA(scanGA)} (${Math.round(exp)} גרם, טבלת Hadlock). בערך בין 84% ל-116% מתאים לאחוזונים 10–90. הדו״ח של הסונוגרף מדויק יותר, והפרשנות אצל הרופא/ה.` });
      }
    }
    // לא-אולטרסאונד
    if (e.typeId === 'bio-1' || e.typeId === 'afp') {
      if (v.risk) {
        const n = v.risk;
        if (n <= 100 && e.typeId === 'bio-1') o.push({ lv: 'warn', t: `סיכון 1:${n} לתסמונת דאון: מעל 1:100 מכבי מגדירה בסקר המוקדם "נורה אדומה", וגם מעל סף 1:380. מומלץ ייעוץ גנטי ושקילת NIPT או בדיקה פולשנית.` });
        else if (n <= 380) o.push({ lv: 'warn', t: `סיכון 1:${n} לתסמונת דאון: גבוה מהסף 1:380 לפי מכבי (וגם סף הזכאות בסל לדיקור מי שפיר, לפי כל-זכות). מומלץ ייעוץ גנטי ושקילת NIPT או בדיקה פולשנית.` });
        else o.push({ lv: 'ok', t: `סיכון 1:${n} לתסמונת דאון: נמוך מהסף 1:380. זו בדיקת סקר, לא אבחנה. הסף המדויק מופיע בדו״ח המעבדה.` });
      }
      if (e.typeId === 'bio-1') {
        if (v.papp != null) o.push(v.papp <= 0.5 ? { lv: 'note', t: `PAPP-A ${v.papp} MoM: נמוך (בערך מחצית מהתקין או פחות). מכבי מציינת זאת כסימן אפשרי.` } : { lv: 'ok', t: `PAPP-A ${v.papp} MoM: אין ירידה משמעותית.` });
        if (v.hcg != null) o.push(v.hcg >= 2 ? { lv: 'note', t: `β-hCG ${v.hcg} MoM: גבוה (בערך כפול מהתקין או יותר). מכבי מציינת זאת כסימן אפשרי.` } : { lv: 'ok', t: `β-hCG ${v.hcg} MoM: אין עלייה משמעותית.` });
      }
    }
    if (e.typeId === 'nipt' && v.nipt) {
      const m = { low: { lv: 'ok', t: 'סיכון נמוך. זו בדיקת סקר: דיוק של מעל 99% לתסמונת דאון לפי מכבי, אך לא אבחנה סופית.' }, high: { lv: 'warn', t: 'סיכון גבוה. לפי מכבי תוצאה חריגה מחייבת אימות בבדיקה אבחנתית פולשנית (מי שפיר או סיסי שליה) וייעוץ גנטי.' }, redo: { lv: 'note', t: 'תוצאה לא חד-משמעית: בדרך כלל חוזרים על הבדיקה או מתייעצים עם הרופא/ה.' }, wait: { lv: 'info', t: 'ממתינים לתשובה. התשובה מגיעה בדרך כלל בתוך שבוע עד שבועיים.' } }[v.nipt];
      if (m) o.push(m);
    }
    if (e.typeId === 'gtt' && v.gluc != null) {
      const g = v.gluc;
      if (g < 130) o.push({ lv: 'ok', t: `${g} מ״ג/ד״ל: תקין (מתחת ל-130 לפי מכבי).` });
      else if (g < 140) o.push({ lv: 'note', t: `${g} מ״ג/ד״ל: טווח גבולי (130–139 לפי מכבי). הרופא/ה תחליט אם להמשיך להעמסת 100 גרם.` });
      else if (g < 200) o.push({ lv: 'warn', t: `${g} מ״ג/ד״ל: 140 ומעלה. נדרשת העמסת סוכר של 100 גרם. ערך כזה אינו מעיד בהכרח על סכרת הריון.` });
      else o.push({ lv: 'warn', t: `${g} מ״ג/ד״ל: ערך גבוה מאוד. כדאי ליצור קשר עם הרופא/ה בהקדם, והיא תחליט על ההמשך.` });
    }
    if (e.typeId === 'gtt100') {
      const th = [['g0', 'צום', 95], ['g1', 'שעה', 180], ['g2', 'שעתיים', 155], ['g3', '3 שעות', 140]];
      const given = th.filter(([k]) => v[k] != null);
      if (given.length) {
        const bad = given.filter(([k, , t]) => v[k] >= t);
        if (bad.length >= 2) o.push({ lv: 'warn', t: `${bad.length} ערכים חריגים (${bad.map(b => b[1]).join(', ')}). לפי מכבי, שני ערכים חריגים ומעלה מאבחנים סכרת הריון. הרופא/ה תקבע את ההמשך.` });
        else if (bad.length === 1) o.push({ lv: 'note', t: `ערך חריג אחד (${bad[0][1]}). לפי מכבי, חוזרים על הבדיקה כעבור כחודש.` });
        else o.push({ lv: 'ok', t: 'כל הערכים שהוזנו בטווח התקין (צום מתחת ל-95, שעה מתחת ל-180, שעתיים מתחת ל-155, 3 שעות מתחת ל-140).' });
      }
    }
    if (e.typeId === 'blood-1' && v.rh === 'neg') o.push({ lv: 'info', t: 'Rh שלילי: לפי מכבי ניתנת זריקת אנטי-D בשבוע 28 ואחרי הלידה אם התינוק Rh חיובי.' });
    if ((e.typeId === 'blood-1' || e.typeId === 'blood-2') && v.hb != null) {
      o.push(v.hb < 11 ? { lv: 'note', t: `המוגלובין ${v.hb} ג׳/ד״ל: מתחת ל-11, הגבול התחתון המקובל לאנמיה בהריון (מקור בינלאומי). כדאי לדון עם הרופא/ה על תוספי ברזל.` } : { lv: 'ok', t: `המוגלובין ${v.hb} ג׳/ד״ל: מעל 11.` });
    }
    if (e.typeId === 'gbs' && v.gbs === 'pos') o.push({ lv: 'info', t: 'GBS חיובי הוא נפוץ ואינו מסוכן לאם. בלידה מקבלים אנטיביוטיקה כדי להגן על התינוק.' });
    if (e.typeId === 'gbs' && v.gbs === 'neg') o.push({ lv: 'ok', t: 'GBS שלילי.' });
    return o;
  }
  const STATUS = { ok: ['תקין', 'sage'], check: ['לבירור / בדיקה חוזרת', 'amber'], wait: ['ממתין לתוצאה', 'sky'] };

  function insightsHtml(list) {
    return list.map(i => `<div class="insight ${i.lv}">${ic(LVL_ICON[i.lv] || 'info', 18)}<div>${i.t}${i.redateGA ? `<div class="small" style="margin-top:6px">הפער גדול מהמקובל. ייתכן שיש מקום לעדכן את תיארוך ההריון, לפי החלטת הרופא/ה.</div>` : ''}</div></div>`).join('');
  }

  function entryBody(e, compact) {
    const lmp = lmpDN();
    const t = TESTS.find(x => x.id === e.typeId);
    const title = e.title || (t ? t.title : 'בדיקה');
    const st = STATUS[e.status];
    const u = e.us || {}, v = e.vals || {};
    const m = [];
    if (e.kind === 'us') {
      if (u.crl) m.push(['CRL', u.crl + ' מ״מ']);
      if (u.length != null) m.push(['אורך העובר', u.length + ' ס״מ']);
      if (u.nt != null) m.push(['שקיפות עורפית', u.nt + ' מ״מ']);
      if (u.fhr) m.push(['דופק', u.fhr + ' לדקה']);
      if (u.bpd) m.push(['BPD', u.bpd + ' מ״מ']);
      if (u.hc) m.push(['HC', u.hc + ' מ״מ']);
      if (u.ac) m.push(['AC', u.ac + ' מ״מ']);
      if (u.fl) m.push(['FL', u.fl + ' מ״מ']);
      if (u.cervix != null) m.push(['צוואר הרחם', u.cervix + ' מ״מ']);
      if (u.efw) m.push(['משקל מוערך', u.efw + ' ג׳']);
    }
    (FIELDS[e.typeId] || []).forEach(f => {
      const val = v[f.k]; if (val == null || val === '') return;
      m.push([f.label.replace(/ \(.*?\)/, ''), f.type === 'select' ? ((f.opts.find(o => o[0] === val) || [])[1] || val) : (e.typeId === 'bio-1' || e.typeId === 'afp') && f.k === 'risk' ? `1:${val}` : val]);
    });
    const ins = interp(e);
    const redateBtn = ins.find(i => i.redateGA);
    return `
      <div class="row between" style="align-items:flex-start"><div><b style="font-size:16px">${esc(title)}</b>
        <div class="small muted">${fmtShort(toDN(e.date))} · שבוע ${fmtGA(toDN(e.date) - lmp)}</div></div>
        <div class="row" style="gap:6px;justify-content:flex-end">${e.redate ? '<span class="chip violet">משמש לתיארוך</span>' : ''}${st ? `<span class="chip ${st[1]}">${st[0]}</span>` : ''}</div></div>
      ${m.length ? `<div class="metrics">${m.map(([k, val]) => `<div class="metric"><b>${val}</b><span>${k}</span></div>`).join('')}</div>` : ''}
      ${e.notes ? `<p style="margin:8px 0 0;white-space:pre-wrap">${esc(e.notes)}</p>` : ''}
      ${insightsHtml(ins)}
      ${redateBtn ? `<button class="btn sm" data-redate="${e.id}:${redateBtn.redateGA}" style="margin-top:8px">עדכון תאריך ההריון לפי בדיקה זו</button>` : ''}
      ${e.img ? `<img class="photo" src="${e.img}" alt="תמונה מהבדיקה" data-zoom>` : ''}
      ${compact ? `<div class="act"><button class="btn sm ghost" data-edit="${e.id}">${ic('edit', 16)} עריכה</button></div>` : ''}`;
  }

  // ---------- TIMELINE ----------
  function renderTimeline(v) {
    const lmp = lmpDN(), ga = todayDN() - lmp;
    const items = [];
    const byType = {};
    S.entries.forEach(e => (byType[e.typeId] = byType[e.typeId] || []).push(e));
    TESTS.forEach(t => {
      const es = byType[t.id];
      if (es && es.length) es.forEach(e => items.push({ kind: t.kind, done: true, e, t, sort: toDN(e.date) - lmp }));
      else items.push({ kind: t.kind, done: false, t, sort: t.from * 7 });
    });
    ['us-other', 'custom'].forEach(id => (byType[id] || []).forEach(e => items.push({ kind: e.kind, done: true, e, t: null, sort: toDN(e.date) - lmp })));
    let list = items.filter(i => ui.filter === 'all' || i.kind === ui.filter);
    if (!ui.showOptional) list = list.filter(i => i.done || !i.t || !i.t.optional);
    list.push({ marker: true, sort: ga + 0.5 });
    list.sort((a, b) => a.sort - b.sort || (a.done ? -1 : 1));

    const F = [['all', 'הכל', null], ['us', 'אולטרסאונד', 'scan'], ['blood', 'בדיקות דם', 'drop'], ['genetic', 'גנטיות', 'dna'], ['vax', 'חיסונים', 'syringe'], ['visit', 'מעקב', 'pulse']];
    v.innerHTML = `
      <section class="card">
        <div class="row between"><h2 style="margin:0">ציר זמן בדיקות</h2><button class="btn" data-new="">${ic('plus', 18)} תיעוד חדש</button></div>
        <p class="small muted" style="margin:6px 0 10px">הבדיקות מסודרות לפי שבוע הריון. חלונות הזמן מבוססים על מכבי, כל-זכות ולאומית, ויש לפעול לפי הנחיות הרופא/ה.</p>
        <div class="filters">${F.map(([k, l, i]) => `<button data-f="${k}" class="${ui.filter === k ? 'on' : ''}">${i ? ic(i, 15) : ''}${l}</button>`).join('')}</div>
        <label class="switch" style="margin-top:12px"><input type="checkbox" id="optT" ${ui.showOptional ? 'checked' : ''}><span>הצגת בדיקות אופציונליות / לפי המלצה</span></label>
      </section>
      <div class="tl">${list.map(i => {
        if (i.marker) return `<div class="ti marker"><span class="dot">${ic('target', 16)}</span>אנחנו כאן: שבוע ${ga >= 0 ? fmtGA(ga) : '—'}</div>`;
        if (i.done) return `<div class="ti done k-${i.kind}"><span class="dot">${ic('check', 15)}</span>${entryBody(i.e, true)}</div>`;
        const s = windowStatus(i.t, ga);
        return `<div class="ti ${s.key} k-${i.t.kind}"><span class="dot">${kindIc(i.t.kind, 15)}</span>
          <div class="row between" style="align-items:flex-start"><h3>${i.t.title}</h3><span class="chip ${s.cls}">${s.text}</span></div>
          <p>${i.t.desc}</p>
          <div class="meta"><span class="chip gray">${i.t.wlabel || `שבועות ${i.t.from}–${i.t.to}`}</span>${i.t.optional ? '<span class="chip gray">אופציונלי / לפי המלצה</span>' : ''}</div>
          <div class="act"><button class="btn sm ghost" data-new="${i.t.id}">תיעוד תוצאה</button></div></div>`;
      }).join('')}</div>`;
    $$('[data-f]', v).forEach(b => b.onclick = () => { ui.filter = b.dataset.f; render(); });
    $('#optT').onchange = e => { ui.showOptional = e.target.checked; render(); };
    bindEntryButtons(v);
    const mk = $('.ti.marker', v); if (mk) setTimeout(() => mk.scrollIntoView({ block: 'center', behavior: 'smooth' }), 100);
  }

  // ---------- WEEKS ----------
  function renderWeeks(v) {
    const ga = todayDN() - lmpDN();
    const cur = clamp(Math.floor(ga / 7), 4, 40);
    let html = '';
    const heads = { 4: 'שליש ראשון (שבועות 4–13)', 14: 'שליש שני (שבועות 14–27)', 28: 'שליש שלישי (שבועות 28–40)' };
    for (let w = MIN_WEEK; w <= MAX_WEEK; w++) {
      if (heads[w]) html += `<div class="tri-h">${heads[w]}</div>`;
      html += `<button class="wtile ${w === cur && ga >= 28 ? 'now' : ''} ${w < cur ? 'past' : ''}" data-w="${w}">${fruitSVG(WEEKS[w].f)}<b>שבוע ${w}</b><span>${WEEKS[w].n}</span></button>`;
    }
    v.innerHTML = `<section class="card"><h2>כל השבועות</h2><p class="small muted" style="margin-top:-4px">לחצו על שבוע כדי לראות את ההתפתחות, האיור והפרי שלו.</p><div class="wgrid">${html}</div></section>`;
    $$('.wtile', v).forEach(b => b.onclick = () => { ui.viewWeek = +b.dataset.w; ui.tab = 'home'; render(); window.scrollTo({ top: 0 }); });
  }

  // ---------- SETTINGS / SETUP ----------
  function setupCard(first) {
    const s = S.settings || { method: 'lmp', date: '', cycle: 28, nick: '' };
    const re = redateEntry();
    const other = s.method !== 'lmp';
    return `
      <section class="card"><form class="form" id="setupForm" style="padding:0">
        <h2>${first ? 'ברוכים הבאים' : 'תאריך ההריון'}</h2>
        ${first ? '<p class="muted" style="margin:0">הזינו את תאריך הווסת האחרונה. זה המנוע של כל האפליקציה, ואפשר לשנות אותו בכל שלב.</p>' : ''}
        <label><span id="dateLbl">${METHOD_DATE_LABEL[s.method]}</span><input type="date" name="date" id="f_date" required value="${esc(s.date)}"></label>
        <details ${other ? 'open' : ''} class="more"><summary>${ic('sliders', 16)} שיטת חישוב אחרת</summary>
          <div style="display:grid;gap:10px;margin-top:10px">
            <label>איך סופרים את ההריון?<select name="method" id="f_method">${Object.entries(METHODS).map(([k, l]) => `<option value="${k}" ${s.method === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <label id="cycleWrap">אורך מחזור (ימים)<small>ברירת מחדל 28. משפיע רק על חישוב לפי וסת אחרונה.</small><input type="number" name="cycle" id="f_cycle" min="21" max="45" value="${s.cycle || 28}"></label>
            <p class="small muted" style="margin:0">אם הרופא/ה קבע/ה תאריך לידה חדש, בחרו "תאריך לידה משוער" והזינו אותו.</p>
          </div>
        </details>
        <label>כינוי לעובר (לא חובה)<small>יופיע במקום "העובר", למשל "הקטנטן" או שם.</small><input type="text" name="nick" id="f_nick" maxlength="20" value="${esc(s.nick || '')}" placeholder="העובר"></label>
        <div class="sticky-actions"><button class="btn" type="submit">${first ? 'מתחילים' : 'שמירה'}</button></div>
        ${!first ? `
        <div class="insight info">${ic('calendar', 18)}<div><b>תאריך התחלה אפקטיבי (שבוע 0):</b> ${fmtLong(lmpDN())}<br><b>תאריך לידה משוער:</b> ${fmtLong(lmpDN() + 280)}
          ${re ? `<br><b>התיארוך עודכן לפי אולטרסאונד מ-${fmtShort(toDN(re.date))}.</b> שינוי ידני של התאריך למעלה מבטל את העדכון הזה. <button type="button" class="btn sm ghost" id="clearRedate" style="margin-top:6px">ביטול העדכון</button>` : ''}</div></div>
        <p class="small muted" style="margin:0">אפשר גם לעדכן את התאריך לפי אולטרסאונד: בטופס הבדיקה, אחרי הזנת גיל הריון או CRL, מופיעה האפשרות "עדכון תאריך ההריון לפי בדיקה זו".</p>` : ''}
      </form></section>
      ${first ? '' : `
      <section class="card"><h2>${ic('cloud', 20)} שמירה וגיבוי</h2>
        <div class="row between"><span id="sync2" class="sync ok"></span><button class="btn sm ghost" id="whereBtn" type="button">איפה הנתונים נשמרים?</button></div>
        <p class="small muted">הנתונים נשמרים אוטומטית עם כל שינוי. אפשר גם ליצור גיבוי טקסט ולשחזר ממנו.</p>
        <div class="row"><button class="btn" id="exp" type="button">${ic('copy', 18)} גיבוי (העתקת טקסט)</button><button class="btn ghost" id="imp" type="button">${ic('upload', 18)} שחזור מגיבוי</button></div>
      </section>
      ${IS_CLAUDE ? `<section class="card"><h2>${ic('phone', 20)} שימוש בשני טלפונים ובמסך הבית</h2>
        <p style="margin:0 0 8px"><b>סנכרון:</b> כל מי שפותח את הקישור, מחובר לחשבון claude.ai ששיתפתם איתו, רואה את אותם נתונים. שינוי שנעשה בטלפון אחד מופיע בשני תוך שניות עד כדקה.</p>
        <ul class="facts"><li>בעל הדף משתף דרך כפתור Share בדף: מוסיפים את האימייל של בן/בת הזוג בהרשאת Contributor (לצפות ולעדכן) או Editor.</li><li>בן/בת הזוג צריכים חשבון claude.ai ולהתחבר אליו. בלי הרשאה הדף לא ייפתח.</li></ul>
        <p style="margin:10px 0 4px"><b>הוספה למסך הבית (אייפון):</b></p>
        <ul class="facts"><li>פותחים את הקישור ב-Safari עצמו, לא בתוך וואטסאפ או באפליקציה אחרת (בוואטסאפ לוחצים לחיצה ארוכה על הקישור ובוחרים "פתיחה ב-Safari").</li><li>לוחצים על כפתור השיתוף (ריבוע עם חץ למעלה), גוללים ובוחרים "הוספה למסך הבית".</li></ul>
      </section>` : syncCard()}
      <section class="card"><h2>${ic('book', 20)} מקורות המידע</h2>
        <p class="small muted" style="margin-top:-4px">חלונות הזמן של הבדיקות והערכים שמפורשים באפליקציה מבוססים על:</p>
        <ul class="links">${SOURCES.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a></li>`).join('')}</ul>
        <p class="small muted">האפליקציה אינה מחליפה ייעוץ רפואי. הפירוש של כל תוצאה נעשה אצל הרופא/ה.</p>
      </section>
      <section class="card"><h2>איפוס</h2><button class="btn danger" id="wipe" type="button">מחיקת כל הנתונים</button></section>`}`;
  }
  function syncCard() {
    const home = `<p style="margin:10px 0 4px"><b>הוספה למסך הבית (אייפון):</b></p>
      <ul class="facts"><li>פותחים את הקישור ב-Safari עצמו, לא בתוך וואטסאפ (בוואטסאפ לוחצים לחיצה ארוכה על הקישור ובוחרים "פתיחה ב-Safari").</li><li>לוחצים על כפתור השיתוף (ריבוע עם חץ למעלה), גוללים ובוחרים "הוספה למסך הבית".</li><li>חשוב: באייפון האפליקציה במסך הבית שומרת נתונים בנפרד מ-Safari. אחרי ההוספה פותחים אותה ומזינים שם שוב את קוד השיתוף (בהגדרות).</li></ul>`;
    if (!hasCfg) return `<section class="card"><h2>${ic('cloud', 20)} סנכרון בין מכשירים</h2><p class="muted" style="margin:0">הסנכרון עדיין לא הוגדר. כרגע הנתונים נשמרים במכשיר הזה בלבד. אפשר להעביר נתונים דרך הגיבוי.</p>${home}</section>`;
    const code = getCode();
    if (!code) return `<section class="card"><h2>${ic('cloud', 20)} סנכרון בין מכשירים</h2>
      <p style="margin:0 0 10px">כדי ששני הטלפונים יראו את אותם נתונים: במכשיר אחד יוצרים קוד שיתוף, ובשני מזינים אותו. אין צורך בחשבון.</p>
      <div class="row"><button class="btn" id="mkCode" type="button">יצירת קוד שיתוף חדש</button></div>
      <label style="margin-top:14px">יש לך קוד? הזינו אותו כאן<input type="text" id="joinCode" dir="ltr" placeholder="XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" style="text-align:center;letter-spacing:1px"></label>
      <div class="row" style="margin-top:8px"><button class="btn ghost" id="joinBtn" type="button">חיבור לקוד</button></div>${home}</section>`;
    return `<section class="card"><h2>${ic('cloud', 20)} סנכרון בין מכשירים</h2>
      <div class="insight ok">${ic('check', 18)}<div>מחוברים לסנכרון. הנתונים מתעדכנים בכל המכשירים שמחוברים לאותו קוד.</div></div>
      <label style="margin-top:12px">קוד השיתוף שלכם<input type="text" id="myCode" dir="ltr" readonly value="${prettyCode(code)}" style="text-align:center;letter-spacing:1.5px;font-weight:700"></label>
      <div class="row" style="margin-top:8px"><button class="btn" id="cpCode" type="button">${ic('copy', 18)} העתקת קוד</button><button class="btn ghost" id="cpLink" type="button">העתקת קישור הצטרפות</button></div>
      <p class="small muted">הקוד הוא הסוד. מי שיש לו אותו יכול לקרוא ולעדכן את הנתונים, ולכן שולחים אותו רק לרחלי.</p>
      <div class="row"><button class="btn danger sm" id="unlink" type="button">ניתוק מהסנכרון במכשיר הזה</button></div>${home}</section>`;
  }
  function bindSync() {
    const mk = $('#mkCode'); if (mk) mk.onclick = () => { setCode(genCode()); location.reload(); };
    const jb = $('#joinBtn'); if (jb) jb.onclick = () => { const c = normCode($('#joinCode').value); if (c.length !== 12) { toast('הקוד צריך להכיל 12 תווים'); return; } setCode(c); location.reload(); };
    const cc = $('#cpCode'); if (cc) cc.onclick = () => { const t = prettyCode(getCode()); try { navigator.clipboard.writeText(t).then(() => toast('הקוד הועתק ✓'), () => toast('סמנו והעתיקו ידנית')); } catch (e) { toast('סמנו והעתיקו ידנית'); } };
    const cl = $('#cpLink'); if (cl) cl.onclick = () => { const t = location.origin + location.pathname + '#join=' + getCode(); try { navigator.clipboard.writeText(t).then(() => toast('הקישור הועתק ✓'), () => toast('לא ניתן להעתיק')); } catch (e) { toast('לא ניתן להעתיק'); } };
    const ul = $('#unlink'); if (ul) ul.onclick = async () => { if (await askConfirm('לנתק את המכשיר הזה מהסנכרון? הנתונים יישארו במכשיר ובענן.', 'ניתוק')) { setCode(''); location.reload(); } };
  }

  function bindSetup() {
    const f = $('#setupForm'); if (!f) return;
    const upd = () => {
      const m = f.method.value;
      $('#dateLbl').textContent = METHOD_DATE_LABEL[m];
      $('#cycleWrap').style.display = m === 'lmp' ? '' : 'none';
    };
    f.method.onchange = upd; upd();
    f.onsubmit = async ev => {
      ev.preventDefault();
      const prev = S.settings;
      const next = { method: f.method.value, date: f.date.value, cycle: num(f.cycle.value) || 28, nick: f.nick.value.trim() };
      const dateChanged = !prev || prev.date !== next.date || prev.method !== next.method || prev.cycle !== next.cycle;
      S.settings = next;
      let cleared = 0;
      if (dateChanged && prev) { for (const e of S.entries) if (e.redate) { e.redate = false; await saveEntry(e); cleared++; } }
      const ok = await saveSettings();
      if (ok) { toast(cleared ? 'נשמר. העדכון לפי אולטרסאונד בוטל' : 'נשמר ✓'); ui.tab = 'home'; ui.viewWeek = null; render(); }
    };
    const cr = $('#clearRedate'); if (cr) cr.onclick = async () => { for (const e of S.entries) if (e.redate) { e.redate = false; await saveEntry(e); } toast('התיארוך חזר להגדרה המקורית'); render(); };
    const exp = $('#exp'); if (exp) exp.onclick = exportData;
    const imp = $('#imp'); if (imp) imp.onclick = importDialog;
    const wb = $('#whereBtn'); if (wb) wb.onclick = storageDialog;
    const wipe = $('#wipe'); if (wipe) wipe.onclick = async () => {
      if (!(await askConfirm('למחוק את כל הנתונים (הגדרות, בדיקות ותמונות), בכל המכשירים? אי אפשר לשחזר. מומלץ לגבות קודם.', 'מחיקת הכול'))) return;
      const ids = S.entries.map(e => e.id);
      S = { settings: null, entries: [] };
      try { localStorage.removeItem(KEY); localStorage.removeItem(OLDKEY); } catch (e) { /* ignore */ }
      await persist(async db => { await db.doc('pregnancy/settings').delete(); for (const id of ids) await db.collection('entries').doc(id).delete(); });
      ui.tab = 'home'; ui.viewWeek = null; render();
    };
    bindSync();
    renderStatus();
  }
  function renderSettings(v) { v.innerHTML = setupCard(false); bindSetup(); }
  function exportData() {
    const d = $('#dlg');
    d.innerHTML = `<div class="form"><h2>גיבוי נתונים</h2>
      <p class="small muted" style="margin:0">לחצו "העתקה" ושמרו את הטקסט במקום בטוח (הערות או הודעה לעצמכם). אפשר לשחזר ממנו בכל מכשיר דרך "שחזור מגיבוי".</p>
      <textarea id="bk" rows="8" readonly style="direction:ltr;font-size:12px"></textarea>
      <div class="sticky-actions"><button class="btn" id="cp" type="button">העתקה</button><button class="btn ghost" id="cl" type="button">סגירה</button></div></div>`;
    const ta = $('#bk', d); ta.value = JSON.stringify(S);
    $('#cl', d).onclick = () => d.close();
    $('#cp', d).onclick = () => {
      ta.select();
      const ok = () => toast('הועתק ✓'), no = () => toast('סמנו את הטקסט והעתיקו ידנית');
      try { navigator.clipboard.writeText(ta.value).then(ok, no); } catch (e) { no(); }
    };
    d.showModal();
  }
  function importDialog() {
    const d = $('#dlg');
    d.innerHTML = `<div class="form"><h2>שחזור מגיבוי</h2>
      <p class="small muted" style="margin:0">הדביקו את טקסט הגיבוי, או בחרו קובץ גיבוי. השחזור מחליף את כל הנתונים הקיימים.</p>
      <textarea id="bkin" rows="6" style="direction:ltr;font-size:12px" placeholder="הדביקו כאן"></textarea>
      <label>או קובץ גיבוי<input type="file" id="bkfile" accept="application/json,.json,text/plain"></label>
      <div class="sticky-actions"><button class="btn" id="bkgo" type="button">שחזור</button><button class="btn ghost" id="cl" type="button">ביטול</button></div></div>`;
    $('#cl', d).onclick = () => d.close();
    $('#bkfile', d).onchange = ev => { const f = ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#bkin', d).value = r.result; }; r.readAsText(f); };
    $('#bkgo', d).onclick = async () => {
      let data;
      try { data = JSON.parse($('#bkin', d).value); if (!data || !Array.isArray(data.entries)) throw 0; } catch (e) { toast('הטקסט אינו גיבוי תקין'); return; }
      d.close();
      if (!(await askConfirm('השחזור יחליף את כל הנתונים הנוכחיים. להמשיך?', 'שחזור'))) return;
      const oldIds = S.entries.map(e => e.id);
      S = { settings: data.settings || null, entries: data.entries };
      if (S.settings) await saveSettings();
      for (const e of S.entries) await saveEntry(e);
      for (const id of oldIds) if (!S.entries.some(e => e.id === id)) await removeEntry(id);
      toast('הנתונים שוחזרו'); ui.tab = 'home'; render();
    };
    d.showModal();
  }

  // ---------- entry form ----------
  function bindEntryButtons(root) {
    $$('[data-new]', root).forEach(b => b.onclick = () => openForm(null, b.dataset.new));
    $$('[data-edit]', root).forEach(b => b.onclick = () => openForm(S.entries.find(e => e.id === b.dataset.edit)));
    $$('[data-zoom]', root).forEach(i => i.onclick = () => { const d = $('#dlg'); d.innerHTML = `<div class="lightbox form"><img src="${i.src}" alt=""><button class="btn ghost" id="closeZ" type="button">סגירה</button></div>`; d.showModal(); $('#closeZ').onclick = () => d.close(); });
    $$('[data-redate]', root).forEach(b => b.onclick = async () => {
      const [id, g] = b.dataset.redate.split(':');
      const e = S.entries.find(x => x.id === id); if (!e) return;
      e.redate = true; e.redateGA = +g;
      if (await saveEntry(e)) { toast(`התיארוך עודכן. תאריך לידה משוער: ${fmtLong(lmpDN() + 280)}`); render(); }
    });
  }
  const kindOf = id => (TESTS.find(t => t.id === id) || { kind: id === 'us-other' ? 'us' : 'custom' }).kind;

  function infoPanel(typeId) {
    const i = (typeof TESTINFO !== 'undefined') && TESTINFO[typeId];
    if (!i) return '';
    const sec = (h, t, cls) => t ? `<div class="info-sec ${cls || ''}"><b>${h}</b><p>${t}</p></div>` : '';
    return `<section class="infopanel"><div class="info-h">${ic('book', 18)} מה נבדק ואיך מפרשים</div>
      ${sec('מה נבדק', i.what)}${sec('תוצאה תקינה', i.good, 'good')}${sec('תוצאה לא תקינה ומה עושים', i.bad, 'bad')}${sec('הכנה', i.prep)}
      <p class="small muted" style="margin:6px 0 0">${i.src ? 'מקורות: ' + i.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`).join(' · ') : ''}</p></section>`;
  }

  function extraFields(typeId, e) {
    const u = e.us || {}, v = e.vals || {};
    const n = (name, label, val, step, ph) => `<label>${label}<input type="number" step="${step || 'any'}" inputmode="decimal" name="${name}" id="f_${name}" value="${val ?? ''}" ${ph ? `placeholder="${ph}"` : ''}></label>`;
    if (kindOf(typeId) === 'us') {
      return `<fieldset class="sizeset"><legend>גודל העובר (יוצג בדף הבית)</legend>
        <div class="cols">${n('crl', 'CRL – אורך ראש-עכוז (מ״מ)', u.crl, 0.1)}${n('length', 'אורך ראש-עקב (ס״מ), מהשבוע ה-20', u.length, 0.1)}</div>
        ${n('efw', 'משקל מוערך (גרם)', u.efw, 1)}
        <p class="small muted" style="margin:0">מה שמוזן כאן יוצג בדף הבית כגודל שנמדד באולטרסאונד, ליד הממוצע לשבוע.</p>
      </fieldset>
      <fieldset><legend>נתוני אולטרסאונד נוספים</legend>
        <div class="cols"><label>גיל הריון בדו״ח: שבועות<input type="number" name="gaW" id="f_gaW" min="4" max="42" inputmode="numeric" value="${u.gaW ?? ''}"></label><label>ימים<input type="number" name="gaD" id="f_gaD" min="0" max="6" inputmode="numeric" value="${u.gaD ?? ''}"></label></div>
        ${n('fhr', 'דופק (לדקה)', u.fhr, 1)}
        ${typeId === 'nt' ? n('nt', 'שקיפות עורפית (מ״מ)', u.nt, 0.1, 'למשל 1.6') : ''}
        ${typeId === 'us-anat' || typeId === 'us-early-anat' || typeId === 'us-growth' || typeId === 'us-other' ? n('cervix', 'אורך צוואר הרחם (מ״מ)', u.cervix, 0.1) : ''}
        <div class="cols3">${n('bpd', 'BPD (מ״מ)', u.bpd, 0.1)}${n('hc', 'HC (מ״מ)', u.hc, 0.1)}${n('ac', 'AC (מ״מ)', u.ac, 0.1)}</div>
        ${n('fl', 'FL (מ״מ)', u.fl, 0.1)}
      </fieldset>
      <fieldset><legend>תיארוך ההריון</legend>
        <div id="dateBox" class="small muted">הזינו גיל הריון מהדו״ח או CRL כדי לראות כאן את התיארוך לפי הבדיקה.</div>
        <label class="check"><input type="checkbox" name="redate" id="f_redate" ${e.redate ? 'checked' : ''}><span>עדכון תאריך ההריון לפי בדיקה זו<br><small>רק אם הרופא/ה קבע/ה תיארוך חדש. התאריך ישתנה בכל האפליקציה.</small></span></label>
      </fieldset>`;
    }
    const fl = FIELDS[typeId];
    if (!fl) return '';
    return `<fieldset><legend>תוצאה</legend>${fl.map(f => f.type === 'select'
      ? `<label>${f.label}<select name="v_${f.k}" id="f_v_${f.k}">${f.opts.map(([k, l]) => `<option value="${k}" ${v[f.k] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`
      : n('v_' + f.k, f.label, v[f.k], f.step, f.ph)).join('')}</fieldset>`;
  }
  function readEntryFromForm(f, base) {
    const typeId = f.typeId.value, kind = kindOf(typeId);
    const out = { id: base.id, typeId, kind, title: f.title.value.trim(), date: f.date.value, status: f.status.value, notes: f.notes.value.trim(), img: base.img || null };
    const g = name => f.elements[name] ? num(f.elements[name].value) : null;
    if (kind === 'us') {
      out.us = { gaW: g('gaW'), gaD: g('gaD') || 0, crl: g('crl'), length: g('length'), fhr: g('fhr'), nt: g('nt'), cervix: g('cervix'), bpd: g('bpd'), hc: g('hc'), ac: g('ac'), fl: g('fl'), efw: g('efw') };
      if (out.us.gaW == null) out.us.gaD = null;
    } else {
      out.vals = {};
      (FIELDS[typeId] || []).forEach(fd => {
        const el = f.elements['v_' + fd.k]; if (!el) return;
        out.vals[fd.k] = fd.type === 'select' ? el.value : num(el.value);
      });
    }
    return out;
  }
  function openForm(entry, typeId) {
    const d = $('#dlg');
    const isNew = !entry;
    const e = entry || { id: uid(), typeId: typeId || 'us-early', date: isoOf(todayDN()), status: 'ok', notes: '', us: {}, vals: {} };
    const opts = TESTS.map(t => `<option value="${t.id}" ${e.typeId === t.id ? 'selected' : ''}>${t.title}</option>`).join('') +
      `<option value="us-other" ${e.typeId === 'us-other' ? 'selected' : ''}>אולטרסאונד נוסף</option><option value="custom" ${e.typeId === 'custom' ? 'selected' : ''}>בדיקה / ביקור אחר</option>`;
    d.innerHTML = `
      <form class="form" id="entryForm" method="dialog">
        <h2>${isNew ? 'תיעוד בדיקה' : 'עריכת בדיקה'}</h2>
        <label>סוג הבדיקה<select name="typeId" id="f_type">${opts}</select></label>
        <label id="titleWrap">שם הבדיקה<input type="text" name="title" id="f_title" value="${esc(e.title || '')}" placeholder="למשל: ביקור אצל הרופא/ה"></label>
        <div class="cols">
          <label>תאריך הבדיקה<input type="date" name="date" id="f_date" required value="${esc(e.date)}"></label>
          <label>סטטוס<select name="status" id="f_status"><option value="ok" ${e.status === 'ok' ? 'selected' : ''}>תקין</option><option value="check" ${e.status === 'check' ? 'selected' : ''}>לבירור / בדיקה חוזרת</option><option value="wait" ${e.status === 'wait' ? 'selected' : ''}>ממתין לתוצאה</option></select></label>
        </div>
        <div id="extra" style="display:grid;gap:12px">${extraFields(e.typeId, e)}</div>
        <div id="live"></div>
        <div id="info">${infoPanel(e.typeId)}</div>
        <label>הערות<textarea name="notes" id="f_notes" rows="3" placeholder="למשל: דופק נראה, שק חלמון תקין…">${esc(e.notes || '')}</textarea></label>
        <label>תמונה (למשל מהאולטרסאונד או דף התוצאות)<input type="file" name="img" id="f_img" accept="image/*"></label>
        ${e.img ? `<div class="small muted"><img src="${e.img}" style="max-height:80px;border-radius:8px;vertical-align:middle" alt=""> תמונה קיימת (העלאת חדשה תחליף אותה) <label class="row" style="display:inline-flex;font-weight:500"><input type="checkbox" name="rmImg" style="width:auto"> הסרה</label></div>` : ''}
        <div class="sticky-actions">
          <button class="btn" type="submit" id="saveBtn">שמירה</button>
          <button class="btn ghost" type="button" id="cancelF">ביטול</button>
          ${!isNew ? '<button class="btn danger" type="button" id="delF" style="margin-inline-start:auto">מחיקה</button>' : ''}
        </div>
      </form>`;
    const f = $('#entryForm', d);
    const syncTitle = () => { const t = f.typeId.value; $('#titleWrap', d).style.display = (t === 'custom' || t === 'us-other') ? '' : 'none'; };
    const updateLive = () => {
      const tmp = readEntryFromForm(f, e); tmp._live = true;
      if (!tmp.date) return;
      const live = $('#live', d);
      const ins = interp(tmp);
      live.innerHTML = ins.length ? `<div class="live-h">ניתוח מיידי</div>` + insightsHtml(ins.map(i => ({ ...i, redateGA: null }))) : '';
      const box = $('#dateBox', d);
      if (box) {
        const src = tmp.kind === 'us' ? gaSource(tmp.us) : null;
        const chk = $('#f_redate', d);
        if (!src) { box.textContent = 'הזינו גיל הריון מהדו״ח או CRL כדי לראות כאן את התיארוך לפי הבדיקה.'; if (chk) chk.disabled = true; }
        else {
          if (chk) chk.disabled = false;
          const scanDay = toDN(tmp.date), newLmp = scanDay - src.days, newDue = newLmp + 280;
          const curLmp = lmpDN(e.id), curDue = curLmp + 280, diff = newLmp - curLmp;
          const thr = redateThreshold(scanDay - curLmp), big = Math.abs(diff) > thr;
          box.innerHTML = `לפי ${src.by}: שבוע <b>${fmtGA(src.days)}</b> · תאריך לידה משוער <b>${fmtShort(newDue)}</b><br>התיארוך הנוכחי: שבוע ${fmtGA(scanDay - curLmp)} · תאריך לידה <b>${fmtShort(curDue)}</b> ${diff === 0 ? '(זהה)' : `(הפרש של ${gapDays(Math.abs(diff))})`}<br><span class="${big ? 'warn-t' : ''}">${big ? `הפער גדול מ-${thr} ימים, הסף המקובל לעדכון בשלב זה. ייתכן שמומלץ לעדכן, לפי החלטת הרופא/ה.` : 'הפער קטן: בדרך כלל אין צורך לעדכן את התיארוך.'}</span>`;
        }
      }
    };
    const rebuild = () => { $('#extra', d).innerHTML = extraFields(f.typeId.value, readEntryFromForm(f, e)); $('#info', d).innerHTML = infoPanel(f.typeId.value); syncTitle(); updateLive(); };
    f.typeId.onchange = rebuild;
    f.addEventListener('input', ev => { if (ev.target !== f.typeId) updateLive(); });
    f.addEventListener('change', ev => { if (ev.target !== f.typeId) updateLive(); });
    syncTitle(); updateLive();
    $('#cancelF', d).onclick = () => d.close();
    const del = $('#delF', d); if (del) del.onclick = async () => { if (await askConfirm('למחוק את הרשומה?', 'מחיקה')) { S.entries = S.entries.filter(x => x.id !== e.id); await removeEntry(e.id); d.close(); render(); toast('נמחק'); } };
    f.onsubmit = async ev => {
      ev.preventDefault();
      const out = readEntryFromForm(f, e);
      const chk = f.elements.redate;
      if (out.kind === 'us' && chk && chk.checked) {
        const src = gaSource(out.us);
        if (!src) { toast('כדי לעדכן תיארוך יש להזין גיל הריון בדו״ח או CRL'); return; }
        out.redate = true; out.redateGA = src.days;
      }
      const rm = f.querySelector('[name=rmImg]'); if (rm && rm.checked) out.img = null;
      const file = f.img.files[0];
      if (file) { try { out.img = await shrinkImage(file); } catch (err) { toast('לא הצלחנו לקרוא את התמונה'); return; } }
      $('#saveBtn', d).disabled = true;
      const i = S.entries.findIndex(x => x.id === e.id);
      const prev = i >= 0 ? S.entries[i] : null;
      if (i >= 0) S.entries[i] = out; else S.entries.push(out);
      const ok = await saveEntry(out);
      if (ok) { d.close(); toast('נשמר ✓'); render(); }
      else { if (prev) S.entries[i] = prev; else S.entries = S.entries.filter(x => x.id !== out.id); $('#saveBtn', d).disabled = false; }
    };
    d.showModal();
  }
  // מקטין תמונה כך שהרשומה תישאר מתחת ל-256KB
  function shrinkImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        let max = 900, q = 0.72, out = '';
        for (let i = 0; i < 6; i++) {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', q);
          if (out.length < 170000) break;
          max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.06);
        }
        URL.revokeObjectURL(url); res(out);
      };
      img.onerror = rej; img.src = url;
    });
  }

  // ---------- boot ----------
  $$('#tabs button').forEach(b => b.onclick = () => { if (b.dataset.tab === 'home' && ui.tab === 'home') ui.viewWeek = null; setTab(b.dataset.tab); });
  $$('dialog').forEach(d => d.addEventListener('click', ev => { if (ev.target === d) d.close(); }));
  $$('[data-ic]').forEach(el => { el.innerHTML = ic(el.dataset.ic, +el.dataset.size || 22); });
  const sy = $('#sync'); if (sy) sy.onclick = storageDialog;
  const logo = $('.sp-photo img'), mini = $('#logoMini');
  if (logo && mini) { const set = () => { mini.src = logo.src; mini.hidden = false; }; if (logo.complete && logo.naturalWidth) set(); else logo.addEventListener('load', set); }
  render();
  renderStatus();
  initCloud();

  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !IS_CLAUDE) navigator.serviceWorker.register('sw.js').catch(() => {});

  // מסך פתיחה
  const splash = $('#splash');
  if (splash) setTimeout(() => { splash.classList.add('out'); setTimeout(() => splash.remove(), 800); }, 3600);
})();
