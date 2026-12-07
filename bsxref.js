/* © 2026 태광베어링 · 볼나사 호환 찾기 · 무단 복제·배포·자동 수집 금지 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => (v == null || v === '' ? '—' : String(+v === +v ? +v : v));
  const KEY = 'bsx-mode';
  let mode = 'lm';
  try { mode = localStorage.getItem(KEY) || 'lm'; } catch (e) {}
  let DATA = null, loading = null;
  const st = { q: '', d: '', ph: '', D: '', D1: '', PCD: '', L1: '', comp: null };

  const SER = {
    SBN: '고속형', SBK: '고속형', BIF: '예압형 너트', DIK: '예압형 너트', DK: '정밀 볼나사',
    BNFN: '더블 너트', BNF: '싱글 너트', BNT: '각형 너트', BLK: '대리드', WHF: '대리드', WGF: '대리드',
    MDK: '미니어처', MBF: '미니어처', DIR: '회전 너트', BLR: '회전 너트'
  };

  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (loading) return loading;
    loading = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'bsdata.js';
      s.onload = () => { DATA = window.BS_XREF; prep(); ok(DATA); };
      s.onerror = () => no(new Error('bsdata.js'));
      document.head.appendChild(s);
    });
    return loading;
  }
  const nk = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function prep() {
    DATA.thk.forEach(r => { r.br = 'THK'; r.k = nk(r.m); });
    (DATA.comp || []).forEach(r => {
      r.k = nk(r.m); r.k2 = nk(r.br + r.m);
      const c = /-\d+(?:\.\d+)?([A-Z]\d)/.exec(r.m); r.cc = c ? c[1] : '';
    });
    DATA.ds = [...new Set(DATA.thk.map(r => r.d))].sort((a, b) => a - b);
  }

  /* ── 매칭: 축경·리드가 같은 THK 너트를 장착 치수 차이 순으로 ── */
  const DIMS = [['D', '너트 외경 D'], ['D1', '플랜지경 D1'], ['PCD', '볼트 PCD'], ['L1', '너트 전장 L1']];
  const ALL = [...DIMS, ['X', '볼트구멍']];
  const W = { D: 3, PCD: 3, X: 2, D1: 1, L1: 0.3 };
  const TOL = { L1: 5, D1: 1 };
  const same = (k, a, b) => Math.abs(a - b) <= (k === 'L1' ? 5 : 0.01);
  function match(t, lim = 12) {
    const pool = DATA.thk.filter(r => r.d === +t.d && r.Ph === +t.Ph);
    const sc = r => {
      let s = 0, n = 0, diff = [], miss = [];
      ALL.forEach(([k]) => {
        if (t[k] == null || t[k] === '') return;
        if (r[k] == null) { if (k !== 'X') { miss.push(k); s += 50; } return; }
        const dv = Math.abs(r[k] - t[k]); n++;
        s += dv * W[k];
        if (!same(k, r[k], +t[k])) diff.push(k);
      });
      return { r, s, n, diff, miss };
    };
    return pool.map(sc).sort((a, b) => a.s - b.s || (b.r.Ca || 0) - (a.r.Ca || 0)).slice(0, lim);
  }
  function grade(m, t) {
    const given = DIMS.filter(([k]) => t[k] != null && t[k] !== '').length;
    if (!given) return '';
    if (m.miss.some(k => k === 'D' || k === 'PCD')) return '<span class="xg b">치수 확인</span>';
    const crit = m.diff.filter(k => k === 'D' || k === 'PCD' || k === 'X');
    if (crit.length) return '<span class="xg b">조건부</span>';
    const minor = m.diff.filter(k => k === 'D1' || k === 'L1');
    const d1 = t.D1 != null && t.D1 !== '' && m.r.D1 != null ? Math.abs(m.r.D1 - t.D1) : 0;
    if (!minor.length || (minor.length === 1 && minor[0] === 'D1' && d1 <= 1)) return '<span class="xg a">장착 치수 동일</span>';
    return '<span class="xg a" style="opacity:.8">볼트 위치 동일</span>';
  }
  const pct = (a, b) => (a && b ? Math.round((a / b - 1) * 100) : null);

  /* ── 화면 ── */
  function panel() {
    return `<div class="panel" id="bsx-p">
  <h2>호환 찾기 <span class="hint" style="font-weight:400">타사 볼나사 → THK · 축경·리드 기준</span></h2>
  <div class="cguide"><div><span>이럴 때</span><p>고객이 HIWIN·PMI·NSK·구로다 볼나사의 THK 대체품을 물을 때, 또는 축경·리드·너트 치수만 알 때</p></div>
  <div><span>넣을 값</span><p>타사 형번을 넣거나, 아래 <b>치수로 찾기</b>에 축경·리드(필수)와 아는 너트 치수를 넣으세요.</p></div>
  <div><span>결과 보는 법</span><p><span class="xg a">장착 치수 동일</span> 너트 외경·PCD·볼트구멍이 같고 플랜지경 차이 1mm 이내. <span class="xg a" style="opacity:.8">볼트 위치 동일</span> 외경·PCD·볼트는 같고 플랜지경·전장이 다름. <span class="xg b">조건부</span> 외경·PCD·볼트 중 다른 것이 있음. 다른 칸은 노랗게 표시됩니다.</p></div></div>
  <div class="fld wide"><label for="bsx-q">타사 형번</label><input id="bsx-q" value="${esc(st.q)}" placeholder="예: R25-5T4-FSI, 25-05B2-FSVW, SFT2505-5, GR2505DS" autocomplete="off" spellcheck="false"></div>
  <div id="bsx-qout" style="margin-top:8px">${qout()}</div>
  <h3 style="margin:16px 0 8px;font-size:14px">치수로 찾기</h3>
  <div class="form">
    <div class="fld"><label for="bsx-d">축경 d (mm)</label><select id="bsx-d"><option value="">선택</option>${DATA.ds.map(v => `<option ${+st.d === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="fld"><label for="bsx-ph">리드 Ph (mm)</label><select id="bsx-ph">${phOpts()}</select></div>
    ${DIMS.map(([k, l]) => `<div class="fld"><label for="bsx-${k}">${l} <span class="hint">(선택)</span></label><input id="bsx-${k}" inputmode="decimal" value="${esc(st[k])}" placeholder="mm"></div>`).join('')}
  </div>
  <div id="bsx-out" style="margin-top:12px">${out()}</div>
  <ul class="xnote">
    <li>볼나사는 <b>축과 너트를 세트로</b> 교체하는 기준입니다. 타사 축에 THK 너트(또는 반대)는 볼·홈 형상이 달라 섞어 쓸 수 없습니다.</li>
    <li>정밀도 등급(C3·C5·C7), 예압, 축 끝 가공, 씰·윤활은 별도로 확인하세요. 너트 전장이 달라지면 스트로크·간섭을 확인하세요.</li>
    <li>숫자는 THK·HIWIN·PMI·NSK·구로다 카탈로그에서 자동으로 뽑은 값입니다(하중은 kN으로 환산). 고객 회신 전 <b>원본 카탈로그</b>로 확인하세요.</li>
  </ul></div>`;
  }
  function phOpts() {
    if (!st.d) return '<option value="">축경 먼저</option>';
    const ps = [...new Set(DATA.thk.filter(r => r.d === +st.d).map(r => r.Ph))].sort((a, b) => a - b);
    if (st.ph && !ps.includes(+st.ph)) st.ph = '';
    return `<option value="">선택</option>` + ps.map(v => `<option ${+st.ph === v ? 'selected' : ''}>${v}</option>`).join('');
  }
  function parseQ(q) {
    let up = String(q || '').toUpperCase().replace(/\s+/g, ' ').trim();
    const br = (/\b(HIWIN|PMI|NSK|KURODA|구로다)\b/.exec(up) || [])[1];
    up = up.replace(/\b(HIWIN|PMI|NSK|KURODA)\b|구로다/, ' ').replace(/(^|[^A-Z0-9])1?R(?=\d)/, '$1');
    const ty = ((/([A-Z]{2,6}) ?\d{3,5}/.exec(up) || [])[1]) || (up.match(/[A-Z]{3,5}/g) || [])[0] || '';
    let d = null, l = null, cc = '';
    let m = /[A-Z]{2,6} ?(\d{4,5})(?:-|$|\s)/.exec(up);           // NSK: SFT2505-5, DFFT2004-5
    if (m) { d = +m[1].slice(0, -2); l = +m[1].slice(-2); }
    else if ((m = /(\d{1,3})-(\d{1,2}(?:\.\d+)?)([A-Z]\d)?/.exec(up))) { d = +m[1]; l = +m[2]; cc = m[3] || ''; }
    else if ((m = /(\d{3,5})/.exec(up))) { d = +m[1].slice(0, -2); l = +m[1].slice(-2); }
    return { br, ty, d, l, cc };
  }
  function qout() {
    if (!nk(st.q)) return '';
    const comp = DATA.comp || [];
    const q = parseQ(st.q);
    if (q.d == null) return `<div class="note">축경과 리드가 들어간 형번을 넣어 주세요. 예: R25-5T4-FSI(HIWIN), 25-05B2-FSVW(PMI), SFT2505-5(NSK), GR2505DS(구로다)</div>`;
    let hits = comp.filter(r => r.d === q.d && r.Ph === q.l && (!q.br || r.br === q.br) &&
      (!q.ty || r.ty.startsWith(q.ty) || q.ty.startsWith(r.ty)));
    if (q.ty && hits.some(r => r.ty === q.ty)) hits = hits.filter(r => r.ty === q.ty);
    if (q.cc && hits.some(r => r.cc === q.cc)) hits = hits.filter(r => r.cc === q.cc);
    const nq = nk(st.q).replace(/^(HIWIN|PMI|NSK|KURODA)/, '').replace(/^1?R(?=\d)/, '');
    if (nq.length >= 6 && hits.some(r => r.k.startsWith(nq) || nq.startsWith(r.k))) hits = hits.filter(r => r.k.startsWith(nq) || nq.startsWith(r.k));
    const single = r => (/^(F|O|S)S|^SF|^PF/.test(r.ty) ? 0 : 1);
    hits.sort((a, b) => (b.k === nq) - (a.k === nq) || (a.rolled || 0) - (b.rolled || 0) || single(a) - single(b) || a.br.localeCompare(b.br) || a.ty.localeCompare(b.ty));
    if (!hits.length) return `<div class="note">「${esc(st.q)}」에 맞는 타사 형번이 없습니다. HIWIN · PMI · NSK · 구로다 볼나사를 다룹니다. 형식 기호 없이 축경·리드만 넣어 보거나, 아래 <b>치수로 찾기</b>를 쓰세요.</div>`;
    const more = hits.length > 6 ? `<div class="hint" style="margin:6px 0 10px">맞는 타사 형번 ${hits.length}개 중 6개만 보여 줍니다. 형식 기호(FSI·FSV·DFFT 등)까지 넣으면 좁혀집니다.</div>` : '';
    return more + hits.slice(0, 6).map(c => {
      const t = { d: c.d, Ph: c.Ph, D: c.D, D1: c.D1, PCD: c.PCD, L1: c.L1, X: c.X };
      const info = [c.circ ? '권수 ' + c.circ : '', c.rolled ? '전조' : '', '카탈로그 ' + c.pg + '쪽'].filter(Boolean).join(' · ');
      return `<div class="ans" style="margin-bottom:10px"><div class="ans-h"><strong>${esc(c.br)} ${esc(c.m)}</strong><span>축경 ${fmt(c.d)} · 리드 ${fmt(c.Ph)} · ${esc(info)}</span></div>${table(match(t, 6), t, c)}</div>`;
    }).join('');
  }
  function out() {
    if (!st.d || !st.ph) return '<div class="hint">축경과 리드를 고르면 THK 후보가 나옵니다.</div>';
    const t = { d: st.d, Ph: st.ph, D: st.D, D1: st.D1, PCD: st.PCD, L1: st.L1 };
    const ms = match(t, 20);
    if (!ms.length) return '<div class="note">이 축경·리드 조합의 THK 너트가 데이터에 없습니다.</div>';
    return `<div class="ans"><div class="ans-h"><strong>THK 후보 ${ms.length}개</strong><span>축경 ${st.d} · 리드 ${st.ph}</span></div>${table(ms, t, null)}</div>`;
  }
  function table(ms, t, c) {
    if (!ms.length) return '<div class="note" style="margin:10px">축경·리드가 같은 THK 너트가 없습니다.</div>';
    const cell = (r, k) => {
      const want = t[k];
      const bad = want != null && want !== '' && r[k] != null && Math.abs(r[k] - want) > (k === 'L1' ? 5 : 0.01);
      return `<td class="${bad ? 'xd' : ''}">${fmt(r[k])}</td>`;
    };
    const head = `<tr><th>THK 형번</th><th>판정</th><th>너트 외경 D</th><th>플랜지경 D1</th><th>PCD</th><th>전장 L1</th><th>H</th><th>볼트구멍</th><th>Ca kN</th><th>C0a kN</th><th>원본</th></tr>`;
    const cr = c ? `<tr class="hd"><td class="tx">${esc(c.br)} ${esc(c.m)}</td><td class="tx">기준</td><td>${fmt(c.D)}</td><td>${fmt(c.D1)}</td><td>${fmt(c.PCD)}</td><td>${fmt(c.L1)}</td><td>${fmt(c.H)}</td><td class="tx">${c.X != null ? 'Ø' + fmt(c.X) : '—'}</td><td>${fmt(c.Ca)}</td><td>${fmt(c.C0a)}</td><td></td></tr>` : '';
    const rows = ms.map(m => {
      const r = m.r, p = c ? pct(r.Ca, c.Ca) : null;
      return `<tr><td class="tx"><button type="button" class="chip mono" data-bsx-open="${esc(r.m)}" title="검색에서 열기">${esc(r.m)}</button><div class="hint">${esc(SER[r.s] || r.s)}${r.circ ? ' · ' + esc(r.circ) : ''}</div></td>
      <td class="tx">${grade(m, t) || '—'}</td>${cell(r, 'D')}${cell(r, 'D1')}${cell(r, 'PCD')}${cell(r, 'L1')}<td>${fmt(r.H)}</td><td class="tx ${t.X != null && t.X !== '' && r.X != null && !same('X', r.X, +t.X) ? 'xd' : ''}">${esc(r.bolt || '—')}</td>
      <td>${fmt(r.Ca)}${p != null && Math.abs(p) >= 10 ? ` <span class="xpct">${p > 0 ? '+' : ''}${p}%</span>` : ''}</td><td>${fmt(r.C0a)}</td>
      <td class="tx">${r.pdf ? `<a href="원본쪽/${encodeURIComponent(r.pdf)}" target="_blank" rel="noopener">PDF</a>` : ''}</td></tr>`;
    }).join('');
    return `<div class="tw"><table class="st xt"><thead>${head}</thead><tbody>${cr}${rows}</tbody></table></div>`;
  }

  /* ── 탭 안에 'LM가이드 | 볼나사' 전환 넣기 ── */
  function sw() {
    return `<div id="bsx-sw" class="tabs" role="tablist" style="margin:0 0 12px;width:max-content">
      <button type="button" data-bsx-mode="lm" class="${mode === 'lm' ? 'on' : ''}">LM가이드</button>
      <button type="button" data-bsx-mode="bs" class="${mode === 'bs' ? 'on' : ''}">볼나사</button></div>`;
  }
  let busy = false;
  function apply() {
    const x = $('#xref');
    if (!x || busy) return;
    busy = true;
    try {
      if (!$('#bsx-sw')) x.insertAdjacentHTML('afterbegin', sw());
      [...x.children].forEach(el => {
        if (el.id === 'bsx-sw') return;
        if (el.id === 'bsx-p') { el.hidden = mode !== 'bs'; return; }
        el.hidden = mode === 'bs';
      });
      $('#bsx-sw').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.bsxMode === mode));
      if (mode === 'bs' && !$('#bsx-p')) {
        x.insertAdjacentHTML('beforeend', '<div class="panel" id="bsx-p">볼나사 자료를 불러오는 중…</div>');
        load().then(() => { const p = $('#bsx-p'); if (p) { busy = true; p.outerHTML = panel(); busy = false; } })
          .catch(() => { const p = $('#bsx-p'); if (p) p.textContent = 'bsdata.js 파일을 찾지 못했습니다.'; });
      }
    } finally { busy = false; }
  }
  function rerender(part) {
    busy = true;
    if (part === 'q') $('#bsx-qout').innerHTML = qout();
    else { $('#bsx-ph').innerHTML = phOpts(); $('#bsx-out').innerHTML = out(); }
    busy = false;
  }

  document.addEventListener('click', e => {
    const m = e.target.closest('[data-bsx-mode]');
    if (m) { mode = m.dataset.bsxMode; try { localStorage.setItem(KEY, mode); } catch (_) {} apply(); return; }
    const o = e.target.closest('[data-bsx-open]');
    if (o) {
      const q = $('#q'), ts = $('#t-search');
      if (q && ts) { ts.click(); q.value = o.dataset.bsxOpen.split('-')[0].replace(/\s+/g, ''); q.dispatchEvent(new Event('input', { bubbles: true })); window.scrollTo({ top: 0 }); }
    }
  });
  let tq = null;
  document.addEventListener('input', e => {
    const id = e.target.id || '';
    if (id === 'bsx-q') { st.q = e.target.value; clearTimeout(tq); tq = setTimeout(() => rerender('q'), 250); }
    else if (/^bsx-(D|D1|PCD|L1)$/.test(id)) { st[id.slice(4)] = e.target.value.trim(); clearTimeout(tq); tq = setTimeout(() => rerender('o'), 250); }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'bsx-d') { st.d = e.target.value; rerender('o'); }
    if (e.target.id === 'bsx-ph') { st.ph = e.target.value; rerender('o'); }
  });

  const start = () => {
    const x = $('#xref');
    if (!x) return;
    new MutationObserver(() => { if (!busy) apply(); }).observe(x, { childList: true });
    if (x.children.length) apply();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
