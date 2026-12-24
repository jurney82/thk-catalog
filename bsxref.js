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
  const CARDS = [];   // 내보내기용: 화면에 그린 비교 카드 {title, t, c, ms}
  const st = { q: '', d: '', ph: '', D: '', D1: '', PCD: '', L1: '', comp: null };

  const SER = {
    SBN: '고속형', SBK: '고속형', BIF: '예압형 너트', DIK: '예압형 너트', DK: '정밀 볼나사',
    BNFN: '더블 너트', BNF: '싱글 너트', BNT: '각형 너트', BLK: '대리드', WHF: '대리드', WGF: '대리드',
    MDK: '미니어처', MBF: '미니어처', DIR: '회전 너트', BLR: '회전 너트', BNKI: '수입 BNK · 축단 완성품'
  };

  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (loading) return loading;
    loading = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'bsdata.js?v=66f2146a';
      s.onload = () => { DATA = window.BS_XREF; prep(); ok(DATA); };
      s.onerror = () => no(new Error('bsdata.js'));
      document.head.appendChild(s);
    });
    return loading;
  }
  const nk = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function prep() {
    (DATA.bnki || []).forEach(r => { if (r.D && !DATA.thk.some(x => nk(x.m) === nk(r.m))) DATA.thk.push({ ...r, s: 'BNKI', pdf: r.src }); });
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
  <div class="cguide"><div><span>이럴 때</span><p>고객이 HIWIN·PMI·NSK·구로다·두기텍 볼나사의 THK 대체품을 물을 때, 또는 축경·리드·너트 치수만 알 때</p></div>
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
    <li>숫자는 THK·HIWIN·PMI·NSK·구로다·두기텍 카탈로그에서 자동으로 뽑은 값입니다(하중은 kN으로 환산). 고객 회신 전 <b>원본 카탈로그</b>로 확인하세요.</li>
  </ul>${symTable()}</div>`;
  }
  function phOpts() {
    if (!st.d) return '<option value="">축경 먼저</option>';
    const ps = [...new Set(DATA.thk.filter(r => r.d === +st.d).map(r => r.Ph))].sort((a, b) => a - b);
    if (st.ph && !ps.includes(+st.ph)) st.ph = '';
    return `<option value="">선택</option>` + ps.map(v => `<option ${+st.ph === v ? 'selected' : ''}>${v}</option>`).join('');
  }
  function parseQ(q) {
    let up = String(q || '').toUpperCase().replace(/\s+/g, ' ').trim();
    let br = (/\b(HIWIN|PMI|NSK|KURODA)\b/.exec(up) || [])[1];
    if (/구로다/.test(up)) br = 'KURODA';
    if (/두기텍|\bDUKI\b|\bTBI\b/.test(up)) br = '두기텍';
    up = up.replace(/\b(HIWIN|PMI|NSK|KURODA|DUKI|TBI)\b|구로다|두기텍/g, ' ').replace(/(^|[^A-Z0-9])1?R(?=\d)/, '$1');
    const ty = ((/([A-Z]{2,6}) ?\d{3,5}/.exec(up) || [])[1]) || (up.match(/[A-Z]{3,5}/g) || [])[0] || '';
    let d = null, l = null, cc = '';
    let m = /[A-Z]{2,6} ?(\d{4,5})(?:-|$|\s)/.exec(up);           // NSK: SFT2505-5, DFFT2004-5
    if (m) { d = +m[1].slice(0, -2); l = +m[1].slice(-2); }
    else if ((m = /(\d{1,3})-(\d{1,2}(?:\.\d+)?)([A-Z]\d)?/.exec(up))) { d = +m[1]; l = +m[2]; cc = m[3] || ''; }
    else if ((m = /(\d{3,5})/.exec(up))) { d = +m[1].slice(0, -2); l = +m[1].slice(-2); }
    return { br, ty, d, l, cc };
  }
  function qout() {
    CARDS.length = 0;
    if (!nk(st.q)) return '';
    const comp = DATA.comp || [];
    const q = parseQ(st.q);
    if (q.d == null) return `<div class="note">축경과 리드가 들어간 형번을 넣어 주세요. 예: R25-5T4-FSI(HIWIN), 25-05B2-FSVW(PMI), SFT2505-5(NSK), GR2505DS(구로다), SFDR2505D(두기텍)</div>`;
    let hits = comp.filter(r => r.d === q.d && r.Ph === q.l && (!q.br || r.br === q.br) &&
      (!q.ty || r.ty.startsWith(q.ty) || q.ty.startsWith(r.ty)));
    if (q.ty && hits.some(r => r.ty === q.ty)) hits = hits.filter(r => r.ty === q.ty);
    if (q.cc && hits.some(r => r.cc === q.cc)) hits = hits.filter(r => r.cc === q.cc);
    const nq = nk(st.q).replace(/^(HIWIN|PMI|NSK|KURODA|DUKI|TBI|구로다|두기텍)/, '').replace(/^1?R(?=\d)/, '');
    if (nq.length >= 6 && hits.some(r => r.k.startsWith(nq) || nq.startsWith(r.k))) hits = hits.filter(r => r.k.startsWith(nq) || nq.startsWith(r.k));
    const single = r => (/^(F|O|S)S|^SF|^PF/.test(r.ty) ? 0 : 1);
    hits.sort((a, b) => (b.k === nq) - (a.k === nq) || (a.rolled || 0) - (b.rolled || 0) || single(a) - single(b) || a.br.localeCompare(b.br) || a.ty.localeCompare(b.ty));
    if (!hits.length) return `<div class="note">「${esc(st.q)}」에 맞는 타사 형번이 없습니다. HIWIN · PMI · NSK · 구로다 · 두기텍(TBI) 볼나사를 다룹니다. 형식 기호 없이 축경·리드만 넣어 보거나, 아래 <b>치수로 찾기</b>를 쓰세요.</div>`;
    const more = hits.length > 6 ? `<div class="hint" style="margin:6px 0 10px">맞는 타사 형번 ${hits.length}개 중 6개만 보여 줍니다. 형식 기호(FSI·FSV·DFFT 등)까지 넣으면 좁혀집니다.</div>` : '';
    return more + hits.slice(0, 6).map(c => {
      const t = { d: c.d, Ph: c.Ph, D: c.D, D1: c.D1, PCD: c.PCD, L1: c.L1, X: c.X };
      const info = [c.circ ? '권수 ' + c.circ : '', c.rolled ? '전조' : '', '카탈로그 ' + c.pg + '쪽'].filter(Boolean).join(' · ');
      const ms = match(t, 6);
      const id = CARDS.push({ title: `${c.br} ${c.m} → THK`, t, c, ms }) - 1;
      return `<div class="ans" style="margin-bottom:10px"><div class="ans-h"><strong>${esc(c.br)} ${esc(c.m)}</strong><span>축경 ${fmt(c.d)} · 리드 ${fmt(c.Ph)} · ${esc(info)}</span></div>${bnkBox(t)}${table(ms, t, c)}${expBar(id)}</div>`;
    }).join('');
  }
  function out() {
    if (!st.d || !st.ph) return '<div class="hint">축경과 리드를 고르면 THK 후보가 나옵니다.</div>';
    const t = { d: st.d, Ph: st.ph, D: st.D, D1: st.D1, PCD: st.PCD, L1: st.L1 };
    const ms = match(t, 20);
    if (!ms.length) return '<div class="note">이 축경·리드 조합의 THK 너트가 데이터에 없습니다.</div>';
    const id = CARDS.push({ title: `축경 ${st.d} · 리드 ${st.ph} THK 후보`, t, c: null, ms: ms.slice(0, 6) }) - 1;
    return `<div class="ans"><div class="ans-h"><strong>THK 후보 ${ms.length}개</strong><span>축경 ${st.d} · 리드 ${st.ph}</span></div>${bnkBox(t)}${table(ms, t, null)}${expBar(id)}</div>`;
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
      return `<tr><td class="tx"><button type="button" class="chip mono" data-bsx-open="${esc(r.m)}" title="검색에서 열기">${esc(r.m)}</button><div class="hint">${esc(SER[r.s] || r.s)}${r.circ ? ' · ' + esc(r.circ) : ''}</div><button type="button" class="bsx-mini" data-bsx-calc="${esc(r.m)}" title="이 형번으로 볼나사 정격수명 계산기 열기">수명 계산 →</button></td>
      <td class="tx">${grade(m, t) || '—'}</td>${cell(r, 'D')}${cell(r, 'D1')}${cell(r, 'PCD')}${cell(r, 'L1')}<td>${fmt(r.H)}</td><td class="tx ${t.X != null && t.X !== '' && r.X != null && !same('X', r.X, +t.X) ? 'xd' : ''}">${esc(r.bolt || '—')}</td>
      <td>${fmt(r.Ca)}${p != null && Math.abs(p) >= 10 ? ` <span class="xpct">${p > 0 ? '+' : ''}${p}%</span>` : ''}</td><td>${fmt(r.C0a)}</td>
      <td class="tx">${r.pdf ? `<a href="원본쪽/${encodeURIComponent(r.pdf)}" target="_blank" rel="noopener">PDF</a>` : ''}</td></tr>`;
    }).join('');
    return `<div class="tw"><table class="st xt"><thead>${head}</thead><tbody>${cr}${rows}</tbody></table></div>`;
  }

  /* ── 삼익THK 국산 BNK-K 재고품 ── */
  function bnkBox(t) {
    const pick = arr => (arr || []).filter(r => r.d === +t.d && r.Ph === +t.Ph);
    const K = pick(DATA.bnk), I = pick(DATA.bnki);
    if (!K.length && !I.length) return '';
    const dim = (r, k) => {
      const bad = t[k] != null && t[k] !== '' && r[k] != null && !same(k, r[k], +t[k]);
      return `<b class="${bad ? 'bsx-bad' : ''}">${fmt(r[k])}</b>`;
    };
    const one = r => {
      const kinds = Object.entries(r.stk || {}).map(([k, arr]) =>
        `<div class="bsx-stk"><span class="bsx-k">${esc(k)} <span class="hint">스트로크(축 길이)</span></span>${arr.map(([len, st2, code]) =>
          `<button type="button" class="chip mono bsx-code" data-bsx-copy="${esc(code)}" title="${esc(code)} — 누르면 형번 복사">${st2}<span class="hint">(${len})</span></button>`).join('')}</div>`).join('');
      return `<div class="bsx-bnk-r"><div><b class="mono">${esc(r.m)}</b> <span class="hint">너트 외경 ${dim(r, 'D')} · 플랜지 ${dim(r, 'D1')} · PCD ${dim(r, 'PCD')}${r.X != null ? ' · 볼트 Ø' + fmt(r.X) : ''} · Ca ${fmt(r.Ca)} kN · <a href="원본쪽/${encodeURIComponent(r.src)}" target="_blank" rel="noopener">PDF</a></span></div>${kinds || '<div class="hint">재고 길이 정보 없음 — 원본 PDF 확인</div>'}</div>`;
    };
    let h = '<div class="bsx-bnk">';
    if (K.length) h += `<div class="bsx-bnk-h"><span class="bsx-rec">재고 추천</span> 국산 · 삼익THK BNK-K형 <span class="hint">축 끝 가공까지 된 표준품 · 납기 빠름</span></div>` + K.map(one).join('');
    if (I.length) h += `<div class="bsx-bnk-h" style="margin-top:${K.length ? 10 : 0}px">수입 · THK BNK 축단 완성품 <span class="hint">일본산 표준품</span></div>` + I.map(one).join('');
    return h + `<div class="hint" style="margin-top:4px">스트로크를 누르면 주문용 형번이 복사됩니다 (기본: G2 클리어런스 · Ct7 / C7급). C5·C3급이 필요하면 원본 PDF의 G0·GT 형번을 쓰세요. 빨간 숫자는 넣은 값과 다른 치수입니다.</div></div>`;
  }

  /* ── 비교표 내보내기: 이미지 · PDF(인쇄) · 공유 ── */
  function expBar(id) {
    return `<div class="bsx-exp"><button type="button" data-bsx-exp="img" data-id="${id}">비교표 이미지 저장</button><button type="button" data-bsx-exp="share" data-id="${id}">카톡·메일로 공유</button><button type="button" data-bsx-exp="pdf" data-id="${id}">PDF·인쇄</button></div>`;
  }
  const COLS = [['형번', r => r.m], ['판정', r => r._g || ''], ['너트 외경', r => fmt(r.D)], ['플랜지경', r => fmt(r.D1)], ['PCD', r => fmt(r.PCD)], ['전장', r => fmt(r.L1)], ['볼트구멍', r => r.X != null ? 'Ø' + fmt(r.X) : '—'], ['Ca kN', r => fmt(r.Ca)], ['C0a kN', r => fmt(r.C0a)]];
  function cardRows(cd) {
    const rows = [];
    if (cd.c) rows.push({ ...cd.c, m: `${cd.c.br} ${cd.c.m}`, _g: '기준(타사)', _ref: 1 });
    cd.ms.forEach(m => rows.push({ ...m.r, m: 'THK ' + m.r.m, _g: (grade(m, cd.t) || '').replace(/<[^>]+>/g, '') || '—', _diff: m.diff }));
    return rows;
  }
  function drawCard(cd) {
    const rows = cardRows(cd), sc = 2, pad = 24, rh = 34, top = 92;
    const widths = [230, 110, 80, 80, 70, 70, 80, 70, 70];
    const W = widths.reduce((a, b) => a + b, 0) + pad * 2, H = top + rh * (rows.length + 1) + 70;
    const cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
    const g = cv.getContext('2d'); g.scale(sc, sc);
    const F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#5BA4E6'; g.fillRect(0, 0, W, 6);
    g.fillStyle = '#16324f'; g.font = `700 20px ${F}`; g.fillText('볼나사 호환 비교표', pad, 40);
    g.fillStyle = '#334'; g.font = `500 14px ${F}`; g.fillText(cd.title, pad, 66);
    g.textAlign = 'right'; g.fillStyle = '#667'; g.font = `400 12px ${F}`; g.fillText('태광베어링 · ' + new Date().toLocaleDateString('ko-KR'), W - pad, 40); g.textAlign = 'left';
    let y = top, x;
    g.fillStyle = '#EAF3FC'; g.fillRect(pad, y, W - pad * 2, rh);
    g.fillStyle = '#16324f'; g.font = `700 13px ${F}`; x = pad;
    COLS.forEach(([h], i) => { g.fillText(h, x + 8, y + 22); x += widths[i]; });
    rows.forEach((r, ri) => {
      y += rh;
      if (r._ref) { g.fillStyle = '#F4F6F8'; g.fillRect(pad, y, W - pad * 2, rh); }
      x = pad;
      COLS.forEach(([h, f], i) => {
        const key = ['', '', 'D', 'D1', 'PCD', 'L1', 'X'][i];
        if (key && r._diff && r._diff.includes(key)) { g.fillStyle = '#FFF1B8'; g.fillRect(x, y, widths[i], rh); }
        g.fillStyle = i === 1 && /동일/.test(r._g) ? '#1d7a3a' : i === 1 && /조건부|확인/.test(r._g) ? '#a15c00' : '#222';
        g.font = `${i === 0 || r._ref ? 700 : 400} 13px ${F}`;
        g.fillText(String(f(r)), x + 8, y + 22); x += widths[i];
      });
      g.strokeStyle = '#dde3ea'; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke();
    });
    g.fillStyle = '#667'; g.font = `400 11px ${F}`;
    g.fillText('노란 칸: 기준과 다른 장착 치수 · 판정 기준: 너트 외경·PCD·볼트구멍 · 각 사 카탈로그 기준 참고 자료입니다. 최종 선정 전 태광베어링에 확인해 주세요.', pad, H - 30);
    return cv;
  }
  function fname(cd) { return ('볼나사비교_' + cd.title.replace(/[^\w가-힣.-]+/g, '_')).slice(0, 60) + '.png'; }
  async function doExport(kind, id) {
    const cd = CARDS[id]; if (!cd) return;
    if (kind === 'pdf') return printCard(cd);
    const cv = drawCard(cd);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const file = new File([blob], fname(cd), { type: 'image/png' });
    if (kind === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: '볼나사 호환 비교표', text: cd.title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    if (kind === 'share') toast('이 기기에서는 바로 공유가 안 돼서 이미지로 저장했습니다. 카톡에서 사진으로 보내 주세요.');
  }
  function printCard(cd) {
    const rows = cardRows(cd);
    const html = `<div class="bsx-pr"><h1>볼나사 호환 비교표</h1><p>${esc(cd.title)} · 태광베어링 · ${new Date().toLocaleDateString('ko-KR')}</p>
      <table><thead><tr>${COLS.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r._ref ? 'ref' : ''}">${COLS.map(([h, f], i) => {
        const key = ['', '', 'D', 'D1', 'PCD', 'L1', 'X'][i];
        return `<td class="${key && r._diff && r._diff.includes(key) ? 'df' : ''}">${esc(f(r))}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
      <p class="ft">노란 칸: 기준과 다른 장착 치수 · 판정 기준: 너트 외경·PCD·볼트구멍 · 각 사 카탈로그 기준 참고 자료입니다. 최종 선정 전 태광베어링에 확인해 주세요.</p></div>`;
    let box = $('#bsx-print'); if (!box) { box = document.createElement('div'); box.id = 'bsx-print'; document.body.appendChild(box); }
    box.innerHTML = html; document.body.classList.add('bsx-printing');
    const done = () => { document.body.classList.remove('bsx-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); setTimeout(() => window.print(), 50);
  }
  function toast(msg) {
    const d = document.createElement('div'); d.className = 'bsx-toast'; d.textContent = msg; document.body.appendChild(d);
    setTimeout(() => d.remove(), 3200);
  }

  /* ── 정밀도·클리어런스 기호 번역표 ── */
  function symTable() {
    return `<details class="bsx-sym"><summary>정밀도·축방향 클리어런스(예압) 기호 번역표 — 타사 기호를 THK 기호로</summary>
    <div class="tw"><table class="st"><thead><tr><th>축방향 클리어런스</th><th>THK</th><th>NSK</th><th>구로다</th><th>HIWIN</th><th>PMI</th></tr></thead><tbody>
      <tr><td class="tx">0 (예압품)</td><td><b>G0</b></td><td>Z</td><td>S</td><td>예압 지정 (Zero play)</td><td>예압 지정</td></tr>
      <tr><td class="tx">0.005 이하</td><td><b>GT</b></td><td>T</td><td>F</td><td>C0·C1·C2급 표준 (5μm)</td><td>사양으로 지정</td></tr>
      <tr><td class="tx">0.01 이하</td><td><b>G1</b></td><td>—</td><td>H</td><td>C3급 표준 (10μm)</td><td>사양으로 지정</td></tr>
      <tr><td class="tx">0.02 이하</td><td><b>G2</b></td><td>S</td><td>—</td><td>C4급 15μm · C5급 20μm</td><td>사양으로 지정</td></tr>
      <tr><td class="tx">0.05 이하</td><td><b>G3</b></td><td>N</td><td>M (0.03 이하)</td><td>C6급 표준 (25μm)</td><td>사양으로 지정</td></tr>
    </tbody></table></div>
    <div class="tw" style="margin-top:8px"><table class="st"><thead><tr><th>정밀도 (e300 μm)</th><th>THK</th><th>NSK·구로다</th><th>HIWIN</th><th>PMI</th></tr></thead><tbody>
      <tr><td class="tx">3.5</td><td><b>C0</b></td><td>C0</td><td>C0</td><td>C0</td></tr>
      <tr><td class="tx">5</td><td><b>C1</b></td><td>C1</td><td>C1</td><td>C1</td></tr>
      <tr><td class="tx">6~7</td><td><b>C2</b></td><td>—</td><td>C2 (6)</td><td>C2 (7)</td></tr>
      <tr><td class="tx">8</td><td><b>C3</b></td><td>C3</td><td>C3</td><td>C3</td></tr>
      <tr><td class="tx">12</td><td><b>C3</b> 로 맞춤</td><td>—</td><td>C4</td><td>C4</td></tr>
      <tr><td class="tx">18</td><td><b>C5</b></td><td>C5</td><td>C5</td><td>C5</td></tr>
      <tr><td class="tx">23~25</td><td><b>C5</b> 로 맞춤</td><td>—</td><td>C6 (23)</td><td>C6 (25)</td></tr>
      <tr><td class="tx">50</td><td><b>C7</b></td><td>C7</td><td>C7</td><td>C7</td></tr>
      <tr><td class="tx">210</td><td><b>C10</b></td><td>C10</td><td>C10</td><td>C10</td></tr>
    </tbody></table></div>
    <ul class="xnote"><li>THK에 같은 등급이 없는 HIWIN·PMI의 C4·C6은 한 단계 <b>더 정밀한</b> THK 등급으로 맞춥니다.</li>
    <li>구로다 M(0.03 이하)은 THK G3(0.05 이하)보다 좁습니다. 틈새를 그대로 지켜야 하면 G2로 맞추세요.</li>
    <li>HIWIN은 별도 기호 없이 정밀도 등급별 표준 틈새를 쓰고, 0이 필요하면 예압을 지정합니다. PMI는 형번에 기호가 없어 사양서로 확인합니다.</li>
    <li>삼익THK 형번의 Cp5·Ct7은 각각 위치결정용 C5·이송용 C7 등급입니다.</li>
    <li>출처: THK 볼나사 카탈로그(표10 축방향 클리어런스), NSK·구로다·HIWIN·PMI 각 사 카탈로그 정밀도·클리어런스 표.</li></ul></details>`;
  }
  const CSS = `.bsx-bnk{margin:10px 12px;padding:10px 12px;border:1px solid #9cc8ef;border-radius:10px;background:#f2f8fe}
.bsx-bnk-h{font-weight:700;color:#1b4f80;margin-bottom:6px}.bsx-rec{display:inline-block;background:#1d7a3a;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;margin-right:4px}.bsx-bnk-r{padding:6px 0;border-top:1px dashed #c8dcef}.bsx-bnk-r:first-of-type{border-top:0}
.bsx-stk{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:4px}.bsx-k{font-size:12px;color:#456;margin-right:4px;min-width:150px}@media (max-width:600px){.bsx-k{width:100%}}
.bsx-code{font-size:12px;padding:2px 7px}.bsx-bad{color:#b3261e}.bsx-mini{margin-top:4px;font-size:11px;padding:2px 8px;border:1px solid #c9d6e3;border-radius:999px;background:#fff;color:#1b4f80;cursor:pointer}
.bsx-exp{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 12px}.bsx-exp button{font-size:12px;padding:6px 10px;border:1px solid #9cc8ef;border-radius:8px;background:#fff;color:#1b4f80;cursor:pointer}
.bsx-sym{margin-top:14px}.bsx-sym summary{cursor:pointer;font-weight:600;color:#1b4f80}
.bsx-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#16324f;color:#fff;padding:10px 14px;border-radius:10px;font-size:13px;z-index:9999;max-width:90vw}
#bsx-print{display:none}
@media print{body.bsx-printing>*:not(#bsx-print){display:none!important}body.bsx-printing #bsx-print{display:block!important}
.bsx-pr{font-family:"Malgun Gothic",sans-serif;padding:10mm}.bsx-pr h1{font-size:18px;margin:0 0 4px}.bsx-pr p{font-size:12px;color:#444}
.bsx-pr table{border-collapse:collapse;width:100%;font-size:11px}.bsx-pr th,.bsx-pr td{border:1px solid #bbb;padding:4px 6px;text-align:left}
.bsx-pr th{background:#EAF3FC}.bsx-pr tr.ref td{background:#f4f6f8;font-weight:700}.bsx-pr td.df{background:#FFF1B8}.bsx-pr .ft{font-size:10px;margin-top:8px}}`;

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
    const cp = e.target.closest('[data-bsx-copy]');
    if (cp) { const v = cp.dataset.bsxCopy; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast(v + ' 복사됨'), () => toast(v)); return; }
    const ex = e.target.closest('[data-bsx-exp]');
    if (ex) { doExport(ex.dataset.bsxExp, +ex.dataset.id); return; }
    const ca = e.target.closest('[data-bsx-calc]');
    if (ca) {
      const z = ca.dataset.bsxCalc.replace(/\s/g, '').toUpperCase();
      const S = window.THK_SPECS || [];
      let si = S.findIndex(x => (x.z || x.m.replace(/\s/g, '').toUpperCase()) === z);
      if (si < 0) { const tc = $('#t-calc'); if (tc) tc.click(); toast('계산기에 형번을 직접 넣어 주세요: ' + ca.dataset.bsxCalc); return; }
      const b = document.createElement('button'); b.type = 'button'; b.hidden = true;
      b.dataset.calc = 'bs_life'; b.dataset.si = si;
      document.body.appendChild(b); b.click(); b.remove(); window.scrollTo({ top: 0 });
      return;
    }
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
    if (!document.getElementById('bsx-css')) { const st2 = document.createElement('style'); st2.id = 'bsx-css'; st2.textContent = CSS; document.head.appendChild(st2); }
    const x = $('#xref');
    if (!x) return;
    new MutationObserver(() => { if (!busy) apply(); }).observe(x, { childList: true });
    if (x.children.length) apply();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
