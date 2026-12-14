// 여러 화면이 같이 쓰는 것
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const S = { sections: [], menus: {}, ui: {}, banners: [], check: { can: [], busy: [] }, counts: {}, today: '', menu: null };

let tt;
export const toast = (m, bad) => {
  const t = $('#toast'); t.textContent = m; t.classList.toggle('bad', !!bad); t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => t.hidden = true, bad ? 4200 : 2600);
};

const send = async (url, opt) => {
  let r;
  try { r = await fetch(url, opt); } catch { toast('순위판이 꺼져 있습니다. 다시 켠 뒤 새로고침해 주세요', 1); throw Error('꺼짐'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { toast(j.error || '문제가 생겼습니다', 1); throw Error(j.error); }
  return j;
};
const qs = q => q ? '?' + new URLSearchParams(q) : '';
export const api = (p, q) => send('/api/' + p + qs(q));
export const post = (p, b) => send('/api/' + p, { method: 'POST', headers: { 'X-Sunwi': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
export const up = (p, q, file) => send('/up/' + p + qs(q), { method: 'POST', headers: { 'X-Sunwi': '1' }, body: file });

export const ui = (k, v) => { S.ui[k] = v; return post('ui', { [k]: v }); };
export const uiM = (k, v) => ui(k, { ...(S.ui[k] || {}), [S.menu.id]: v });
export const getM = (k, d) => S.ui[k]?.[S.menu.id] ?? d;

const H = {}, C = {};
export const on = o => Object.assign(H, o);
export const onCh = o => Object.assign(C, o);
document.addEventListener('click', e => { const b = e.target.closest('[data-on]'); if (b && !b.disabled) H[b.dataset.on]?.(b, e); });
document.addEventListener('change', e => { const b = e.target.closest('[data-ch]'); if (b) C[b.dataset.ch]?.(b, e); });

export const dlg = (title, body, ok, yes = '저장') => {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h2>${title}</h2>${body}<div class="btns"><button class="no" type="button" data-on="dlgclose">닫기</button>${ok ? `<button class="ok" value="ok">${yes}</button>` : ''}</div></form>`;
  d.onclose = () => { if (d.returnValue === 'ok' && ok) ok(d); d.returnValue = ''; };
  d.showModal();
};
on({ dlgclose: () => $('#dlg').close('') });

export const days = n => Array.from({ length: n }, (_, i) => { const d = new Date(S.today + 'T12:00'); d.setDate(d.getDate() - (n - 1 - i)); return d.toLocaleDateString('sv'); });
export const md = d => { const [, m, x] = d.split('-'); return +m + '.' + x; };
export const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// 흐름선
export const spark = (h, label, id = '') => {
  const n = h.length, W = 190, HH = 46, mx = Math.max(10, ...h.filter(Boolean)), x = i => 4 + i * (W - 10) / (n - 1), y = v => 5 + (v - 1) / (mx - 1) * (HH - 10);
  let p = '', pen = false, li = -1;
  h.forEach((v, i) => { if (!v) { if (v === 0) pen = false; return; } p += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; li = i; });
  return `<svg class="sp" viewBox="0 0 ${W} ${HH}" data-sp="${id}" role="img" aria-label="${E(label)} 최근 ${n}일 순위"><line x1="0" x2="${W}" y1="${y(1)}" y2="${y(1)}" stroke="var(--line)"/><path d="${p}" fill="none" stroke="var(--flow)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${li < 0 ? '' : `<circle cx="${x(li)}" cy="${y(h[li])}" r="4.5" fill="var(--flow)" stroke="var(--bg)" stroke-width="2"/>`}</svg>`;
};
