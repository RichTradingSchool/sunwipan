// 내 관리: 그룹, 보고서, 삭제 키워드, 배너, 설정
import { $, $$, E, S, api, post, up, on, onCh, dlg, toast, ui, days, md } from './core.js';
import { html as reportHtml, summary } from './report-view.js';

// ── 그룹 관리 ──
let gmenu = '';
const groups = async v => {
  const G = (await api('groups')).groups, ms = Object.values(S.menus).filter(m => m.group);
  const list = G.filter(g => !gmenu || g.menu === gmenu);
  v.innerHTML = `<main class="wrap plain"><h1>그룹 관리</h1><p>키워드를 묶어 봅니다. 그룹을 지우면 안에 있던 키워드는 기본 그룹으로 옮겨집니다</p>
<form class="line" id="gf"><label>메뉴<select id="gm">${ms.map(m => `<option value="${m.id}" ${m.id === gmenu ? 'selected' : ''}>${E(m.name)}</option>`).join('')}</select></label><label>그룹 이름<input id="gn" maxlength="30"></label><label>메모<input id="gx" maxlength="300"></label><button class="ok fix">만들기</button></form><br>
<div class="line"><label style="flex:0 1 220px">볼 메뉴<select data-ch="gmenu"><option value="">전체</option>${ms.map(m => `<option value="${m.id}" ${m.id === gmenu ? 'selected' : ''}>${E(m.name)}</option>`).join('')}</select></label></div>
${list.length ? `<div class="scroll"><table><thead><tr><th>메뉴</th><th>그룹</th><th>메모</th><th>키워드</th><th></th></tr></thead><tbody>${list.map(g => `<tr><td>${E(S.menus[g.menu].name)}</td><td><b>${E(g.name)}</b></td><td>${E(g.memo)}</td><td class="n">${g.n}</td><td><span class="line"><a href="#/${g.menu}">보기</a><button data-on="gedit" data-id="${g.id}">수정</button>${gmenu ? `<button data-on="gmv" data-id="${g.id}" data-by="-1" aria-label="위로">↑</button><button data-on="gmv" data-id="${g.id}" data-by="1" aria-label="아래로">↓</button>` : ''}<button data-on="gdel" data-id="${g.id}">삭제</button></span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>만든 그룹이 없습니다</b>메뉴를 고르고 이름을 적어 만들 수 있습니다</div>'}</main>`;
  $('#gf').onsubmit = async e => { e.preventDefault(); if (!$('#gn').value.trim()) return toast('그룹 이름을 적어 주세요', 1); await post('group', { do: 'add', menu: $('#gm').value, name: $('#gn').value, memo: $('#gx').value }); groups(v); };
  on({
    gedit: b => { const g = G.find(x => x.id === +b.dataset.id); dlg('그룹 수정', `<label>그룹 이름<input id="en" maxlength="30" value="${E(g.name)}"></label><label>메모<input id="ex" value="${E(g.memo)}"></label>`, async () => { await post('group', { do: 'edit', id: g.id, name: $('#en').value, memo: $('#ex').value }); groups(v); }); },
    gdel: b => { const g = G.find(x => x.id === +b.dataset.id); dlg('그룹 삭제', `<p>${E(g.name)} 그룹을 지웁니다. 키워드 ${g.n}개는 기본 그룹으로 옮겨집니다</p>`, async () => { await post('group', { do: 'delete', id: g.id }); groups(v); }, '지우기'); },
    gmv: async b => { const ids = list.map(g => g.id), i = ids.indexOf(+b.dataset.id), j = i + +b.dataset.by; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; await post('group', { do: 'order', ids }); groups(v); },
  });
  onCh({ gmenu: b => { gmenu = b.value; groups(v); } });
};

// ── 보고서 ──
const report = async v => {
  const j = await api('report'), R = { title: '순위 보고서', by: 'kw', days: 14, look: 'card', memo: '', ...j.report };
  S.today = j.today;
  const put = async o => { Object.assign(R, o); await post('report', R); show(); };
  const show = () => {
    const rows = R.ids.map(i => j.rows.find(r => r.id === i)).filter(Boolean);
    $('#rp').innerHTML = reportHtml(rows, R, S.menus);
    $('#rn').textContent = `${rows.length}건 담겼습니다 (30건까지)`;
  };
  const seg = (k, o) => `<label>${{ by: '묶는 기준', days: '기간', look: '모양' }[k]}<select data-ch="rset" data-k="${k}">${o.map(([a, t]) => `<option value="${a}" ${String(R[k]) === String(a) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  v.innerHTML = j.rows.length ? `<main class="wrap plain"><h1>보고서</h1><p id="rn"></p><div class="line"><label style="flex-grow:2">제목<input data-ch="rset" data-k="title" maxlength="100" value="${E(R.title)}"></label>${seg('by', [['kw', '키워드'], ['url', '업체']])}${seg('days', [7, 14, 30, 60, 90].map(n => [n, n + '일']))}${seg('look', [['card', '카드'], ['table', '표'], ['chart', '차트']])}</div><br><label>메모<textarea data-ch="rset" data-k="memo" rows="2" maxlength="500">${E(R.memo)}</textarea></label>
<div class="line"><button class="ok fix" data-on="rfile" data-k="pdf">PDF로 받기</button><button class="ok fix" data-on="rfile" data-k="png">그림으로 받기</button><button class="no fix" data-on="redit">담은 것 고치기</button></div><br><div id="rp" class="report"></div></main>`
    : `<main class="wrap plain"><h1>보고서</h1><div class="empty"><b>담긴 키워드가 없습니다</b>순위표에서 줄을 고른 뒤 보고서에 담기를 누르면 여기에 모입니다</div></main>`;
  if (j.rows.length) show();
  onCh({ rset: b => put({ [b.dataset.k]: b.dataset.k === 'days' ? +b.value : b.value }) });
  on({
    rfile: async b => { if (b.dataset.busy) return; b.dataset.busy = 1; const t = b.textContent; b.textContent = '만드는 중'; try { const r = await fetch('/file/report?kind=' + b.dataset.k); if (!r.ok) throw 0; const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `${R.title || '순위 보고서'} ${S.today}.${b.dataset.k}`; a.click(); } catch { toast('보고서 파일을 만들지 못했습니다', 1); } b.textContent = t; delete b.dataset.busy; },
    redit: () => dlg('담은 것 고치기', R.ids.map(i => j.rows.find(r => r.id === i)).filter(Boolean).map(r => `<label class="ckl"><input type="checkbox" value="${r.id}" checked>${E(S.menus[r.menu].name)} ${E(r.kw)}</label>`).join('') + '<p>체크를 끄면 보고서에서 빠집니다</p>', async d => { await post('report', { ids: $$('input:checked', d).map(i => +i.value) }); report(v); }),
  });
};

// ── 삭제 키워드 ──
const trash = async v => {
  const T = (await api('trash')).rows;
  v.innerHTML = `<main class="wrap plain"><h1>삭제 키워드</h1><p>지운 키워드는 석 달 동안 여기 남아 있고, 순위와 함께 되살릴 수 있습니다</p>${T.length ? `<div class="line"><button class="ok fix" data-on="tback">고른 것 되살리기</button><button class="no fix" data-on="tkill">완전히 지우기</button></div><div class="scroll"><table><thead><tr><th></th><th>메뉴</th><th>키워드</th><th>주소</th><th>지운 날</th></tr></thead><tbody>${T.map(r => `<tr><td><input type="checkbox" class="tk" value="${r.id}" aria-label="${E(r.kw)} 고르기"></td><td>${E(S.menus[r.menu]?.name)}${r.dev ? ' ' + E(r.dev) : ''}</td><td><b>${E(r.kw)}</b></td><td>${E(r.url)}</td><td>${md(r.deleted)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>지운 키워드가 없습니다</b></div>'}</main>`;
  on({ tback: async () => { const ids = $$('.tk:checked').map(x => +x.value); if (!ids.length) return toast('되살릴 키워드를 골라 주세요', 1); await post('restore', { ids }); dispatchEvent(new Event('sunwi:count')); toast(`${ids.length}개를 되살렸습니다`); trash(v); },
    tkill: () => { const ids = $$('.tk:checked').map(x => +x.value); if (!ids.length) return toast('지울 키워드를 골라 주세요', 1); dlg('완전히 지우기', `<p>키워드 ${ids.length}개와 그동안의 순위를 지웁니다. 다시 되살릴 수 없습니다</p>`, async () => { await post('purge', { ids }); toast(`${ids.length}개를 완전히 지웠습니다`); trash(v); }, '지우기'); } });
};

// ── 배너 관리 ──
const SLOT = { top: ['위쪽 배너', '화면 맨 위 가로 세 칸입니다. 그림은 가로 1080 세로 360이 알맞습니다'], wide: ['아래쪽 긴 배너', '순위표 아래 한 칸입니다. 그림은 가로 2400 세로 300이 알맞습니다'], text: ['옆 메뉴 글 광고', '메뉴 아래 여섯 줄까지입니다. 그림 없이 글만 나옵니다'] };
const banners = async v => {
  const j = await api('banners'); let B = j.banners, dirty = false;
  const row = (b, i) => `<div class="bn ${b.on ? '' : 'off'}">${b.slot === 'text' ? `<div class="pic">${E(b.text) || '글이 비어 있습니다'}</div>` : `<button class="pic" data-on="bpic" data-i="${i}">${b.img ? `<img src="pic/${encodeURIComponent(b.img)}" alt="">` : '그림 넣기'}</button>`}
<div><div class="line"><label style="flex-grow:2">${b.slot === 'text' ? '보일 글' : '그림 설명'}<input data-ch="bset" data-i="${i}" data-k="text" maxlength="60" value="${E(b.text)}"></label><label style="flex-grow:2">누르면 갈 주소<input data-ch="bset" data-i="${i}" data-k="link" placeholder="https://" value="${E(b.link)}"></label></div><br><div class="line"><label>시작<input type="date" data-ch="bset" data-i="${i}" data-k="start" value="${b.start}"></label><label>끝<input type="date" data-ch="bset" data-i="${i}" data-k="until" value="${b.until}"></label><label class="ckl fix"><input type="checkbox" data-ch="bset" data-i="${i}" data-k="on" ${b.on ? 'checked' : ''}>보이기</label><span class="stat">본 횟수 ${b.views || 0} · 누른 횟수 ${b.clicks || 0}</span><button class="txt" data-on="bmv" data-i="${i}" data-by="-1" aria-label="위로">↑</button><button class="txt" data-on="bmv" data-i="${i}" data-by="1" aria-label="아래로">↓</button>${b.slot === 'text' ? '' : `<button class="txt" data-on="bpic" data-i="${i}">그림 바꾸기</button>`}<button class="txt" data-on="bdel" data-i="${i}">빼기</button></div></div></div>`;
  const show = () => {
    v.innerHTML = `<main class="wrap plain"><h1>배너 관리</h1><p>지금 들어 있는 배너는 자리를 보여 주려고 지어낸 것입니다. 그림과 주소만 바꾸면 진짜 광고가 됩니다. 날짜를 비우면 계속 나오고, 끝나는 날이 지나면 저절로 빠집니다</p><div class="line"><button class="ok fix" data-on="bsave" ${dirty ? '' : 'disabled'}>저장</button></div>
${Object.entries(SLOT).map(([s, [t, d]]) => { const my = B.map((b, i) => [b, i]).filter(([b]) => b.slot === s); return `<section class="slot"><h2>${t}</h2><p>${d}</p>${my.map(([b, i]) => row(b, i)).join('')}<div class="line" style="padding-block:10px"><button class="txt" data-on="badd" data-k="${s}">배너 더하기</button>${my.filter(([b]) => b.on).length > j.slots[s] ? `<span class="stat">${j.slots[s]}칸까지만 보입니다</span>` : ''}</div></section>`; }).join('')}<input type="file" id="bfile" accept="image/png,image/jpeg,image/webp,image/gif" hidden></main>`;
  };
  const touch = re => { dirty = true; if (re) { const y = scrollY; show(); scrollTo(0, y); } else $('[data-on=bsave]').disabled = false; };
  show();
  onCh({ bset: b => { const x = B[b.dataset.i]; x[b.dataset.k] = b.type === 'checkbox' ? b.checked : b.value; touch(false); } });
  on({
    badd: b => { B.push({ slot: b.dataset.k, img: '', text: '', link: '', start: '', until: '', on: true }); touch(1); },
    bdel: b => { B.splice(b.dataset.i, 1); touch(1); },
    bmv: b => { const i = +b.dataset.i, s = B[i].slot, by = +b.dataset.by; let k = i + by; while (B[k] && B[k].slot !== s) k += by; if (!B[k]) return; [B[i], B[k]] = [B[k], B[i]]; touch(1); },
    bpic: b => { const f = $('#bfile'); f.value = ''; f.onchange = async () => { if (!f.files[0]) return; B[b.dataset.i].img = (await up('banner', null, f.files[0])).img; touch(1); }; f.click(); },
    bsave: async () => { B = (await post('banners', { banners: B })).banners; dirty = false; show(); dispatchEvent(new Event('sunwi:ads')); toast('배너를 저장했습니다'); },
  });
};

// ── 설정 ──
const settings = async v => {
  const c = await api('check');
  const vol = c.demo ? '구경용 화면의 월 검색량 숫자는 지어낸 것입니다. 실제 순위판에서는 검색광고 키가 있어야 채워집니다'
    : c.volume ? '검색광고 키가 있어 자동 확인 때 함께 채웁니다. 처음이라면 순위판 폴더의 <b>검색광고 키 확인.bat</b>을 더블클릭해 키가 맞는지 한 번 확인해 보세요'
    : '검색광고 키가 아직 없어 비워 둡니다. 순위판 폴더의 <b>검색광고_키.txt</b>를 메모장으로 열어 세 칸(고객번호·액세스라이선스·비밀키)을 적고 저장하면 됩니다. 순위판을 다시 켤 필요는 없고, 키는 이 컴퓨터에서 네이버 검색광고로만 보내집니다. 맞게 적었는지는 <b>검색광고 키 확인.bat</b>을 더블클릭하면 한 번만 확인해 주며, 자동 확인을 켜지 않아도 됩니다';
  v.innerHTML = `<main class="wrap plain" style="max-width:820px"><h1>설정</h1>
<section class="slot"><h2>매일 자동 확인</h2><p>파워링크, 통검 노출, 블로그·카페·지식인·인플루언서·클립, 플레이스(통합검색 안 1~5위) 순위를 하루 한 번 대신 봅니다. 네이버 검색은 자동 접속을 하지 말라고 안내하고 있어 막힐 수 있고, 막히면 저절로 꺼집니다${c.note ? `<br><b>${E(c.note)}</b>` : ''}</p><label class="ckl"><input type="checkbox" data-ch="auto" ${c.on ? 'checked' : ''}>자동 확인 켜기</label></section>
<section class="slot"><h2>월 검색량</h2><p>플레이스 순위의 월 검색량은 네이버 검색광고 API로 읽습니다. ${vol}</p></section>
<section class="slot"><h2>워터마크 글자</h2><p>캡쳐할 때 뒤에 옅게 깔리는 글자입니다</p><label><input data-ch="wmt" maxlength="30" value="${E(S.ui.wm || '순위판')}" aria-label="워터마크 글자"></label></section>
<section class="slot"><h2>화면 밝기</h2><label><select data-ch="theme" aria-label="화면 밝기">${[['', '컴퓨터 설정대로'], ['light', '밝게'], ['dark', '어둡게']].map(([k, t]) => `<option value="${k}" ${(S.ui.theme || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></section></main>`;
  onCh({
    auto: async b => { const r = await post('auto', { on: b.checked }); toast(r.on ? '자동 확인을 켰습니다' : '자동 확인을 껐습니다'); },
    wmt: async b => { await ui('wm', b.value.trim() || '순위판'); toast('저장했습니다'); },
    theme: async b => { await ui('theme', b.value); dispatchEvent(new Event('sunwi:theme')); },
  });
};

export const MY = { groups, report, trash, banners, settings };
