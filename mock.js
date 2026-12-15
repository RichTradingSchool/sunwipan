// 구경판: 순위판 서버(app/db.py, app/server.py)가 하던 일을 브라우저 안에서 그대로 한다.
// 자료는 demo.json(지어낸 것)에서 읽고, 바꾼 것은 이 창 안에만 남는다. 인터넷으로 아무것도 보내지 않는다.
{
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return fmt(d); };
  const today = () => ago(0);
  const stamp = () => { const d = new Date(); return `${fmt(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const SLOTS = { top: 3, wide: 1, text: 6 };
  const EDIT = new Set(['kw', 'url', 'dev', 'grp', 'memo', 'hi']);
  const clone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
  class Say extends Error {}
  const say = m => { throw new Say(m); };
  const toInt = v => { const n = Number(v); if (!Number.isInteger(n)) throw TypeError(); return n; };
  const isDay = d => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || isNaN(new Date(d))) say('날짜가 이상합니다'); };
  const toast = m => {
    const t = document.getElementById('toast'); if (!t) return;
    t.textContent = m; t.classList.add('bad'); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 4200);
  };

  let SECTIONS = [], RANK = {};
  const D = { row: [], rk: new Map(), ex: new Map(), grp: [], set: {}, banner: [], n: { row: 0, grp: 0, banner: 0 } };
  const ranksOf = id => D.rk.get(id) || D.rk.set(id, new Map()).get(id);
  const EXTRA = ['visitor', 'blog', 'save', 'volume', 'total'];  // 날마다 읽은 리뷰수·업체수 같은 덤 칸 (플레이스 순위)
  const exOf = id => D.ex.get(id) || D.ex.set(id, new Map()).get(id);

  // 플레이스 주소 → 업체 번호 주소 (app/naver.py place_url과 같은 규칙)
  const placeId = s => {
    s = String(s || '').trim();
    if (/^\d{5,}$/.test(s)) return s;
    let u; try { u = new URL(s.includes('://') ? s : '//' + s, 'https://x.invalid'); } catch { return ''; }
    if (!/(^|\.)(place|map)\.naver\.com$/.test(u.hostname)) return '';
    let p = u.pathname; try { p = decodeURIComponent(p); } catch { /* 깨진 주소는 있는 그대로 */ }
    const m = p.match(/\/(\d{5,})(?:\/|$)/);
    return m ? m[1] : '';
  };
  const FIX_URL = { place: s => { const i = placeId(s); return i ? `https://m.place.naver.com/place/${i}` : ''; } };

  const load = j => {
    SECTIONS = j.sections; RANK = j.rank;
    D.row = j.rows.map(r => ({ ...r, created: ago(r.created), deleted: null }));
    for (const [id, off, rank, area, title] of j.ranks) { const day = ago(off); ranksOf(id).set(day, { day, rank, area, title, at: day + 'T09:00' }); }
    for (const [id, off, ...v] of j.extras || []) exOf(id).set(ago(off), Object.fromEntries(EXTRA.map((k, i) => [k, v[i]])));
    D.grp = j.groups; D.set = j.settings; D.banner = j.banners;
    for (const k of ['row', 'grp', 'banner']) D.n[k] = Math.max(0, ...D[k].map(x => x.id));
  };

  // ── 자료 (db.py와 같은 규칙) ─────────────────
  const live = r => !r.deleted;
  const byOrd = (a, b) => a.ord - b.ord || a.id - b.id;
  const grpOk = (menu, g) => { g = toInt(g || 0); return g && D.grp.some(x => x.id === g && x.menu === menu) ? g : 0; };
  const shape = r => ({ id: r.id, menu: r.menu, kw: r.kw, url: r.url, dev: r.dev, grp: r.grp, memo: r.memo, hi: r.hi, created: r.created });
  const withHist = (rs, days = 90) => {
    const since = ago(days - 1);
    return rs.map(r => {
      const all = [...ranksOf(r.id).values()].sort((a, b) => a.day < b.day ? -1 : 1);
      const hs = all.filter(h => h.day >= since), last = hs[hs.length - 1] || {}, first = all.find(h => h.rank > 0);
      const out = { ...shape(r), hist: Object.fromEntries(hs.map(h => [h.day, h.rank])), area: last.area || '', title: last.title || '', at: last.at || '', first: first ? [first.day, first.rank] : null };
      if (RANK[r.menu]?.extra) {  // db.py _with_hist와 같다: 날짜별 덤 칸, 순위 밖인 날에도 마지막으로 본 업체 이름 남기기
        out.ex = Object.fromEntries([...exOf(r.id)].filter(([d]) => d >= since).sort(([a], [b]) => a < b ? -1 : 1).map(([d, v]) => [d, { ...v }]));
        const seen = [...all].reverse().find(h => h.title);
        if (!out.title && seen) { out.area = seen.area; out.title = seen.title; }
      }
      return out;
    });
  };
  const S = {
    add(menu, items) {
      if (!RANK[menu]) say('없는 메뉴입니다');
      const out = { added: 0, same: 0, empty: 0, bad: 0, ids: [] };
      const ords = D.row.filter(r => r.menu === menu).map(r => r.ord);
      const base = (ords.length ? Math.min(...ords) : 0) - items.length;
      items.forEach((it, n) => {
        const kw = String(it.kw || '').split(/\s+/).filter(Boolean).join(' ').slice(0, 100);
        let url = String(it.url || '').trim().slice(0, 500);
        const dev = it.dev || (RANK[menu].dev ? 'PC' : '');
        if (!kw || !url) { out.empty++; return; }
        if (FIX_URL[menu]) { url = FIX_URL[menu](url); if (!url) { out.bad++; return; } }
        if (D.row.some(r => live(r) && r.menu === menu && r.kw === kw && r.url === url && r.dev === dev)) { out.same++; return; }
        const id = ++D.n.row;
        D.row.push({ id, menu, kw, url, dev, grp: grpOk(menu, it.grp), memo: String(it.memo || '').slice(0, 300), hi: '', ord: base + n, created: today(), deleted: null });
        out.ids.push(id); out.added++;
      });
      return out;
    },
    rows: (menu, days) => withHist(D.row.filter(r => r.menu === menu && live(r)).sort(byOrd), days),
    pick: (ids, days) => withHist(ids.flatMap(i => D.row.filter(r => r.id === toInt(i) && live(r))), days),
    edit(ids, change) {
      for (const [k, v] of Object.entries(change)) {
        if (!EDIT.has(k)) continue;
        if ((k === 'kw' || k === 'url') && !String(v).trim()) say('빈칸으로는 바꿀 수 없습니다');
        for (const i of ids) {
          const r = D.row.find(x => x.id === toInt(i)); if (!r) continue;
          r[k] = k === 'grp' ? grpOk(r.menu, v) : String(v).trim().slice(0, 500);
        }
      }
    },
    reorder(menu, ids) { ids.forEach((i, n) => { const r = D.row.find(x => x.id === toInt(i) && x.menu === menu); if (r) r.ord = n; }); },
    del(ids) { for (const i of ids) { const r = D.row.find(x => x.id === toInt(i)); if (r && !r.deleted) r.deleted = today(); } },
    restore(ids) { for (const i of ids) { const r = D.row.find(x => x.id === toInt(i)); if (r) r.deleted = null; } },
    purge(ids) { for (const i of ids) { const k = D.row.findIndex(x => x.id === toInt(i) && x.deleted); if (k >= 0) { D.rk.delete(D.row[k].id); D.ex.delete(D.row[k].id); D.row.splice(k, 1); } } },
    trash: () => D.row.filter(r => r.deleted).sort((a, b) => (a.deleted < b.deleted ? 1 : a.deleted > b.deleted ? -1 : b.id - a.id)).map(r => ({ id: r.id, menu: r.menu, kw: r.kw, url: r.url, dev: r.dev, deleted: r.deleted })),
    putRank(id, rank, day) {
      day = day || today(); isDay(day); rank = toInt(rank);
      if (rank < 0 || rank > 1000) say('순위는 0에서 1000 사이입니다');
      ranksOf(toInt(id)).set(day, { day, rank, area: '', title: '', at: stamp() });
    },
    dropRank(id, day) { ranksOf(toInt(id)).delete(day); },
    groups: menu => D.grp.filter(g => !menu || g.menu === menu)
      .sort((a, b) => (a.menu < b.menu ? -1 : a.menu > b.menu ? 1 : a.ord - b.ord || a.id - b.id))
      .map(g => ({ id: g.id, menu: g.menu, name: g.name, memo: g.memo, n: D.row.filter(r => r.grp === g.id && live(r)).length })),
    gname(name) {
      name = String(name || '').split(/\s+/).filter(Boolean).join(' ');
      if (!name) say('그룹 이름을 적어 주세요');
      if (name.length > 30) say('그룹 이름은 30자까지입니다');
      return name;
    },
    groupAdd(menu, name, memo = '') {
      if (!RANK[menu]?.group) say('그룹을 쓰지 않는 메뉴입니다');
      const ord = Math.max(0, ...D.grp.filter(g => g.menu === menu).map(g => g.ord)) + 1, id = ++D.n.grp;
      D.grp.push({ id, menu, name: S.gname(name), memo: String(memo).slice(0, 300), ord });
      return id;
    },
    groupEdit(id, name, memo = '') { const g = D.grp.find(x => x.id === toInt(id)); const nm = S.gname(name); if (g) { g.name = nm; g.memo = String(memo).slice(0, 300); } },
    groupOrder(ids) { ids.forEach((i, n) => { const g = D.grp.find(x => x.id === toInt(i)); if (g) g.ord = n; }); },
    groupDelete(id) { id = toInt(id); for (const r of D.row) if (r.grp === id) r.grp = 0; D.grp = D.grp.filter(g => g.id !== id); },
    get: (k, d) => k in D.set ? clone(D.set[k]) : d,
    set(k, v) { D.set[k] = clone(v); },
    banners(onlyLive) {
      const bs = [...D.banner].sort((a, b) => (a.slot < b.slot ? -1 : a.slot > b.slot ? 1 : a.ord - b.ord || a.id - b.id))
        .map(b => ({ id: b.id, slot: b.slot, img: b.img, text: b.text, link: b.link, start: b.start, until: b.until, on: !!b.on, views: b.views, clicks: b.clicks }));
      if (!onlyLive) return bs;
      const t = today(), used = {};
      return bs.filter(b => {
        if (!b.on || (b.start && b.start > t) || (b.until && b.until < t) || !(b.img || b.text)) return false;
        used[b.slot] = (used[b.slot] || 0) + 1;
        return used[b.slot] <= SLOTS[b.slot];
      });
    },
    bannersSave(items) {
      const clean = items.map(b => {
        const link = String(b.link || '').trim(), img = String(b.img || '').trim();
        if (!(b.slot in SLOTS)) say('없는 배너 자리입니다');
        if (link && !/^https?:\/\/\S+$/.test(link)) say('배너 주소는 http로 시작해야 합니다');
        if (img && !/^[\w\-가-힣 ]+\.(png|jpe?g|webp|gif)$/i.test(img)) say('배너 그림 이름이 이상합니다');
        for (const k of ['start', 'until']) if (b[k]) isDay(b[k]);
        return { id: b.id, slot: b.slot, img, text: String(b.text || '').trim().slice(0, 60), link, start: b.start || '', until: b.until || '', on: !!b.on };
      });
      const old = new Map(D.banner.map(b => [b.id, b]));
      D.banner = clean.map((c, n) => { const o = old.get(c.id); return { ...c, id: o ? c.id : ++D.n.banner, ord: n, views: o ? o.views : 0, clicks: o ? o.clicks : 0 }; });
    },
    hit(id, kind) { const col = { view: 'views', click: 'clicks' }[kind]; if (!col) throw TypeError(); const b = D.banner.find(x => x.id === toInt(id)); if (b) b[col]++; },
  };

  // ── 서버 (server.py와 같은 주소) ─────────────
  const check = () => ({ on: false, note: '구경용 화면이라 자동 확인은 꺼져 있습니다', left: 0, now: '', busy: [], can: [], volume: true, demo: true });
  const need = (o, k) => { if (o[k] === undefined) throw TypeError(); return o[k]; };
  const A = {
    g_boot: () => {
      const counts = {};
      for (const r of D.row) if (live(r)) counts[r.menu] = (counts[r.menu] || 0) + 1;
      return { sections: SECTIONS, ui: S.get('ui', {}), banners: S.banners(true), check: check(), today: today(), counts };
    },
    g_rows: q => { const m = need(q, 'menu'); return { rows: S.rows(m), groups: S.groups(m), check: check(), today: today() }; },
    g_check: check,
    g_groups: () => ({ groups: S.groups() }),
    g_trash: () => ({ rows: S.trash() }),
    g_banners: () => ({ banners: S.banners(), slots: SLOTS }),
    g_report: () => { const rep = S.get('report', { ids: [] }); return { report: rep, rows: S.pick(rep.ids || []), today: today() }; },
    p_add: b => { const out = S.add(need(b, 'menu'), need(b, 'items').slice(0, 1000)); out.check = 0; return out; },
    p_edit: b => S.edit(need(b, 'ids'), need(b, 'set')),
    p_rank: b => b.rank == null ? S.dropRank(need(b, 'id'), need(b, 'day')) : S.putRank(need(b, 'id'), b.rank, need(b, 'day')),
    p_delete: b => {
      const ids = need(b, 'ids'); S.del(ids);
      const rep = S.get('report'); if (rep) { rep.ids = rep.ids.filter(i => !ids.includes(i)); S.set('report', rep); }
    },
    p_restore: b => S.restore(need(b, 'ids')),
    p_purge: b => S.purge(need(b, 'ids')),
    p_order: b => S.reorder(need(b, 'menu'), need(b, 'ids')),
    p_recheck: () => 0,
    p_auto: () => say('구경용 화면에서는 자동 확인을 켤 수 없습니다. 실제 순위판에서 켜 주세요'),
    p_ui: b => { S.set('ui', { ...S.get('ui', {}), ...b }); },
    p_group: b => {
      const doIt = need(b, 'do');
      if (doIt === 'add') return { id: S.groupAdd(need(b, 'menu'), need(b, 'name'), b.memo || '') };
      if (doIt === 'edit') S.groupEdit(need(b, 'id'), need(b, 'name'), b.memo || '');
      if (doIt === 'order') S.groupOrder(need(b, 'ids'));
      if (doIt === 'delete') S.groupDelete(need(b, 'id'));
    },
    p_report: b => {
      const ids = [...new Set(need(b, 'ids'))];
      if (ids.length > 30) say('보고서에는 30건까지 담을 수 있습니다');
      const old = S.get('report', {});
      for (const k of ['ids', 'title', 'by', 'days', 'look', 'memo']) if (k in b) old[k] = k === 'ids' ? ids : b[k];
      S.set('report', old);
    },
    p_banners: b => { S.bannersSave(need(b, 'banners')); return A.g_banners(); },
    p_hit: b => S.hit(need(b, 'id'), need(b, 'kind')),
  };

  const real = window.fetch.bind(window);
  const ready = real('demo.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then(load);
  const answer = (code, body) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (u, o = {}) => {
    const s = u instanceof Request ? u.url : String(u);
    const m = s.match(/^\/(api|up|file)\/(\w+)(\?.*)?$/);
    if (!m) return real(u, o);
    if (m[1] === 'up') return answer(400, { error: '구경용 화면에서는 파일을 올릴 수 없습니다' });
    if (m[1] === 'file') return answer(400, { error: '구경용 화면에서는 파일을 받을 수 없습니다' });
    try { await ready; } catch { return answer(500, { error: '구경용 자료를 읽지 못했습니다. 새로고침해 주세요' }); }
    const get = (o.method || 'GET') === 'GET', fn = A[(get ? 'g_' : 'p_') + m[2]];
    if (!fn) return answer(404, { error: '없는 주소입니다' });
    try {
      const arg = get ? Object.fromEntries(new URLSearchParams(m[3] || '')) : JSON.parse(o.body || '{}');
      const out = fn(arg);
      return answer(200, out === undefined ? { ok: true } : out);
    } catch (e) {
      if (!(e instanceof Say)) console.error(e);
      return answer(400, { error: e instanceof Say ? e.message : '잘못된 요청입니다' });
    }
  };

  // 엑셀·보고서 파일 받기는 구경판에서 막는다
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/file/"], [data-on="rfile"]');
    if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toast('구경용 화면에서는 파일을 받을 수 없습니다. 실제 순위판에서는 엑셀과 PDF로 받습니다');
  }, true);
}
