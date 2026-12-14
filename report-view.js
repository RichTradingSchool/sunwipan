// 보고서 알맹이. 순위판 안에서도, 파일로 뽑을 때도 같은 것을 쓴다
import { E, days, md, spark } from './core.js';

const now = r => { const k = Object.keys(r.hist).sort(); const d = k.at(-1), p = k.at(-2); return { v: d ? r.hist[d] : undefined, p: p ? r.hist[p] : undefined }; };
const mv = ({ v, p }) => v > 0 && p > 0 && p !== v ? (p > v ? ['up', '▲ ' + (p - v)] : ['down', '▼ ' + (v - p)]) : v > 0 && p === 0 ? ['up', '다시 잡힘'] : v === 0 && p > 0 ? ['down', '사라짐'] : ['same', v > 0 ? '그대로' : ''];
const say = v => v === undefined ? '-' : v === 0 ? '순위 밖' : v + '위';

export const summary = rows => { const s = rows.map(r => ({ ...now(r) })), c = f => s.filter(f).length; return [['전체', rows.length], ['10위 안', c(x => x.v > 0 && x.v <= 10)], ['오름', c(x => mv(x)[0] === 'up')], ['내림', c(x => mv(x)[0] === 'down')]]; };

export const html = (rows, R, menus) => {
  let D = days(R.days); const any = D.findIndex(d => rows.some(r => r.hist[d] !== undefined)); if (any > 0) D = D.slice(any);
  const gs = new Map(); rows.forEach(r => { const k = R.by === 'url' ? r.url : r.kw; gs.set(k, [...(gs.get(k) || []), r]); });
  rows = [...gs.values()].flat(); // 같은 키워드(업체)끼리 나란히
  const flat = R.look === 'card' || gs.size === rows.length; // 카드는 한 판에 다 놓고, 표와 차트만 묶어서 나눈다
  const name = r => (flat ? E(R.by === 'url' ? r.kw : r.url) + ' · ' : '') + `${E(menus[r.menu].name)}${r.dev ? ' ' + E(r.dev) : ''}`, label = r => (R.by === 'url') !== flat ? E(r.kw) : E(r.url), hs = r => D.map(d => r.hist[d]);
  const line = r => D.length > 1 ? spark(hs(r), r.kw) : '';
  const card = r => { const n = now(r), [c, t] = mv(n); return `<article class="card ${n.v > 0 && n.v <= 3 ? 'best' : ''}"><div class="r">${n.v > 0 ? `<span class="num">${n.v}</span>` : `<span class="gone">${say(n.v)}</span>`}<span class="df ${c}">${t}</span></div><div class="kw"><strong>${label(r)}</strong><span>${name(r)}</span></div>${line(r)}</article>`; };
  const table = l => `<div class="scroll"><table><thead><tr><th></th><th>메뉴</th>${D.slice(-14).map(d => `<th>${md(d)}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr><td><b>${label(r)}</b></td><td>${name(r)}</td>${D.slice(-14).map(d => `<td>${say(r.hist[d])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const chart = r => { const n = now(r); return `<div class="rline"><div class="kw"><strong>${label(r)}</strong><span>${name(r)}</span></div>${line(r)}<b>${say(n.v)}</b></div>`; };
  const body = l => R.look === 'table' ? table(l) : R.look === 'chart' ? l.map(chart).join('') : `<div class="cards">${l.map(card).join('')}</div>`;
  return `<div class="rhead"><div><h2>${E(R.title)}</h2><p>${D.length ? `${md(D[0])}부터 ${md(D.at(-1))}까지` : ''}</p></div><div class="tally">${summary(rows).map(([k, n]) => `<div><span class="num">${n}</span>${k}</div>`).join('')}</div></div>${R.memo ? `<p class="rmemo">${E(R.memo)}</p>` : ''}${flat ? `<section class="rgrp">${body(rows)}</section>` : [...gs].map(([k, l]) => `<section class="rgrp"><h3>${E(k)}</h3>${body(l)}</section>`).join('')}`;
};
