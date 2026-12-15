// 순위 체크 12개가 같이 쓰는 순위표
import { $, $$, E, S, api, post, up, on, onCh, dlg, toast, uiM, getM, ui, days, md, spark } from './core.js';

const N = 90, HI = { gray: ['#7b857d', '그레이'], red: ['#e5352b', '레드'], blue: ['#2d6bea', '블루'], green: ['#14b455', '그린'], yellow: ['#e2b100', '옐로우'], purple: ['#8a4fd6', '퍼플'], orange: ['#f07b1a', '오렌지'], pink: ['#e84f97', '핑크'], cyan: ['#12aebf', '시안'] };
const RANGE = { '': '모든 순위', '1-3': '1~3위', '1-5': '1~5위', '1-10': '1~10위', '1-20': '1~20위', '6-20': '6~20위', '21-50': '21~50위', '51-100': '51~100위', '101-999': '101위부터', '0-0': '순위 밖' };
const COLS = { diff: ['어제보다', '66px'], flow: ['최근 30일', '190px'], best: ['최고', '64px'], first: ['처음', '64px'], reg: ['등록일', '64px'] };
const COL0 = ['diff', 'flow', 'best'];
let D = [], L, poll, ro;
const fresh = () => ({ flt: '전체', range: '', grp: 'all', page: 0, sel: new Set(), open: new Set(), more: {}, order: false, pick: null });
let rows = [], groups = [], alive = false;

// ── 순위 셈 ──
const prep = r => {
  r.h = D.map(d => r.hist[d]);
  r.i = r.h.findLastIndex(v => v !== undefined);
  r.v = r.i < 0 ? undefined : r.h[r.i];
  const pi = r.h.findLastIndex((v, i) => i < r.i && v !== undefined);
  const p = pi < 0 ? undefined : r.h[pi];
  r.k = r.v === undefined ? '아직' : r.v === 0 ? '안 보임' : p === undefined ? '새로' : p === 0 || p > r.v ? '올랐음' : p < r.v ? '내렸음' : '그대로';
  r.d = r.v === undefined ? ['same', ''] : r.v === 0 ? (p ? ['down', '사라짐'] : ['same', '']) : p === undefined ? ['same', '첫 순위'] : p === 0 ? ['up', '다시 잡힘'] : p > r.v ? ['up', '▲ ' + (p - r.v)] : p < r.v ? ['down', '▼ ' + (r.v - p)] : ['same', '그대로'];
  r.b = null; r.h.forEach((v, i) => { if (v && (!r.b || v <= r.b[0])) r.b = [v, D[i]]; });
  return r;
};
const load = async () => {
  const j = await api('rows', { menu: S.menu.id });
  S.today = j.today; D = days(N); rows = j.rows.map(prep); groups = j.groups; S.check = j.check;
  S.counts[S.menu.id] = rows.length;
};
const find = id => rows.find(r => r.id === +id);
const gname = g => groups.find(x => x.id === g)?.name || '기본 그룹';
const inGrp = r => L.grp === 'all' || r.grp === +L.grp;
const inRange = r => { if (!L.range) return true; const [a, b] = L.range.split('-').map(Number); return r.v !== undefined && r.v >= a && r.v <= b; };
const shown = () => {
  const q = ($('#sq')?.value || '').trim().toLowerCase(), f = $('#sf')?.value || 'all', o = getM('sort', '');
  let a = rows.filter(r => inGrp(r) && inRange(r) && (L.flt === '전체' || r.k === L.flt) && (!q || (f === 'all' ? [r.kw, r.url, r.title, r.memo].join(' ') : r[f]).toLowerCase().includes(q)));
  const rank = r => r.v || 9999;
  if (o && !L.order) a = [...a].sort((x, y) => o === 'rank' ? rank(x) - rank(y) : o === 'grp' ? x.grp - y.grp : x[o].localeCompare(y[o], 'ko'));
  return a;
};
const per = () => +getM('per', 50);

// ── 리뷰수·업체수 같은 덤 칸 (플레이스 순위처럼 메뉴에 extra가 켜진 곳만) ──
const fmt = v => Number(v).toLocaleString('ko-KR');
const XF = { visit: ['visitor', fmt, '방문자 리뷰'], blog: ['blog', fmt, '블로그 리뷰'], save: ['save', String, '저장수'], vol: ['volume', fmt, '월 검색량'], total: ['total', fmt, '업체수'] };
const XW = { visit: '72px', blog: '72px', save: '68px', vol: '68px', total: '58px' };
const XCOLS = Object.fromEntries(Object.entries(XF).map(([k, v]) => [k, [v[2], XW[k]]]));
const COLX = ['diff', 'visit', 'blog', 'save', 'vol', 'total'];
const allCols = () => S.menu.extra ? { ...COLS, ...XCOLS } : COLS;
const cols = () => Object.keys(allCols()).filter(c => getM('cols', S.menu.extra ? COLX : COL0).includes(c));
// 그 칸의 가장 최근 값과 읽은 날. 5위 밖인 날은 리뷰수를 못 읽어 비므로 그 전에 읽은 값을 쓴다
const xv = (r, k) => { for (let i = D.length - 1; i >= 0; i--) { const v = r.ex?.[D[i]]?.[XF[k][0]]; if (v != null) return [v, D[i]]; } return null; };
const xt = (r, d) => Object.keys(XF).map(k => { const v = r.ex?.[d]?.[XF[k][0]]; return v == null ? '' : `${XF[k][2]} ${XF[k][1](v)}`; }).filter(Boolean).join(' · ');
// 비어 있는 칸의 글자. 월 검색량은 검색광고 키가 있어야 채워지므로 키가 없을 때만 '키 필요', 키가 있는데 비었으면 값이 없는 것('-')
const KEYHINT = '순위판 폴더의 검색광고_키.txt에 검색광고 API 키 세 칸을 적으면 채워집니다';
const none = k => k === 'vol' && !S.check.volume ? '키 필요' : '-';
// 칸 이름 · 값 · (오늘 값이 아니면) 읽은 날
const xrows = r => Object.keys(XF).map(k => { const v = xv(r, k); return [XF[k][2], v ? XF[k][1](v[0]) : none(k), v && v[1] !== S.today ? md(v[1]) : '']; });
const xm = r => { const t = xrows(r).filter(([, v]) => v !== '-' && v !== '키 필요').map(([t, v]) => `${t} ${E(v)}`).join(' · '); return t ? `<span class="xm">${t}</span>` : ''; };
const xcell = (r, d) => Object.keys(XF).map(k => { const v = r.ex?.[d]?.[XF[k][0]]; return `<td class="x">${v == null ? '-' : E(XF[k][1](v))}</td>`; }).join('');

// ── 조각 ──
const bl = s => { const i = s.lastIndexOf(' '), k = i > 0 ? i : Math.ceil(s.length / 2); return `<i class="blur" style="font-style:normal">${E(s.slice(0, k))}</i>${E(s.slice(k))}`; };
const KW = r => document.body.classList.contains('cap') ? bl(r.kw) : E(r.kw);
const UR = r => `<span class="blur-u ${document.body.classList.contains('cap') ? 'blur' : ''}">${r.dev || r.area ? `<em>${E(r.dev || r.area)}</em>` : ''}${E(r.title ? r.title + ' · ' : '')}${E(r.url)}</span>`;
const rk = r => {
  const busy = S.check.busy.includes(r.id), big = r.v > 99 ? ' n3' : '', today = D[r.i] === S.today;
  const b = (c, x) => `<button class="rk ${c}" data-on="write" data-id="${r.id}" data-day="${S.today}" aria-label="${E(r.kw)} 오늘 순위 적기">${x}</button>`;
  if (busy) return '<div class="rk none">확인 중</div>';
  if (r.v === undefined) return b('none', '적기');
  if (!today) return b('old' + big, r.v ? `<span class="num">${r.v}</span><small>${md(D[r.i])}</small>` : `<span>안 보임</span><small>${md(D[r.i])}</small>`);
  return r.v === 0 ? b('none', '안 보임') : b((r.v <= 3 ? 'best' : '') + big, `<span class="num">${r.v}</span>`);
};
const cell = { diff: r => `<div class="df ${r.d[0]}">${r.d[1]}</div>`, flow: r => r.b ? spark(r.h.slice(-30), r.kw, r.id) : '<span></span>',
  best: r => `<div class="bs hide-m">${r.b ? `${r.b[0]}위<small>${md(r.b[1])}</small>` : ''}</div>`,
  first: r => `<div class="bs hide-m">${r.first ? `${r.first[1]}위<small>${md(r.first[0])}</small>` : ''}</div>`,
  reg: r => `<div class="bs hide-m">${md(r.created)}</div>` };
Object.keys(XF).forEach(k => cell[k] = r => { const v = xv(r, k); return `<div class="bs hide-m">${v ? E(XF[k][1](v[0])) + (v[1] === S.today ? '' : `<small>${md(v[1])}</small>`) : `<small${none(k) === '키 필요' ? ` title="${KEYHINT}"` : ''}>${none(k)}</small>`}</div>`; });

const basic = a => {
  const c = cols(), A = allCols(), g = `--g:30px 84px ${c.includes('diff') ? COLS.diff[1] : '0px'} minmax(0,1fr) ${c.filter(x => x !== 'diff').map(x => A[x][1]).join(' ')} 56px`;
  const rest = c.filter(x => x !== 'diff'), nf = c.includes('flow') ? '' : ' nf';  // nf: 흐름선 칸이 없으면 좁은 화면에서 칸 수를 하나 줄인다
  return `<div class="cols hd${nf}" style="${g}"><input type="checkbox" data-ch="all" aria-label="전체선택" ${a.length && a.every(r => L.sel.has(r.id)) ? 'checked' : ''}><span>순위</span><span>${c.includes('diff') ? '어제보다' : ''}</span><span>${E(S.menu.kw)}</span>${rest.map(x => `<span class="${x === 'flow' ? '' : 'hide-m'}">${A[x][0]}</span>`).join('')}<span></span></div>
<ul class="list">${a.map(r => { const [hm, hc] = (r.hi || '').split(':'); return `<li class="row" data-hi="${hm || ''}" style="${hc && HI[hc] ? `--hi:${HI[hc][0]}` : ''}"><div class="cols${nf}" style="${g}">
<input type="checkbox" data-ch="ck" data-id="${r.id}" ${L.sel.has(r.id) ? 'checked' : ''} aria-label="${E(r.kw)} 선택">${rk(r)}${c.includes('diff') ? cell.diff(r) : '<span></span>'}
<div class="kw"><strong>${KW(r)}</strong>${UR(r)}${S.menu.extra ? xm(r) : ''}${r.memo ? `<span class="memo">${E(r.memo)}</span>` : ''}<span class="dfm df ${r.d[0]}">${r.d[1]}</span></div>
${rest.map(x => cell[x](r)).join('')}
<div class="act">${L.order ? `<span class="mv"><button data-on="mv" data-id="${r.id}" data-by="-1" aria-label="위로">↑</button><button data-on="mv" data-id="${r.id}" data-by="1" aria-label="아래로">↓</button></span>` : `<button data-on="open" data-id="${r.id}" aria-expanded="${L.open.has(r.id)}">${L.open.has(r.id) ? '접기' : '자세히'}</button>`}</div></div>
${L.open.has(r.id) ? detail(r) : ''}</li>`; }).join('')}</ul>`;
};
const detail = r => {
  const n = L.more[r.id] || 30;
  return `<div class="ex"><div class="days">${Array.from({ length: n }, (_, k) => { const i = N - 1 - k, v = r.h[i], t = S.menu.extra ? xt(r, D[i]) : ''; return `<button class="${v && v <= 3 ? 't' : v ? '' : 'z'}" data-on="write" data-id="${r.id}" data-day="${D[i]}"${t ? ` title="${E(t)}"` : ''}>${md(D[i])}<b>${v === undefined ? '-' : v === 0 ? '순위 밖' : v}</b></button>`; }).join('')}</div>
<div class="exb">${n < N ? `<button data-on="more" data-id="${r.id}">이전 30일 더보기</button>` : ''}${S.check.can.includes(S.menu.id) ? `<button data-on="re" data-id="${r.id}">재검색</button>` : ''}<button data-on="fix" data-id="${r.id}">수정</button><button data-on="memo" data-id="${r.id}">메모와 강조</button><button data-on="rep" data-id="${r.id}">${inRep(r.id) ? '보고서에서 빼기' : '보고서에 담기'}</button><button class="del" data-on="del" data-id="${r.id}">삭제</button></div></div>`;
};
const cards = a => `<div class="cards">${a.map(r => `<article class="card ${r.v && r.v <= 3 ? 'best' : ''}"><div class="r">${r.v ? `<span class="num">${r.v}</span>` : `<span class="gone">${r.v === 0 ? '안 보임' : '아직'}</span>`}<span class="df ${r.d[0]}">${r.d[1]}</span></div><div class="kw"><strong>${KW(r)}</strong>${UR(r)}</div>${r.b ? spark(r.h.slice(-30), r.kw, r.id) : ''}${S.menu.extra ? `<dl class="xs">${xrows(r).map(([t, v, d]) => `<div><dt>${t}</dt><dd>${E(v)}${d ? `<small>${d}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}<div>&nbsp;</div><input type="checkbox" data-ch="ck" data-id="${r.id}" ${L.sel.has(r.id) ? 'checked' : ''} aria-label="${E(r.kw)} 선택"></article>`).join('')}</div>`;
const lists = a => `<div class="scroll"><table><thead><tr><th>${E(S.menu.kw)}</th><th>${E(S.menu.url)}</th><th>날짜</th><th>순위</th><th>오르내림</th>${S.menu.extra ? Object.values(XF).map(x => `<th>${x[2]}</th>`).join('') : ''}</tr></thead><tbody>${a.map(r => Array.from({ length: 7 }, (_, k) => { const i = N - 1 - k, v = r.h[i], p = r.h[i - 1], d = v && p ? p - v : 0; return `<tr class="${k ? '' : 'first'}"><td>${k ? '' : `<b>${KW(r)}</b>`}</td><td>${k ? '' : UR(r)}</td><td>${md(D[i])}</td><td class="n">${v === undefined ? '-' : v === 0 ? '순위 밖' : v + '위'}</td><td class="df ${d > 0 ? 'up' : d < 0 ? 'down' : 'same'}">${d > 0 ? '▲ ' + d : d < 0 ? '▼ ' + -d : ''}</td>${S.menu.extra ? xcell(r, D[i]) : ''}</tr>`; }).join('')).join('')}</tbody></table></div>`;
const chart = a => {
  const m = a.filter(r => r.b);
  if (!m.length) return '<div class="empty"><b>아직 그릴 순위가 없습니다</b>순위가 이틀치 쌓이면 선이 그려집니다</div>';
  const gain = r => (r.h.slice(-30).find(Boolean) || 0) - (r.v || 99);
  if (!m.some(r => r.id === L.pick)) L.pick = [...m].sort((x, y) => gain(y) - gain(x))[0].id;
  const p = m.find(r => r.id === L.pick), fi = p.h.slice(-30).findIndex(Boolean), f = fi < 0 ? 0 : p.h.slice(-30)[fi];
  return `<div class="chart"><h2>${KW(p)}, ${f ? `${30 - fi - 1 ? `${30 - fi - 1}일 전 ${f}위에서` : ''}` : ''} ${p.v ? `지금 ${p.v}위` : '지금은 안 보임'}</h2>${S.menu.extra ? `<p class="xl">${xrows(p).map(([t, v]) => `${t} ${E(v)}`).join(' · ')}</p>` : ''}<div class="fig"><svg id="bump" role="img" aria-label="키워드별 30일 순위"></svg></div></div>`;
};
const drawBump = () => {
  const s = $('#bump'); if (!s) return;
  const W = s.clientWidth, HH = s.clientHeight, m = page().filter(r => r.b).slice(0, 20), n = 30, l = 44, T = 20, B = 34, rt = W < 520 ? 104 : 190;
  const mx = Math.max(10, ...m.flatMap(r => r.h.slice(-n).filter(Boolean))), x = i => l + i * (W - l - rt) / (n - 1), y = v => T + Math.sqrt((v - 1) / (mx - 1)) * (HH - T - B);
  let o = '';
  [1, 3, 5, 10, 20, 30, 50, 100].filter(v => v <= mx).forEach(v => o += `<line x1="${l}" x2="${W - rt + 6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v) + 5}">${v}위</text>`);
  for (let i = 0; i < n; i += W < 520 ? 14 : 7) o += `<text x="${x(i)}" y="${HH - 6}" text-anchor="${i ? 'middle' : 'start'}">${md(D[N - n + i])}</text>`;
  const lab = m.map(r => ({ r, y: r.v ? y(r.v) : HH - B + 4 })).sort((p, q) => p.y - q.y);
  lab.forEach((q, i) => { if (i && q.y < lab[i - 1].y + 21) q.y = lab[i - 1].y + 21; });
  for (let i = lab.length - 1; i >= 0; i--) { const lim = i === lab.length - 1 ? HH - B + 6 : lab[i + 1].y - 21; lab[i].y = Math.min(lab[i].y, lim); }
  lab.sort((p, q) => (p.r.id === L.pick) - (q.r.id === L.pick)).forEach(({ r, y: ly }) => {
    let p = '', pen = false; r.h.slice(-n).forEach((v, i) => { if (!v) { if (v === 0) pen = false; return; } p += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; });
    o += `<g data-on="pick" data-id="${r.id}" class="${r.id === L.pick ? 'on' : ''}"><path d="${p}" fill="none" stroke="transparent" stroke-width="16"/><path class="ln" d="${p}" stroke-linejoin="round"/>${r.v && r.i === N - 1 ? `<circle cx="${x(n - 1)}" cy="${y(r.v)}" r="${r.id === L.pick ? 6 : 4}"/>` : ''}<text x="${W - rt + 16}" y="${ly + 5}" class="${document.body.classList.contains('cap') ? 'blur' : ''}">${r.v ? r.v + '위' : '없음'} ${E(W < 520 ? r.kw.slice(0, 6) : r.kw)}</text></g>`;
  });
  s.innerHTML = o;
};
const page = () => { const a = shown(), n = per(); L.page = Math.min(L.page, Math.max(0, Math.ceil(a.length / n) - 1)); return a.slice(L.page * n, (L.page + 1) * n); };

// ── 화면 ──
const say = () => {
  const c = S.check, can = c.can.includes(S.menu.id), all = rows.filter(inGrp), n = k => all.filter(r => r.k === k).length, u = n('올랐음'), d = n('내렸음');
  if (c.note) return E(c.note);
  if (c.left) return `${c.left}개 확인 중입니다`;
  const t = !all.length ? '' : u && d ? `${u}개 오르고 ${d}개 내렸습니다` : u ? `${u}개 올랐습니다` : d ? `${d}개 내렸습니다` : all.some(r => r.v) ? '어제와 같습니다' : '';
  const how = !can ? '아직 자동으로 읽지 못해 순위를 직접 적습니다' : !c.on ? '자동 확인이 꺼져 있습니다 <button data-on="goset">켜기</button>' : `매일 ${Math.max(9, S.menu.start)}시부터 한 번 확인합니다`;
  return [t, how].filter(Boolean).join(', ');
};
export const draw = () => {
  if (!alive) return;
  const all = rows.filter(inGrp), n = k => all.filter(r => r.k === k).length, v = getM('view', '기본형');
  $('#when').innerHTML = say();
  $('#tally').innerHTML = [['전체', all.length], ...['올랐음', '내렸음', '그대로', '안 보임', '아직'].map(k => [k, k === '그대로' ? n('그대로') + n('새로') : n(k)])].filter(([k, x]) => k !== '아직' || x).map(([k, x]) => `<button data-on="flt" data-k="${k}" aria-pressed="${L.flt === k}"><span class="num">${x}</span>${k}</button>`).join('');
  $('#views').innerHTML = ['기본형', '카드형', '리스트형', '차트형'].map(k => `<button data-on="vw" data-k="${k}" aria-pressed="${v === k}">${k}</button>`).join('');
  const cap = document.body.classList.contains('cap');
  $('#opts').innerHTML = `<button data-on="cap" aria-pressed="${cap}">캡쳐모드</button><button data-on="wm" aria-pressed="${!$('#wmk').hidden}">워터마크</button><button data-on="ord" aria-pressed="${L.order}">순서 변경</button><button data-on="cols">표시 항목</button><a href="/file/export?menu=${S.menu.id}">엑셀</a><a href="#/report">보고서 ${repIds().length}</a>`;
  if ($('#grps')) $('#grps').innerHTML = [['all', '모든 그룹', rows.length], [0, '기본 그룹', rows.filter(r => !r.grp).length], ...groups.map(g => [g.id, g.name, rows.filter(r => r.grp === g.id).length])].map(([i, t, x]) => `<button data-on="grp" data-k="${i}" aria-pressed="${String(L.grp) === String(i)}">${E(t)} ${x}</button>`).join('') + '<button class="add" data-on="newgrp">새 그룹</button>';
  if ($('#rg')) { const o = $('#rg').value; $('#rg').innerHTML = `<option value="0">기본 그룹</option>${groups.map(g => `<option value="${g.id}">${E(g.name)}</option>`).join('')}`; $('#rg').value = groups.some(g => g.id === +o) ? o : groups.some(g => g.id === +L.grp) ? L.grp : 0; }
  const a = page(), total = shown().length, pages = Math.ceil(total / per());
  $('#out').innerHTML = a.length ? { 기본형: basic, 카드형: cards, 리스트형: lists, 차트형: chart }[v](a) : rows.length ? '<div class="empty"><b>맞는 키워드가 없습니다</b>고른 조건을 바꿔 보세요</div>' : `<div class="empty"><b>등록한 키워드가 없습니다</b>위 칸에 ${E(S.menu.kw)}와 ${E(S.menu.url)}를 적고 등록을 누르면 여기에 쌓입니다</div>`;
  $('#pager').innerHTML = pages > 1 ? `<button data-on="pg" data-by="-1" ${L.page ? '' : 'disabled'}>이전</button><span>${L.page + 1} / ${pages}</span><button data-on="pg" data-by="1" ${L.page < pages - 1 ? '' : 'disabled'}>다음</button>` : '';
  ro?.disconnect(); if ($('#bump')) { ro = new ResizeObserver(drawBump); ro.observe($('#bump')); }
  drawSel();
};
const drawSel = () => {
  const s = $('#sel'), n = L.sel.size; s.hidden = !n;
  if (n) s.innerHTML = `<b>${n}개 선택</b>${S.check.can.includes(S.menu.id) ? '<button data-on="sre">재검색</button>' : ''}<a href="/file/export?menu=${S.menu.id}&ids=${[...L.sel].join(',')}">엑셀</a>${S.menu.group ? '<button data-on="sgrp">그룹 변경</button>' : ''}<button data-on="ssame">같은 키워드</button><button data-on="surl">같은 주소</button><button data-on="srep">보고서에 담기</button><button data-on="sdel">삭제</button><button data-on="soff">해제</button>`;
};
const repIds = () => S.rep || [];
const inRep = id => repIds().includes(id);
const setRep = async ids => { if (ids.length > 30) return toast('보고서에는 30건까지 담을 수 있습니다', 1); await post('report', { ids }); S.rep = ids; draw(); };

const again = async () => { await load(); draw(); };
const watch = () => { clearInterval(poll); poll = setInterval(async () => { if (!alive) return clearInterval(poll); const was = S.check.left; S.check = await api('check'); if (!S.check.left && !was) return clearInterval(poll); if (!document.querySelector('dialog[open]')) await again(); }, 2500); };

export const leaveRank = () => { alive = false; clearInterval(poll); $('#sel').hidden = true; };
export const showRank = async () => {
  const m = S.menu; L = fresh(); rows = []; groups = []; alive = true;
  $('#view').innerHTML = `<section class="field"><div class="wrap"><div class="head"><div><h1>${E(m.name)}</h1><p class="when" id="when"></p></div><div class="tally" id="tally"></div></div>
<form class="reg" id="reg" autocomplete="off">${m.dev ? '<div class="seg">' + ['PC', '모바일', '둘 다'].map((d, i) => `<button type="button" data-on="dev" data-k="${d}" aria-pressed="${!i}">${d}</button>`).join('') + '</div>' : ''}
<label>${E(m.kw)}<input id="rkw" placeholder="예: ${E(m.eg || '수입차 시승')}" maxlength="100"></label><label class="wide">${E(m.url)}<input id="ru" placeholder="${E(m.hint)}" maxlength="500"></label>${m.group ? '<label class="grp">그룹<select id="rg"></select></label>' : ''}<button>등록</button></form>
<div class="bulk"><span>${E(m.note)}</span><button data-on="bulk">한꺼번에 등록</button></div></div></section>
<main class="wrap"><div class="bar"><div class="views" id="views"></div><div class="opts" id="opts"></div><div class="find">
<select id="rgf" data-ch="range" aria-label="순위 구간">${Object.entries(RANGE).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
<select id="sf" data-ch="re" aria-label="찾을 칸"><option value="all">전체</option><option value="url">${E(m.url)}</option><option value="kw">키워드</option><option value="memo">메모</option></select><input id="sq" type="search" placeholder="찾기" aria-label="찾기">
<select data-ch="sort" aria-label="정렬">${[['', '등록순'], ['rank', '순위순'], ['kw', '키워드순'], ['url', '주소순'], ...(m.group ? [['grp', '그룹순']] : [])].map(([k, t]) => `<option value="${k}" ${getM('sort', '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
<select data-ch="per" aria-label="한 번에 볼 개수">${[20, 50, 100].map(n => `<option value="${n}" ${per() === n ? 'selected' : ''}>${n}개</option>`).join('')}</select></div></div>
${m.group ? '<div class="grps" id="grps"></div>' : ''}<div id="out"></div><div class="pager" id="pager"></div></main>`;
  let dev = 'PC';
  on({ dev: b => { dev = b.dataset.k; $$('[data-on=dev]').forEach(x => x.setAttribute('aria-pressed', x === b)); } });
  $('#sq').addEventListener('input', () => { L.page = 0; draw(); });
  $('#reg').addEventListener('submit', async e => {
    e.preventDefault();
    const kw = $('#rkw').value.trim(), url = $('#ru').value.trim();
    if (!kw || !url) { toast(!kw ? `${m.kw}를 적어 주세요` : `${m.url}를 적어 주세요`, 1); return $(!kw ? '#rkw' : '#ru').focus(); }
    const grp = +($('#rg')?.value || 0), items = (m.dev ? (dev === '둘 다' ? ['PC', '모바일'] : [dev]) : ['']).map(d => ({ kw, url, dev: d, grp }));
    const j = await post('add', { menu: m.id, items });
    if (!j.added) return toast(j.bad ? '업체 번호를 찾지 못했습니다. 업체 화면 주소창의 주소(m.place.naver.com/…/숫자)나 업체 번호를 적어 주세요' : '이미 등록된 키워드입니다', 1);
    $('#rkw').value = ''; $('#rkw').focus(); L.flt = '전체'; L.page = 0;
    await again(); dispatchEvent(new Event('sunwi:count')); watch();
    toast(j.check.queued ? '등록했습니다. 순위를 확인하고 있습니다' : '등록했습니다');
  });
  const [, rep] = await Promise.all([load(), api('report')]);
  if (!alive || S.menu !== m) return;
  S.rep = rep.report.ids || [];
  draw();
  if (S.check.left) watch();
};

// ── 누르기 ──
const kill = async ids => { await post('delete', { ids }); L.sel.clear(); await again(); dispatchEvent(new Event('sunwi:count')); toast(`${ids.length}개를 지웠습니다. 삭제 키워드에서 되살릴 수 있습니다`); };
const recheck = async ids => { const j = await post('recheck', { ids }); toast(!j.on ? '자동 확인이 꺼져 있습니다. 설정에서 켤 수 있습니다' : j.queued ? `${j.queued}개를 다시 확인합니다` : '이미 확인하고 있습니다', !j.queued); if (j.queued) { S.check = await api('check'); draw(); watch(); } };
on({
  goset: () => location.hash = '#/settings',
  flt: b => { L.flt = b.dataset.k; L.page = 0; draw(); },
  vw: b => { uiM('view', b.dataset.k); draw(); },
  grp: b => { L.grp = b.dataset.k; L.page = 0; draw(); },
  pg: b => { L.page += +b.dataset.by; draw(); $('.bar').scrollIntoView(); },
  cap: () => { document.body.classList.toggle('cap'); draw(); },
  wm: () => { const w = $('#wmk'); w.hidden = !w.hidden; const t = E(S.ui.wm || '순위판'); w.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="190"><text x="30" y="120" font-family="sans-serif" font-size="26" font-weight="700" fill="#808080" transform="rotate(-18 160 95)">${t}</text></svg>`)}")`; draw(); },
  ord: () => { L.order = !L.order; uiM('view', '기본형'); if (L.order && getM('sort', '')) { uiM('sort', ''); $('[data-ch=sort]').value = ''; } draw(); },
  open: b => { const i = +b.dataset.id; L.open.has(i) ? L.open.delete(i) : L.open.add(i); draw(); },
  more: b => { const i = +b.dataset.id; L.more[i] = (L.more[i] || 30) + 30; draw(); },
  pick: b => { L.pick = +b.dataset.id; draw(); },
  mv: async b => { const r = find(b.dataset.id), i = rows.indexOf(r), j = i + +b.dataset.by; if (!rows[j]) return; [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); $(`[data-on=mv][data-id="${r.id}"][data-by="${b.dataset.by}"]`)?.focus(); await post('order', { menu: S.menu.id, ids: rows.map(x => x.id) }); },
  re: b => recheck([+b.dataset.id]),
  del: b => { const r = find(b.dataset.id); kill([r.id]); },
  rep: b => { const i = +b.dataset.id; setRep(inRep(i) ? repIds().filter(x => x !== i) : [...repIds(), i]); },
  write: b => {
    const r = find(b.dataset.id), d = b.dataset.day, v = r.hist[d];
    dlg(`${E(r.kw)} ${md(d)} 순위`, `<label>몇 위<input id="wv" type="number" inputmode="numeric" min="1" max="1000" value="${v || ''}"></label><label class="ckl"><input type="checkbox" id="wz" ${v === 0 ? 'checked' : ''}>순위 밖</label><label class="ckl"><input type="checkbox" id="wx">이 날 순위 지우기</label>`, async () => {
      const x = $('#wx').checked, z = $('#wz').checked, n = $('#wv').value;
      if (!x && !z && !(+n > 0)) return toast('순위를 숫자로 적어 주세요', 1);
      await post('rank', { id: r.id, day: d, rank: x ? null : z ? 0 : Math.round(+n) }); await again();
    });
    $('#wv').focus(); $('#wv').select();
  },
  fix: b => { const r = find(b.dataset.id); dlg('정보 수정', `<label>${E(S.menu.kw)}<input id="dk" value="${E(r.kw)}"></label><label>${E(S.menu.url)}<input id="du" value="${E(r.url)}"></label>${S.menu.group ? `<label>그룹<select id="dg"><option value="0">기본 그룹</option>${groups.map(g => `<option value="${g.id}" ${g.id === r.grp ? 'selected' : ''}>${E(g.name)}</option>`).join('')}</select></label>` : ''}`, async () => { await post('edit', { ids: [r.id], set: { kw: $('#dk').value, url: $('#du').value, ...(S.menu.group ? { grp: +$('#dg').value } : {}) } }); again(); }); },
  memo: b => {
    const r = find(b.dataset.id); let [m, c] = (r.hi || ':').split(':'); m ||= 'bg';
    dlg('메모와 강조', `<label>메모<textarea id="dm" rows="3" maxlength="300">${E(r.memo)}</textarea></label><label>강조 모양<select id="dhm"><option value="bg" ${m === 'bg' ? 'selected' : ''}>바탕색</option><option value="bd" ${m === 'bd' ? 'selected' : ''}>테두리</option></select></label><div class="sw" id="sw"><button type="button" class="none" data-c="" aria-pressed="${!c}">강조 안 함</button>${Object.entries(HI).map(([k, [x, t]]) => `<button type="button" data-c="${k}" style="--hi:${x}" aria-label="${t}" aria-pressed="${k === c}"></button>`).join('')}</div>`, async () => { await post('edit', { ids: [r.id], set: { memo: $('#dm').value, hi: c ? $('#dhm').value + ':' + c : '' } }); again(); });
    $('#sw').onclick = e => { const x = e.target.closest('[data-c]'); if (!x) return; c = x.dataset.c; $$('#sw button').forEach(y => y.setAttribute('aria-pressed', y === x)); };
  },
  cols: () => dlg('표시 항목', `<p>${E(S.menu.name)} 기본형에 보일 칸입니다</p>` + Object.entries(allCols()).map(([k, [t]]) => `<label class="ckl"><input type="checkbox" value="${k}" ${cols().includes(k) ? 'checked' : ''}>${t}</label>`).join(''), d => { uiM('cols', $$('input:checked', d).map(i => i.value)); draw(); }),
  newgrp: () => { dlg('새 그룹', '<label>그룹 이름<input id="gn" maxlength="30"></label>', async () => { const j = await post('group', { do: 'add', menu: S.menu.id, name: $('#gn').value }); L.grp = String(j.id); again(); }, '만들기'); $('#gn').focus(); },
  bulk: () => {
    dlg('한꺼번에 등록', `<p>엑셀에서 두 칸을 복사해 붙여 넣으세요. 한 줄에 하나씩, ${E(S.menu.kw)} 다음에 탭이나 쉼표, 그다음 ${E(S.menu.url)}입니다</p><label>붙여 넣기<textarea id="bt" rows="7" placeholder="수입차 시승	hanbit.example"></textarea></label><label>엑셀 파일로 등록 (<a href="/file/template?menu=${S.menu.id}">빈 양식 받기</a>)<input type="file" id="bf" accept=".xlsx"></label>`, async () => {
      const f = $('#bf').files[0], t = $('#bt').value.trim();
      if (!f && !t) return toast('붙여 넣거나 파일을 골라 주세요', 1);
      const grp = +(L.grp === 'all' ? 0 : L.grp);
      const j = f ? await up('import', { menu: S.menu.id }, f) : await post('add', { menu: S.menu.id, items: t.split('\n').map(x => { const i = x.search(/[\t,]/); return i < 0 ? { kw: x, url: '' } : { kw: x.slice(0, i), url: x.slice(i + 1), grp }; }) });
      await again(); dispatchEvent(new Event('sunwi:count')); watch();
      toast(`${j.added}개 등록했습니다${j.same ? `, 이미 있는 것 ${j.same}개` : ''}${j.empty ? `, 빠진 칸이 있어 건너뛴 것 ${j.empty}개` : ''}${j.bad ? `, 업체 번호를 못 찾아 건너뛴 것 ${j.bad}개` : ''}`, !j.added);
    }, '등록');
  },
  soff: () => { L.sel.clear(); draw(); },
  sre: () => recheck([...L.sel]),
  sdel: () => kill([...L.sel]),
  srep: async () => { const ids = [...new Set([...repIds(), ...L.sel])], n = L.sel.size; if (ids.length <= 30) L.sel.clear(); await setRep(ids); if (ids.length <= 30) toast(`${n}건을 보고서에 담았습니다`); },
  ssame: () => { const k = new Set([...L.sel].map(i => find(i)?.kw)); rows.forEach(r => k.has(r.kw) && L.sel.add(r.id)); draw(); },
  surl: () => { const k = new Set([...L.sel].map(i => find(i)?.url)); rows.forEach(r => k.has(r.url) && L.sel.add(r.id)); draw(); },
  sgrp: () => dlg('그룹 변경', `<label>옮길 그룹<select id="dg"><option value="0">기본 그룹</option>${groups.map(g => `<option value="${g.id}">${E(g.name)}</option>`).join('')}</select></label>`, async () => { await post('edit', { ids: [...L.sel], set: { grp: +$('#dg').value } }); L.sel.clear(); again(); }, '옮기기'),
});
onCh({
  ck: b => { const i = +b.dataset.id; b.checked ? L.sel.add(i) : L.sel.delete(i); draw(); $(`[data-ch=ck][data-id="${i}"]`)?.focus(); },
  all: b => { page().forEach(r => b.checked ? L.sel.add(r.id) : L.sel.delete(r.id)); draw(); },
  range: b => { L.range = b.value; L.page = 0; draw(); },
  sort: b => { uiM('sort', b.value); draw(); },
  per: b => { uiM('per', +b.value); L.page = 0; draw(); },
  re: () => draw(),
});
document.addEventListener('pointermove', e => {
  const s = e.target.closest?.('[data-sp]'), t = $('#tip');
  const r = s && alive && find(s.dataset.sp);
  if (!r) { t.hidden = true; return; }
  const q = s.getBoundingClientRect(), i = Math.max(0, Math.min(29, Math.round((e.clientX - q.left) / q.width * 29))), v = r.h[N - 30 + i];
  t.textContent = `${md(D[N - 30 + i])}  ${v ? v + '위' : v === 0 ? '안 보임' : '안 본 날'}`; t.style.left = e.clientX + 'px'; t.style.top = q.top + 'px'; t.hidden = false;
});
