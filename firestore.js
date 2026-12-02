/* סנכרון בין מכשירים דרך Firestore (REST), בלי חשבון ובלי SDK.
   כל משפחה היא מסמך בנתיב families/<קוד-סודי>/items/*  (שני מסמכים לכל פריט: settings ו-e_<id>).
   אותו ממשק כמו db של Claude (doc/collection/set/delete/onSnapshot) כדי שה-app לא ידע את ההבדל. */
(function () {
  'use strict';
  function makeRestDb(cfg, code, hooks) {
    hooks = hooks || {};
    const base = `${cfg.baseUrl || "https://firestore.googleapis.com"}/v1/projects/${cfg.projectId}/databases/(default)/documents`;
    const key = encodeURIComponent(cfg.apiKey);
    const QKEY = 'racheli.syncq.' + code;
    let queue = [];
    try { queue = JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { queue = []; }
    const cache = new Map(); // id -> {obj, updatedAt, deleted}
    const L = { settings: new Set(), entries: new Set() };
    let last = 0, loaded = false, timer = null, flushing = false, pulling = false;

    const saveQ = () => { try { localStorage.setItem(QKEY, JSON.stringify(queue)); } catch (e) { /* ignore */ } if (hooks.status) hooks.status({ pending: queue.length }); };

    async function api(method, path, body) {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
      try {
        const r = await fetch(base + path + (path.includes('?') ? '&' : '?') + 'key=' + key, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
        if (!r.ok) { const txt = await r.text().catch(() => ''); const e = new Error('HTTP ' + r.status + ' ' + txt.slice(0, 200)); e.status = r.status; throw e; }
        return r.status === 204 ? null : await r.json();
      } finally { clearTimeout(t); }
    }

    function emit() {
      if (!loaded) return;
      const s = cache.get('settings');
      const snapS = { exists: !!(s && !s.deleted), data: () => (s && !s.deleted ? s.obj : undefined), metadata: { fromCache: false, hasPendingWrites: false } };
      [...L.settings].forEach(f => { try { f(snapS); } catch (e) { console.error(e); } });
      const docs = [...cache].filter(([id, v]) => id.startsWith('e_') && !v.deleted).map(([id, v]) => ({ id, exists: true, data: () => v.obj, metadata: { fromCache: false } }));
      const snapE = { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
      [...L.entries].forEach(f => { try { f(snapE); } catch (e) { console.error(e); } });
    }

    async function flush() {
      if (flushing || !queue.length) return;
      flushing = true;
      try {
        while (queue.length) {
          const op = queue[0];
          await api('PATCH', `/families/${code}/items/${op.id}`, { fields: { json: { stringValue: JSON.stringify(op.obj) }, updatedAt: { integerValue: String(op.updatedAt) }, deleted: { booleanValue: !!op.deleted } } });
          queue.shift(); saveQ();
        }
        if (hooks.error) hooks.error(null);
      } catch (e) { if (hooks.error) hooks.error(e); }
      finally { flushing = false; }
    }

    async function pull() {
      if (pulling) return;
      pulling = true;
      try {
        await flush();
        const since = Math.max(0, last - 120000); // חפיפה של 2 דקות, נגד הפרשי שעון
        const res = await api('POST', `/families/${code}:runQuery`, { structuredQuery: { from: [{ collectionId: 'items' }], where: { fieldFilter: { field: { fieldPath: 'updatedAt' }, op: 'GREATER_THAN', value: { integerValue: String(since) } } }, orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'ASCENDING' }] } });
        let changed = !loaded;
        const pending = new Set(queue.map(o => o.id));
        for (const r of (res || [])) {
          if (!r.document) continue;
          const id = r.document.name.split('/').pop();
          const f = r.document.fields || {};
          const upd = +((f.updatedAt && f.updatedAt.integerValue) || 0);
          last = Math.max(last, upd);
          if (pending.has(id)) continue;
          const cur = cache.get(id);
          if (cur && cur.updatedAt >= upd) continue;
          let obj = {}; try { obj = JSON.parse(f.json.stringValue); } catch (e) { obj = {}; }
          cache.set(id, { obj, updatedAt: upd, deleted: !!(f.deleted && f.deleted.booleanValue) });
          changed = true;
        }
        loaded = true;
        if (changed) emit();
        if (hooks.error) hooks.error(null);
      } catch (e) { if (hooks.error) hooks.error(e); }
      finally { pulling = false; }
    }

    function start() {
      if (timer) return;
      pull();
      timer = setInterval(() => { if (!document.hidden) pull(); }, 20000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
      window.addEventListener('online', pull);
    }

    function put(id, obj, deleted) {
      const prev = cache.get(id);
      const updatedAt = Math.max(Date.now(), (prev ? prev.updatedAt : 0) + 1);
      cache.set(id, { obj, updatedAt, deleted });
      queue = queue.filter(o => o.id !== id);
      queue.push({ id, obj, updatedAt, deleted });
      saveQ(); emit();
      flush();
      return Promise.resolve();
    }
    const docRef = id => ({
      set: async data => put(id, data, false),
      delete: async () => put(id, {}, true),
      onSnapshot(next) { L.settings.add(next); start(); return () => L.settings.delete(next); }
    });
    saveQ();
    return {
      doc(path) { return docRef(path === 'pregnancy/settings' ? 'settings' : 'x_' + path.replace(/\//g, '_')); },
      collection() { return { doc: id => ({ set: async d => put('e_' + id, d, false), delete: async () => put('e_' + id, {}, true) }), onSnapshot(next) { L.entries.add(next); start(); return () => L.entries.delete(next); } }; },
      pullNow: pull
    };
  }
  window.makeRestDb = makeRestDb;
})();
