// 도구 세 개. 전부 이 컴퓨터 안에서만 돈다
import { $, $$, E, on, onCh, toast, save } from './core.js';

// ── 이미지 크기 줄이기 ──
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = u => { let c = ~0; for (const b of u) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
export const zip = files => { // [{name, data:Uint8Array}] 를 한 파일로 묶기(누르지 않고 담기만)
  const te = new TextEncoder(), out = [], dir = []; let at = 0;
  for (const f of files) {
    const n = te.encode(f.name), head = (sig, extra) => { const b = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const w = (v, s) => { s === 2 ? b.setUint16(p, v, 1) : b.setUint32(p, v, 1); p += s; }; w(sig, 4); if (extra) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x21, 2); w(crc(f.data), 4); w(f.data.length, 4); w(f.data.length, 4); w(n.length, 2); w(0, 2); if (extra) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(at, 4); } return new Uint8Array(b.buffer); };
    dir.push(head(0x02014b50, 1), n);
    const h = head(0x04034b50); out.push(h, n, f.data); at += h.length + n.length + f.data.length;
  }
  const dl = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, 1); e.setUint16(8, files.length, 1); e.setUint16(10, files.length, 1); e.setUint32(12, dl, 1); e.setUint32(16, at, 1);
  return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
};
// 원본 JPEG의 촬영 정보(EXIF) 조각을 찾아 새 파일에 옮긴다
const exif = u => { if (u[0] !== 255 || u[1] !== 216) return null; let i = 2; while (i + 4 < u.length && u[i] === 255) { const l = u[i + 2] * 256 + u[i + 3]; if (u[i + 1] === 0xE1 && String.fromCharCode(...u.slice(i + 4, i + 8)) === 'Exif') return u.slice(i, i + 2 + l); if (u[i + 1] === 0xDA) break; i += 2 + l; } return null; };
const noTurn = seg => { // 그림은 이미 바로 세웠으니 방향 값만 1로
  const s = seg.slice(), o = 10, le = s[o] === 0x49, g = (p, n) => { let v = 0; for (let k = 0; k < n; k++) v += s[o + p + (le ? k : n - 1 - k)] * 2 ** (8 * k); return v; };
  try { const d = g(4, 4), n = g(d, 2); for (let k = 0; k < n; k++) { const p = d + 2 + 12 * k; if (g(p, 2) === 0x0112) { s[o + p + 8 + (le ? 0 : 1)] = 1; s[o + p + 8 + (le ? 1 : 0)] = 0; } } } catch { /* 못 읽으면 그대로 */ }
  return s;
};
const shrink = async (f, w, q) => {
  const bm = await createImageBitmap(f), k = Math.min(1, w / bm.width), c = document.createElement('canvas');
  c.width = Math.round(bm.width * k); c.height = Math.max(1, Math.round(bm.height * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bm, 0, 0, c.width, c.height); bm.close();
  let d = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', q))).arrayBuffer());
  const ex = exif(new Uint8Array(await f.arrayBuffer()));
  if (ex) { const s = noTurn(ex), m = new Uint8Array(d.length + s.length); m.set(d.slice(0, 2)); m.set(s, 2); m.set(d.slice(2), 2 + s.length); d = m; }
  return { name: f.name.replace(/\.\w+$/, '') + '.jpg', data: d, size: `${c.width} × ${c.height}`, was: f.size };
};
const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB';
let made = [];
const resize = v => {
  made = [];
  v.innerHTML = `<main class="wrap plain"><h1>이미지 크기 줄이기</h1><p>그림은 이 컴퓨터 안에서만 바뀌고 어디로도 올라가지 않습니다. 결과는 JPG이고, 촬영 정보는 그대로 남습니다</p>
<div class="line"><label>가로 크기 (px)<input id="iw" type="number" min="16" max="8000" value="900"></label><label>품질 (%)<input id="iq" type="number" min="1" max="100" value="85"></label></div><br>
<div class="drop" id="drop"><button class="ok" data-on="pickimg">그림 고르기</button><p style="margin:10px 0 0">여러 장을 끌어다 놓아도 됩니다</p><input type="file" id="if" accept="image/*" multiple hidden></div><div id="imgs"></div></main>`;
  const run = async fs => {
    fs = [...fs].filter(f => f.type.startsWith('image/')); if (!fs.length) return toast('그림 파일을 골라 주세요', 1);
    const w = +$('#iw').value, q = +$('#iq').value / 100; if (!(w >= 16 && q > 0 && q <= 1)) return toast('가로 크기와 품질을 다시 확인해 주세요', 1);
    made = []; let bad = 0; const used = {};
    for (const [i, f] of fs.entries()) {
      $('#imgs').innerHTML = `<p>${fs.length}장 중 ${i + 1}장째 줄이는 중입니다</p>`;
      try { const m = await shrink(f, w, q); const n = used[m.name] = (used[m.name] || 0) + 1; if (n > 1) m.name = m.name.replace('.jpg', ` (${n}).jpg`); made.push(m); } catch { bad++; }
      if (!$('#imgs')) return;
    }
    $('#imgs').innerHTML = `<div class="line"><b>${made.length}장 줄였습니다${bad ? `, 열 수 없는 파일 ${bad}개` : ''}</b>${made.length > 1 ? '<button class="ok fix" data-on="zipimg">한 파일로 모두 받기</button>' : ''}</div><div class="scroll"><table><thead><tr><th>파일</th><th>크기</th><th>용량</th><th></th></tr></thead><tbody>${made.map((m, i) => `<tr><td>${E(m.name)}</td><td>${m.size}</td><td>${kb(m.was)}에서 ${kb(m.data.length)}</td><td><button class="txt" data-on="oneimg" data-i="${i}">받기</button></td></tr>`).join('')}</tbody></table></div>`;
    if (made.length === 1) save(new Blob([made[0].data], { type: 'image/jpeg' }), made[0].name);
  };
  $('#if').onchange = e => { run(e.target.files); };
  const d = $('#drop');
  d.ondragover = e => { e.preventDefault(); d.classList.add('on'); }; d.ondragleave = () => d.classList.remove('on');
  d.ondrop = e => { e.preventDefault(); d.classList.remove('on'); run(e.dataTransfer.files); };
};
on({ pickimg: () => { $('#if').value = ''; $('#if').click(); }, oneimg: b => save(new Blob([made[b.dataset.i].data], { type: 'image/jpeg' }), made[b.dataset.i].name), zipimg: () => save(zip(made), '줄인 그림.zip') });

// ── 글자수 세기 ──
export const counts = t => { const te = new TextEncoder(), one = s => [[...s].length, te.encode(s).length]; const b = t.replace(/\s/g, ''); return [one(t), one(b), one(b.replace(/[^\p{L}\p{N}]/gu, ''))]; };
const count = v => {
  v.innerHTML = `<main class="wrap plain"><h1>글자수 세기</h1><p>적는 대로 바로 셉니다. 한글은 한 글자가 3바이트입니다</p><div class="big" id="cts"></div><textarea id="ct" rows="14" aria-label="글"></textarea></main>`;
  const f = () => { $('#cts').innerHTML = counts($('#ct').value).map(([n, b], i) => `<div><span class="num">${n.toLocaleString()}</span>${['쓴 그대로', '띄어쓰기 빼고', '띄어쓰기와 기호 빼고'][i]}, ${b.toLocaleString()}바이트</div>`).join(''); };
  $('#ct').oninput = f; f(); $('#ct').focus();
};

// ── 키워드 조합기 ──
const perms = (a, n) => n ? a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)], n - 1).map(p => [x, ...p])) : [[]];
const PATS = [2, 3, 4].flatMap(n => perms([1, 2, 3, 4], n)).map(p => p.join('+'));
export const combine = (boxes, pats, sep) => { // boxes: 칸마다 낱말 목록
  const out = new Set();
  for (const p of pats) {
    let acc = [[]];
    for (const i of p.split('+')) { acc = acc.flatMap(a => boxes[i - 1].map(w => [...a, w])); if (acc.length > 200000) return null; }
    for (const a of acc) if (a.length) out.add(sep === '#' ? a.map(w => '#' + w.replace(/\s/g, '')).join(' ') : a.join(sep));
    if (out.size > 200000) return null;
  }
  return [...out];
};
const combineView = v => {
  v.innerHTML = `<main class="wrap plain"><h1>키워드 조합기</h1><p>칸마다 한 줄에 하나씩, 100개까지 적습니다. 적은 칸끼리만 섞습니다</p>
<div class="four">${[1, 2, 3, 4].map(i => `<label>${i}번 칸<textarea id="k${i}" rows="8" placeholder="${['하남\n미사', '수입차\n전기차', '시승\n가격', ''][i - 1]}"></textarea></label>`).join('')}</div>
<div class="line" style="margin-bottom:10px"><label class="fix" style="flex:0 1 200px">사이에 넣을 것<select id="ks"><option value=" ">띄어쓰기</option><option value="">없음</option><option value="_">_</option><option value="-">-</option><option value="/">/</option><option value="#">#해시태그</option></select></label><label class="ckl fix"><input type="checkbox" data-ch="kall">모든 순서 고르기</label></div>
<div class="pats">${PATS.map(p => `<label class="ckl"><input type="checkbox" class="kp" value="${p}" ${p === '1+2' || p === '1+2+3' ? 'checked' : ''}>${p}</label>`).join('')}</div>
<div class="line"><button class="ok fix" data-on="kgo">조합하기</button><span id="kn"></span></div><br>
<label>결과<textarea id="ko" rows="12" readonly></textarea></label><div class="line"><button class="txt" data-on="kcopy">복사</button><button class="txt" data-on="kdown">글 파일로 받기</button><button class="txt" data-on="kclr">비우기</button></div></main>`;
};
on({
  kgo: () => {
    const box = [1, 2, 3, 4].map(i => [...new Set($('#k' + i).value.split('\n').map(x => x.trim()).filter(Boolean))]);
    if (box.some(b => b.length > 100)) return toast('한 칸에 100개까지 적을 수 있습니다', 1);
    const p = $$('.kp:checked').map(x => x.value); if (!p.length) return toast('섞을 순서를 하나 이상 골라 주세요', 1);
    const r = combine(box, p, $('#ks').value);
    if (!r) return toast('결과가 20만 개를 넘습니다. 순서를 줄여 주세요', 1);
    $('#ko').value = r.join('\n'); $('#kn').textContent = r.length ? `${r.length.toLocaleString()}개 나왔습니다` : '고른 순서에 쓰는 칸이 비어 있습니다';
  },
  kcopy: async () => { const t = $('#ko').value; if (!t) return toast('먼저 조합하기를 눌러 주세요', 1); await navigator.clipboard.writeText(t); toast('복사했습니다'); },
  kdown: () => { const t = $('#ko').value; if (!t) return toast('먼저 조합하기를 눌러 주세요', 1); save(new Blob(['﻿' + t.replace(/\n/g, '\r\n')], { type: 'text/plain' }), '키워드 조합.txt'); },
  kclr: () => { $('#ko').value = ''; $('#kn').textContent = ''; },
});
onCh({ kall: b => $$('.kp').forEach(x => x.checked = b.checked) });

export const TOOLS = { resize, count, combine: combineView };
