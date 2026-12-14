// 뼈대: 옆 메뉴, 배너, 화면 바꾸기
import { $, $$, E, S, api, post, on, ui } from './core.js';
import { showRank, leaveRank } from './rank.js';
import { TOOLS } from './tools.js';
import { MY } from './my.js';

const PIN0 = ['power', 'main', 'website', 'blog'];
const pins = () => (S.ui.pins || PIN0).filter(i => S.menus[i]);

const item = m => `<li class="${m.kind === 'later' ? 'later' : ''} ${S.menu?.id === m.id ? 'here' : ''} ${pins().includes(m.id) ? 'dup' : ''}"><a href="#/${m.id}" ${S.menu?.id === m.id ? 'aria-current="page"' : ''}>${E(m.name)}${S.counts[m.id] ? `<small>${S.counts[m.id]}</small>` : ''}</a><button class="pin" data-on="pin" data-id="${m.id}" aria-pressed="${pins().includes(m.id)}" aria-label="${E(m.name)} 자주 쓰는 것에 ${pins().includes(m.id) ? '서 빼기' : '넣기'}">${pins().includes(m.id) ? '★' : '☆'}</button></li>`;

export const nav = () => {
  const q = $('#mq').value.trim(), open = S.ui.open || { '네이버 순위': 1, '내 관리': 1, '도구': 1 };
  if (q) {
    const hit = Object.values(S.menus).filter(m => m.name.replace(/\s/g, '').includes(q.replace(/\s/g, '')));
    $('#nav').innerHTML = `<ul>${hit.map(item).join('') || '<li><a>그런 메뉴가 없습니다</a></li>'}</ul>`;
    return;
  }
  const P = pins().map(i => S.menus[i]);
  $('#nav').innerHTML = (P.length ? `<details open><summary>자주 쓰는 것</summary><ul>${P.map(item).join('')}</ul></details>` : '') +
    S.sections.map(s => `<details data-sec="${s.name}" ${open[s.name] || s.menus.some(m => m.id === S.menu?.id && !pins().includes(m.id)) ? 'open' : ''}><summary>${s.name}<span>${s.menus.length}</span></summary><ul>${s.menus.map(item).join('')}</ul></details>`).join('');
  $$('#nav details[data-sec]').forEach(d => d.addEventListener('toggle', () => { const o = { ...(S.ui.open || open) }; if (d.open) o[d.dataset.sec] = 1; else delete o[d.dataset.sec]; if (JSON.stringify(o) !== JSON.stringify(S.ui.open)) ui('open', o); }));
};
$('#mq').addEventListener('input', nav);

// 배너
let turn;
export const ads = list => {
  S.banners = list;
  const of = s => list.filter(b => b.slot === s);
  const box = b => { const t = b.link ? 'a' : 'div'; return `<${t} class="kan" ${b.link ? `href="${E(b.link)}" target="_blank" rel="noopener sponsored" data-on="ad" data-id="${b.id}"` : ''}>${b.img ? `<img src="pic/${encodeURIComponent(b.img)}" alt="${E(b.text)}">` : `<span>${E(b.text)}</span>`}<i>광고</i></${t}>`; };
  for (const [s, el] of [['top', '#kan-top'], ['wide', '#kan-wide']]) { $(el).hidden = !of(s).length; $(el).innerHTML = of(s).map(box).join(''); }
  const T = of('text'), fold = S.ui.adfold;
  $('#kan-text').hidden = !T.length;
  $('#kan-text').innerHTML = `<h2><span>광고</span><button data-on="adfold" aria-expanded="${!fold}">${fold ? '펼치기' : '접기'}</button></h2>${fold ? '' : `<ul>${T.map(b => `<li>${b.link ? `<a href="${E(b.link)}" target="_blank" rel="noopener sponsored" data-on="ad" data-id="${b.id}">${E(b.text)}</a>` : `<span>${E(b.text)}</span>`}</li>`).join('')}</ul>`}`;
  clearInterval(turn);
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) turn = setInterval(() => { const t = $('#kan-top'); if (!t.hidden && t.scrollWidth > t.clientWidth + 8 && !t.matches(':hover')) t.scrollTo({ left: t.scrollLeft + t.clientWidth * 1.5 > t.scrollWidth ? 0 : t.scrollLeft + t.clientWidth, behavior: 'smooth' }); }, 4000);
};

on({
  side: () => $('#side').classList.toggle('open'),
  pin: b => { const p = pins(), i = b.dataset.id; ui('pins', p.includes(i) ? p.filter(x => x !== i) : [...p, i]); nav(); },
  ad: b => { post('hit', { id: +b.dataset.id, kind: 'click' }); },
  adfold: () => { ui('adfold', !S.ui.adfold); ads(S.banners); },
});

const soon = m => {
  $('#view').innerHTML = `<main class="wrap soon"><h1>${E(m.name)}</h1><p>아직 준비 중입니다. ${E(m.why)}</p></main>`;
};

const go = () => {
  const id = location.hash.slice(2) || pins()[0] || 'power', m = S.menus[id] || S.menus.power;
  leaveRank();
  S.menu = m;
  document.title = `${m.name} - 순위판`;
  $('#side').classList.remove('open');
  nav();
  scrollTo(0, 0);
  $('#kan-wide').hidden = m.kind === 'my' || !$('#kan-wide').innerHTML;
  if (m.kind === 'rank') showRank();
  else if (m.kind === 'later') soon(m);
  else (TOOLS[m.id] || MY[m.id])($('#view'));
};

export const theme = () => { const t = S.ui.theme; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };

const b = await api('boot');
Object.assign(S, b);
for (const s of S.sections) for (const m of s.menus) S.menus[m.id] = m;
theme();
ads(S.banners);
S.banners.forEach(x => post('hit', { id: x.id, kind: 'view' }));
addEventListener('hashchange', go);
addEventListener('sunwi:ads', async () => ads((await api('boot')).banners));
addEventListener('sunwi:count', async () => { S.counts = (await api('boot')).counts; nav(); });
addEventListener('sunwi:theme', theme);
go();
