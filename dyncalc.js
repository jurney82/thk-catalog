/* 가감속·가공 반력 하중 계산 (LM가이드 A1-57·58·64, 볼나사 B15-46·49) — 태광베어링 카탈로그 앱 공용 */
window.DYN = (() => {
  const G = 9.80665, ok = isFinite, has = v => ok(v) && v > 0;
  const nf = v => Math.round(v).toLocaleString('en-US');
  const d2 = v => String(+v.toFixed(2));
  const isLm = id => id === 'lm_life' || id === 'lm_static', isBs = id => id === 'bs_life' || id === 'bs_axial';
  const S2 = t => t.lmode == 2;

  const OLD = '무게중심 위치로 블록별 계산', NEW = '무게중심·가감속까지 계산';
  // 형식별 방향 정격하중(표7, A1-60)·등가계수(표8, A1-62). L·T = 역레이디얼·횡방향 / 레이디얼 비, Y·YL = 레이디얼·역레이디얼 쪽 등가계수
  function fac(model) {
    const m = String(model || '').replace(/\s/g, '').toUpperCase(), k = (m.match(/^[A-Z]+/) || [''])[0], n = parseInt(m.slice(k.length)) || 0;
    const F = (kind, L, T, L0, T0, Y, YL, sep, x) => ({ kind, dyn: { L, T }, sta: { L: L0, T: T0 }, X: 1, Y, YL, sep: !!sep, ...x });
    const four = () => F('4방향 등하중 타입', 1, 1, 1, 1, 1, 1), rad = (L, T, L0, T0, YL) => F(`레이디얼 타입 (${k})`, L, T, L0, T0, 1, YL, true);
    const mini = () => F(`${k} ${n} (기타 타입)`, 1, 1.19, 1, 1.19, .839, .839);
    if (/^(HSR|SHS|SHW|SCR|EPF|CSR|MX|JR|HCR|HMG|SRG|SRN|SRW)$/.test(k)) return four();
    if (k === 'SSR') return rad(.5, .53, .5, .43, 1.155);
    if (k === 'SR') return n >= 85 ? rad(.78, .48, .71, .35, 2) : rad(.62, .56, .5, .43, 1.155);
    if (k === 'NSR') return rad(.62, .56, .5, .43, 1.155);
    if (k === 'SVR' || k === 'NR' && /X$/.test(m)) return rad(.64, .47, .64, .38, 1.678);
    if (k === 'NR' && n >= 75) return rad(.78, .48, .71, .45, 2);
    if (k === 'SVS' || k === 'NRS' && /X$/.test(m)) return F(`${k} (기타 타입)`, .84, .92, .84, .85, .935, 1.02);
    if (k === 'NRS' && n >= 75) return four();
    if (k === 'HRW') return n <= 14 ? rad(.78, .48, .71, .35, 2) : four();
    if (k === 'SRS' || k === 'RSX') return [12, 15, 25].includes(n) ? four() : mini();
    if (k === 'RSR' && (n <= 3 || n === 9 && /M1/.test(m))) return four();
    if (k === 'RSR' && (n === 14 || /M1/.test(m))) return F(`RSR ${n} (기타 타입)`, .78, .78, .7, .71, .83, .99);
    if (k === 'GSR') return F('GSR (기타 타입, 횡방향은 인장 쪽 값)', .93, .84, .9, .78, 1.28, 1.28);
    if (k === 'HR') return F('HR (기타 타입)', 1, 1, 1, 1, .5, .5);
    return F('4방향 등하중으로 가정', 1, 1, 1, 1, 1, 1, false, { guess: true });
  }
  // 등가하중: 레이디얼 상당 하중 (N)
  function eq(R, T, f, st) {
    const a = st ? f.sta : f.dyn, t = Math.abs(T), q = t / a.T;
    return Math.max(q, R < 0 ? (-R + f.YL * t) / a.L : f.sep ? R : R + f.Y * t);
  }
  let XF = {}, UF = {}, picked = null;
  function init(X, I, O, Z, U) {
    XF = X; UF = U || {};
    const lm = I.lm_ld1[0], bs = I.bs_life[0];
    Object.assign(I, { dy_h: [lm, 57, 'A1-57'], dy_v: [lm, 58, 'A1-58'], dy_m: [lm, 64, 'A1-64'], dy_t: [lm, 60, 'A1-60'], dy_b: [bs, 452, 'B15-46'], dy_bm: [bs, 455, 'B15-49'], dy_fp: [bs, 453, 'B15-47'] });
    const lmF = () => [
      { id: 'V', label: '최고 속도 V (mm/s) · 가감속용', def: '', opt: true, show: S2 },
      { id: 'ta', label: '가속 시간 t1 (초)', def: '', opt: true, show: S2 },
      { id: 'td', label: '감속 시간 t3 (초)', def: '', opt: true, show: S2 },
      { id: 'hF', label: '구동축 ~ 무게중심 높이차 (mm)', def: '', opt: true, show: S2 },
      { id: 'yF', label: '구동축 ~ 무게중심 좌우거리 (mm)', def: '', opt: true, show: S2 },
      { id: 'Rkg', label: '가공 반력 (kg) · 선택', def: '', opt: true, kg: 1, show: S2 },
      { id: 'rdir', label: '가공 반력 방향', type: 'select', opts: [['이동 방향 (F1)', 0], ['위·아래 방향 (F2)', 1], ['좌우 방향 (F3)', 2]], def: 0, show: t => S2(t) && has(t.Rkg) || S2(t) && t.rdir > 0 },
      { id: 'rh', label: '가공점 높이 (mm)', def: '', opt: true, show: t => S2(t) && t.rdir != 1 },
      { id: 'rl', label: '가공점 거리 (mm)', def: '', opt: true, show: S2 }];
    for (const id of ['lm_life', 'lm_static']) {
      const F = X[id].fields, k = F.findIndex(f => f.id === 'l3'); F.splice(k + 1, 0, ...lmF());
      F.find(f => f.id === 'lmode').opts[2][0] = NEW; O[id + '.lmode'] = '가감속(최고 속도·가속 시간)을 넣으려면 「' + NEW + '」 선택';
      for (const z in Z[id]) Z[id][z] = Z[id][z].split(OLD).join(NEW);
      F.find(f => f.id === 'rdir').show = S2;
      Object.assign(O, {
        [id + '.V']: '비우면 가감속 미포함', [id + '.ta']: '0 → 최고 속도까지 걸리는 시간', [id + '.td']: '비우면 가속 시간과 같게 계산',
        [id + '.hF']: '볼나사 중심에서 무게중심까지 / 수직축은 비우면 ℓ2, 벽면은 ℓ3로 계산', [id + '.yF']: '비우면 수평·수직축은 ℓ3로, 벽면은 0으로 계산',
        [id + '.Rkg']: '등속(가공) 구간 전체에 걸리는 것으로 계산', [id + '.rh']: '이동 방향: 구동축 기준 / 좌우 방향: 레일면 기준',
        [id + '.rl']: '이동 방향: 구동축에서 좌우 / 그 외: 테이블 중심에서 앞뒤' });
      Z[id].inp += '. <b>왕복이 빠른 설비는 「' + NEW + '」에서 최고 속도·가감속 시간까지 넣으세요</b>';
    }
    for (const id of ['bs_axial', 'bs_life']) {
      const F = X[id].fields, k = F.findIndex(f => f.id === 'Fakg'), one = t => t.fmode == 1;
      F[k].show = t => t.fmode != 1;
      F.splice(k, 0, { id: 'fmode', label: '하중 입력 방식', type: 'select', opts: [['축방향 하중 직접 입력', 0], ['무게·가감속으로 계산', 1]], def: 0 });
      F.splice(k + 2, 0,
        { id: 'bpose', label: '장착 자세', type: 'select', opts: [['수평', 0], ['수직', 1]], def: 0, show: one },
        { id: 'Mkg', label: '움직이는 전체 무게 (kg)', def: '', kg: 1, show: one },
        { id: 'V', label: '최고 속도 V (mm/s)', def: '', show: one },
        { id: 'ta', label: '가속 시간 t1 (초)', def: '', show: one },
        { id: 'td', label: '감속 시간 t3 (초) · 선택', def: '', opt: true, show: one },
        { id: 'mu', label: '안내면 마찰계수 μ', def: .003, opt: true, show: one },
        { id: 'fr', label: '안내면 저항 f (N)', def: 15, opt: true, show: one },
        { id: 'Rkg', label: '가공 반력 (kg) · 선택', def: '', opt: true, kg: 1, show: one },
        ...(id === 'bs_life' ? [{ id: 'lb', label: '장착간 거리 ℓb (mm) · 회전수 확인용', def: '', opt: true, show: one },
          { id: 'sm', label: '장착 방법', type: 'select', opts: X.bs_speed.fields.find(f => f.id === 'mount').opts, def: 2, show: one }] : []));
      Object.assign(O, { 'bs_life.lb': '넣지 않으면 위험속도를 확인할 수 없습니다', 'bs_life.sm': '축 양끝을 받치는 방법', [id + '.Mkg']: '테이블 + 지그 + 적재물', [id + '.td']: '비우면 가속 시간과 같게 계산', [id + '.mu']: '카탈로그 예제 0.003, 삼익THK 검토는 0.005를 쓴 적 있음',
        [id + '.fr']: '무부하 저항. 카탈로그 예제 15 N, 큰 설비는 150 N으로 본 적 있음', [id + '.Rkg']: '등속(가공) 구간 전체에 걸리는 것으로 계산' });
      Z[id].inp += '. <b>축방향 하중을 모르면 「무게·가감속으로 계산」을 고르세요</b>';
    }
    const mt = X.bs_axial.fields.find(f => f.id === 'mount');
    mt.label = '좌굴 계수 (고정 베어링 ~ 너트 구간)'; mt.def = 2;
    mt.opts = [['고정-자유 (η2=1.3)', 1.3], ['고정-지지 (η2=10)', 10], ['고정-고정 (η2=20) · 보통 이 값', 20]];
    Object.assign(O, { 'bs_axial.mount': '너트 쪽은 고정으로 봅니다. 축을 고정-지지·고정-자유로 받쳐도 고정-고정 (B15-36 그림)', 'bs_axial.la': '고정 베어링에서 너트가 가장 멀리 간 곳까지' });
    const ls = X.bs_life.fields.find(f => f.id === 'ls'); ls.show = t => t.mode == 1 || t.fmode == 1;
  }

  // 속도선도 → 가속도와 구간 거리 (스트로크가 짧으면 삼각 속도)
  function motion(e) {
    const t3 = has(e.td) ? e.td : e.ta, a1 = e.V / 1000 / e.ta, a3 = e.V / 1000 / t3;
    const m = { t1: e.ta, t3, a1, a3, V: e.V };
    if (has(e.ls)) {
      let s1 = e.V * e.ta / 2, s3 = e.V * t3 / 2; const sum = s1 + s3; m.ls = e.ls;
      if (sum > e.ls) { m.tri = true; s1 *= e.ls / sum; s3 *= e.ls / sum; m.Vp = e.V * Math.sqrt(e.ls / sum); m.one = (e.ta + t3) * m.Vp / e.V; }
      else m.one = e.ta + t3 + (e.ls - sum) / e.V;
      Object.assign(m, { s1, s3, s2: Math.max(0, e.ls - s1 - s3) });
    }
    return m;
  }
  const cyc = (m, n) => has(n) && m && m.one && 2 * m.one > 60 / n * 1.001 ? `입력한 분당 ${n}회 왕복은 이 속도·가감속으로는 불가능합니다 (최대 약 ${Math.floor(30 / m.one)}회)` : '';

  function lmLoads(id, e) {
    if (e.lmode != 2 || !e._ld) return;
    const st = id === 'lm_static', ld = e._ld, q4 = (R, T) => eq(R, T, ld.fac, st);
    const wantA = has(e.V) || has(e.ta), F = has(e.Rkg) ? e.Rkg * G : 0;
    let h = e.hF, y = e.yF; const miss = [];
    if (wantA) {
      if (!has(e.V)) miss.push('최고 속도'); if (!has(e.ta)) miss.push('가속 시간');
      if (!ok(h)) e.pose == 0 ? miss.push('구동축 ~ 무게중심 높이차') : h = e.pose == 1 ? e.l2 : e.l3;
      if (!ok(y)) y = e.pose == 2 ? 0 : e.l3;
    }
    const useA = wantA && !miss.length;
    e._miss = miss; if (!useA && !F) return;
    if (F && (e.rdir != 1 && !ok(e.rh) || !ok(e.rl))) e._rm = true;
    const sg = [-1, 1, 1, -1], mo = useA ? motion(e) : null, l0 = e.l0, l1 = e.l1;
    const grav = k => useA && e.pose == 1 ? { R: sg.map(s => s * e.Wm * k * h / (2 * l0)), T: sg.map(s => -s * e.Wm * k * y / (2 * l0)) } : null;
    const at = a => { // a: 진행방향 가속도(+왕로)
      if (e.pose == 1) return grav(G + a) || ld.bl;
      if (!a) return ld.bl;
      return { R: ld.bl.R.map((v, i) => v + sg[i] * e.Wm * a * h / (2 * l0)), T: ld.bl.T.map((v, i) => v - sg[i] * e.Wm * a * y / (2 * l0)) };
    };
    const rh = ok(e.rh) ? e.rh : 0, rl = ok(e.rl) ? e.rl : 0;
    const cut = f => e.rdir == 0 ? { R: sg.map(s => s * f * rh / (2 * l0)), T: sg.map(s => -s * f * rl / (2 * l0)) }
      : e.rdir == 1 ? { R: sg.map(s => f / 4 - s * f * rl / (2 * l0)), T: [0, 0, 0, 0] }
        : { R: [1, 1, -1, -1].map(s => s * f * rh / (2 * l1)), T: sg.map(s => -f / 4 + s * f * rl / (2 * l0)) };
    const ph = [], add = (n, a, s) => { const b = at(a); ph.push({ n, s, b, q: b.R.map((r, i) => q4(r, b.T[i])) }); };
    const flat = () => {
      const b = at(0); let q = b.R.map((r, i) => q4(r, b.T[i]));
      if (F) q = q.map((v, i) => Math.max(...[F, -F].map(f => { const c = cut(f); return q4(b.R[i] + c.R[i], b.T[i] + c.T[i]); })));
      return { n: F ? '등속(가공 반력 포함)' : '등속', s: mo ? 2 * mo.s2 : 1, b, q };
    };
    if (useA) {
      const [u, d] = e.pose == 1 ? ['상승', '하강'] : ['왕로', '복로'];
      add(u + ' 가속', mo.a1, mo.s1); add(u + ' 감속', -mo.a3, mo.s3); add(d + ' 가속', -mo.a1, mo.s1); add(d + ' 감속', mo.a3, mo.s3);
    }
    ph.push(flat());
    const mx = [0, 1, 2, 3].map(i => Math.max(...ph.map(p => p.q[i])));
    const p = e.kind == 1 ? 10 / 3 : 3, pt = e.kind == 1 ? '10/3' : '3', canM = !st && (!useA || mo.ls);
    const Lt = ph.reduce((a, q) => a + (q.s || 0), 0);
    const val = canM ? [0, 1, 2, 3].map(i => Math.pow(ph.reduce((a, q) => a + Math.pow(q.q[i], p) * q.s, 0) / Lt, 1 / p)) : mx;
    const w = val.indexOf(Math.max(...val)), P = Math.round(val[w]), steps = [];
    if (useA) {
      steps.push({ h: '가감속도와 구간 거리', ref: e.pose == 1 ? 'dy_v' : 'dy_h', f: 'α1 = V / t1,  α3 = V / t3,   가속 거리 = V × t1 / 2,  감속 거리 = V × t3 / 2',
        s: `α1 = ${d2(e.V / 1000)} / ${mo.t1},  α3 = ${d2(e.V / 1000)} / ${mo.t3}`,
        r: `α1 = ${d2(mo.a1)} m/s²,  α3 = ${d2(mo.a3)} m/s²` + (mo.ls ? `,  가속 ${d2(mo.s1)} · 등속 ${d2(mo.s2)} · 감속 ${d2(mo.s3)} mm` + (mo.tri ? ` (스트로크가 짧아 최고 속도는 약 ${nf(mo.Vp)} mm/s까지만 도달)` : '') : '') });
      steps.push({ h: `가감속 때 블록별 등가하중 (구동축 기준 높이차 h = ${h}, 좌우거리 y = ${y} mm)`, ref: e.pose == 1 ? 'dy_v' : 'dy_h',
        f: e.pose == 1 ? 'P = ∓m(g ± α)·h/(2ℓ0),  PT = ±m(g ± α)·y/(2ℓ0)' : 'P = (정지 시 하중) ∓ m·α·h/(2ℓ0),  PT = (정지 시 하중) ± m·α·y/(2ℓ0)',
        s: ph.filter(q => q.n.includes('속') && !q.n.startsWith('등속')).map(q => `${q.n}: P1~P4 = ${q.b.R.map(nf).join(' / ')},  P1T~P4T = ${q.b.T.map(nf).join(' / ')} N`).join('<br>'),
        r: ph.filter(q => !q.n.startsWith('등속')).map(q => `${q.n}: ${q.q.map(nf).join(' / ')} N`).join('<br>') });
    }
    if (F) steps.push({ h: '가공 반력 포함 등가하중 (등속 구간)', ref: 'dy_v', f: ['P = ∓F1·h/(2ℓ0),  PT = ±F1·ℓ/(2ℓ0)', 'P = F2/4 ± F2·ℓ/(2ℓ0)', 'P = ±F3·h/(2ℓ1),  PT = −F3/4 ∓ F3·ℓ/(2ℓ0)'][e.rdir] + '   (양쪽 방향 중 큰 값)',
      s: `F = ${e.Rkg} kg × 9.81 = ${nf(F)} N` + (e.rdir != 1 ? `,  h = ${rh}` : '') + `,  ℓ = ${rl} mm`, r: `블록 1~4: ${ph[ph.length - 1].q.map(nf).join(' / ')} N` });
    steps.push(canM ? { h: `평균하중 Pm — 가장 큰 블록 P${w + 1}`, ref: 'dy_m', f: `Pm = [ Σ(Pn^(${pt}) × Ln) / L ]^(1/(${pt}))`.replace(/\(3\)/g, '3'),
      s: ph.map(q => `${q.n} ${nf(q.q[w])} N${useA ? ` × ${d2(q.s)} mm` : ''}`).join(',  '), r: `PC = ${nf(P)} N  (블록 1~4: ${val.map(nf).join(' / ')} N)` }
      : { h: `최대하중 — 가장 큰 블록 P${w + 1}`, ref: st ? 'lm_fs' : 'dy_m', f: '모든 구간 중 가장 큰 등가하중' + (st ? '' : ' (스트로크가 없어 평균하중 대신 최대하중으로 계산)'),
        s: `블록 1~4 최대: ${mx.map(nf).join(' / ')} N`, r: `${st ? 'P' : 'PC'} = ${nf(P)} N` });
    e._ac = { P, steps, useA, F, mo, warn: cyc(mo, e.n1) };
    e[st ? 'P' : 'Pc'] = P;
  }

  function bsLoads(id, e) {
    if (e.fmode != 1) return;
    e.Fa = NaN; if (!has(e.Mkg) || !has(e.V) || !has(e.ta)) return;
    const m = e.Mkg, mu = ok(e.mu) ? e.mu : 0, f = ok(e.fr) ? e.fr : 0, R = has(e.Rkg) ? e.Rkg * G : 0, mo = motion(e), v = e.bpose == 1;
    const b = v ? m * G : 0, w = v ? f : mu * m * G + f, i1 = m * mo.a1, i3 = m * mo.a3;
    const F = v ? [b + w + i1, b + w + R, b + w - i3, b - w - i1, b - w, b - w + i3] : [w + i1, w + R, w - i3, -w - i1, -w - R, -w + i3];
    if (v && R) F[4] = Math.abs(b - w + R) > Math.abs(b - w - R) ? b - w + R : b - w - R;
    const nm = v ? ['상승 가속', '상승 등속', '상승 감속', '하강 가속', '하강 등속', '하강 감속'] : ['왕로 가속', '왕로 등속', '왕로 감속', '복로 가속', '복로 등속', '복로 감속'];
    const max = Math.max(...F.map(Math.abs)), steps = [{
      h: '가속도와 구간별 축방향 하중', ref: 'dy_b', f: v ? 'α = V / t,   Fa = mg ± f ± mα' : 'α = V / t,   Fa = ±(μmg + f) ± mα',
      s: `α1 = ${d2(e.V / 1000)} / ${mo.t1} = ${d2(mo.a1)} m/s²,  α3 = ${d2(mo.a3)} m/s²,  m = ${m} kg,  ` + (v ? '' : `μ = ${mu},  `) + `f = ${f} N` + (R ? `,  가공 반력 ${nf(R)} N` : ''),
      r: F.map((x, i) => `${nm[i]} ${nf(x)}`).join(' / ') + ` N<br>최대 축방향 하중 = ${nf(max)} N (약 ${d2(max / G)} kg)` }];
    if (id === 'bs_life' && mo.ls) {
      const L = [mo.s1, mo.s2, mo.s3, mo.s1, mo.s2, mo.s3], tot = 2 * mo.ls;
      const mean = s => Math.cbrt(F.reduce((a, x, i) => a + (x * s > 0 ? Math.abs(x) ** 3 * L[i] : 0), 0) / tot), p = mean(1), q = mean(-1);
      e.Fa = Math.round(Math.max(p, q));
      steps.push({ h: '평균 축방향 하중 Fm', ref: 'dy_bm', f: 'Fm = [ Σ(Fan³ × ℓn) / ℓ ]^(1/3)   (방향이 바뀌면 방향별로 계산해 큰 쪽)',
        s: `가속 ${d2(mo.s1)} · 등속 ${d2(mo.s2)} · 감속 ${d2(mo.s3)} mm,  ℓ = ${tot} mm` + (mo.tri ? ` (스트로크가 짧아 최고 속도는 약 ${nf(mo.Vp)} mm/s까지만 도달)` : ''),
        r: `Fm = ${nf(e.Fa)} N` + (q > 0 ? `  (정방향 ${nf(p)} / 역방향 ${nf(q)} N)` : '') });
    } else e.Fa = Math.round(max);
    e._ac = { steps, mo, max, warn: id === 'bs_life' && e.mode == 1 ? cyc(mo, e.n) : '' };
  }
  function loads(id, e) { if (isLm(id)) lmLoads(id, e); else if (isBs(id)) bsLoads(id, e); return e; }

  const red = t => `<div style="margin-top:8px;color:#c62828;font-weight:700">⚠ ${t}</div>`;
  const cols = r => r.c.concat(r.pc || []), nm = r => r.m.replace(/\s/g, '').toUpperCase();
  const num = v => { const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };
  const val = (r, k) => { const c = UF[k] && cols(r).find(([t]) => UF[k](t)); return c ? c[1] : null; };
  const allow = r => { const c = cols(r).find(([t]) => /허용\s*하중/.test(t)); return c ? num(c[1]) * 1000 : NaN; };
  // 같은 형번인데 카탈로그·틈새에 따라 값이 다르면 직접 고르게 한다
  function ambiguous(id, et) {
    const sp = et && et.spec, all = window.THK_SPECS || [], pg = (window.THK_DATA || {}).pages || [];
    if (!sp || picked === sp) return null;
    const keys = XF[id].fields.filter(f => f.auto && !f.opt && et.src[f.id]).map(f => f.id === 'dpR' ? 'dpR' : f.auto); if (!keys.length) return null;
    const main = keys.find(k => /^C/.test(k)), z = nm(sp), seen = new Map();
    all.forEach((r, i) => {
      if (nm(r) !== z || keys.some(k => val(r, k) == null)) return;
      const mv = main ? String(val(r, main)).split('/').map(s => s.trim()) : [''], sy = (cols(r).find(([t]) => t === '클리어런스 기호') || [])[1], sl = sy ? String(sy).split('/').map(s => s.trim()) : [];
      mv.forEach((v, j) => {
        const t = keys.map(k => k === main ? num(v) : num(val(r, k))).join('|'), p = pg[r.i] || {}, ty = /전조/.test((p.k || '').split('>').slice(-1)[0]) ? '전조 ' : /정밀/.test((p.k || '').split('>').slice(-1)[0]) ? '정밀 ' : '';
        const g = mv.length > 1 && sl.length === mv.length ? sl[j] : '';
        const h = seen.get(t); if (h) { if (g && !h.g.includes(g)) h.g.push(g); return; }
        seen.set(t, { i, v: num(v), g: g ? [g] : [], ty, l: p.l || '', main, d: keys.filter(k => k !== main).map(k => `${{ d1: '곡경', Dp: '볼중심경', Ph: '리드' }[k] || k} ${num(val(r, k))}`).join(', ') });
      });
    });
    return seen.size > 1 ? [...seen.values()] : null;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('change', ev => { if (ev.target.dataset && ev.target.dataset.f === 'row') picked = (window.THK_SPECS || [])[+ev.target.value]; }, true);
    document.addEventListener('click', ev => {
      const b = ev.target.closest && ev.target.closest('[data-dynpick]'); if (!b) return; ev.preventDefault(); ev.stopPropagation();
      const [i, k, v] = b.dataset.dynpick.split('|'), sel = document.querySelector('#cf-row'); if (!sel) return;
      sel.value = i; picked = (window.THK_SPECS || [])[+i]; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const f = k && document.querySelector('#cf-' + k); if (f && num(f.value) !== +v) { f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); }
    }, true);
  }
  const ok2 = t => `<div style="margin-top:6px">${t}</div>`;
  function finish(id, e, o, et) {
    const ac = e._ac, sp = et && et.spec, am = ambiguous(id, et);
    if (am) {
      o.st = []; o.cls = 'bad';
      o.ver = `<b>${sp.m}</b>은 카탈로그에 값이 여러 개 있습니다. 쓰실 제품을 골라 주세요.<div style="display:grid;gap:8px;margin-top:10px">` + am.map(a =>
        `<button type="button" data-dynpick="${a.i}|${a.main || ''}|${a.v}" style="min-height:44px;padding:8px 12px;text-align:left;border:1.5px solid var(--accent);border-radius:6px;background:var(--surface);color:var(--ink);font:inherit;cursor:pointer">${a.ty}${a.g.length ? '틈새 ' + a.g.join('·') + ' ' : ''}${a.main ? `${a.main} ${a.v} kN` : ''}${a.d ? (a.main ? ', ' : '') + a.d : ''} <span style="opacity:.7">(${a.l})</span></button>`).join('') + '</div>';
      return o;
    }
    if (isLm(id)) {
      if (id === 'lm_life' && sp && has(e.ls)) { const L = cols(sp).find(([t]) => /(^|\s)길이\s*L(\s|$)/.test(t)), b = L ? num(L[1]) : NaN; if (b > 10 && e.ls <= 2 * b) o.ver += red(`스트로크가 블록 길이(${b} mm)의 2배 이하라 이 수명 식이 맞지 않을 수 있습니다. 삼익THK에 확인하세요 (A1-66)`); }
      if (e._ld) {
        const f = e._ld.fac, st = id === 'lm_static', a = st ? f.sta : f.dyn, i = e._ld.mx, R = e._ld.bl.R[i], T = e._ld.bl.T[i], z = st ? '0' : '', q = o.st[1];
        if (a.L !== 1 || a.T !== 1) {
          q.f = (R < 0 ? `PE = (PL + ${f.YL} × PT) × C${z}/C${z}L` : f.sep ? `PE = PR 과 PT × C${z}/C${z}T 중 큰 값` : `PE = PR + ${f.Y} × PT`) + `   (이 형식은 C${z}L = ${a.L}C${z}, C${z}T = ${a.T}C${z} — 표7·8)`;
          q.s = `${R < 0 ? 'PL' : 'PR'} = ${nf(Math.abs(R))} N${R < 0 ? ' (역레이디얼)' : ''},  PT = ${nf(Math.abs(T))} N`; q.ref = 'dy_t';
        }
        if (f.guess) o.ver += red('이 형식은 방향별 정격하중 자료가 없어 모든 방향 같은 것으로 계산했습니다. 옆이나 위로 힘을 받으면 삼익THK에 확인하세요');
      }
      const less = id === 'lm_life' ? '실제 수명은 더 짧을 수 있습니다' : '실제 안전계수는 더 낮을 수 있습니다';
      if (ac) {
        o.st[1].h = o.st[1].h.replace('등가하중', '등가하중 (정지·등속 시)'); o.st[1].r = o.st[1].r.replace(/^PC?/, 'P');
        o.st.splice(2, 0, ...ac.steps);
        if (ac.useA) o.ver += `<div style="margin-top:6px">가감속 포함 (가속 ${d2(ac.mo.a1)} · 감속 ${d2(ac.mo.a3)} m/s²${ac.F ? ', 가공 반력 포함' : ''})</div>`;
        if (ac.warn) o.ver += red(ac.warn);
        if (e._rm) o.ver += red('가공점 높이·거리 중 빈칸은 0으로 계산했습니다');
      }
      if (!ac || !ac.useA) o.ver += red(`가감속 미포함 — ${less}. ` + (e._miss && e._miss.length ? `넣어야 할 값: ${e._miss.join(', ')}` : e.lmode == 2 ? '최고 속도·가속 시간·구동축 위치를 넣으면 반영됩니다' : '「' + NEW + '」을 고르고 최고 속도·가속 시간을 넣으면 반영됩니다'));
    } else if (isBs(id)) {
      const name = sp ? nm(sp) : String((et && et.vals.model) || '').toUpperCase(), hv = /^(HBN|SBKH)/.test(name), Fp = sp ? allow(sp) : NaN;
      if (ac) { if (id === 'bs_life' || o.st[0].h.includes('kg → N')) o.st.splice(0, 1, ...ac.steps); if (ac.warn) o.ver += red(ac.warn); }
      const no = [];
      if (id === 'bs_life' && ac && has(e.Ph)) {
        const n = e.V * 60 / e.Ph, d1 = sp ? num(val(sp, 'd1')) : NaN, nt = sp ? num(val(sp, 'Ntab')) : NaN, n1 = has(e.lb) && has(d1) ? e.sm * d1 / (e.lb * e.lb) * 1e7 : NaN;
        const lim = Math.min(...[n1, nt].filter(has)), who = lim === n1 ? '위험속도' : '치수표';
        if (isFinite(lim)) o.st.push({ h: '회전수 확인', ref: 'bs_crit', f: 'N = V × 60 / Ph,   위험속도 N1 = λ2 × d1 / ℓb² × 10⁷', s: `N = ${e.V} × 60 / ${e.Ph}` + (has(n1) ? `,  N1 = ${e.sm} × ${d1} / ${e.lb}² × 10⁷ = ${nf(n1)}` : '') + (has(nt) ? `,  치수표 허용 ${nf(nt)}` : ''), r: `필요 ${nf(n)} ${n <= lim ? '≤' : '>'} 허용 ${nf(lim)} min⁻¹ (${who})` });
        if (isFinite(lim) && n > lim) no.push(`필요 회전수 ${nf(n)} > 허용 ${nf(lim)} min⁻¹ (${who})`);
        else if (has(n1)) o.ver += ok2(`회전수 ${nf(n)} ≤ 허용 ${nf(lim)} min⁻¹ (${who}) → 사용 가능`);
        if (!has(n1)) o.ver += red(has(e.lb) ? '형번의 곡경을 찾지 못해 위험속도를 확인하지 못했습니다. 「볼나사 허용회전수」에서 확인하세요' : `필요 회전수 ${nf(n)} min⁻¹. 장착간 거리를 넣어야 위험속도를 넘는지 확인할 수 있습니다`);
      }
      if (hv) {
        const mx = id === 'bs_axial' ? e.Fa : ac ? ac.max : NaN;
        if (!has(Fp)) o.ver += red('HBN·SBKH는 치수표의 허용하중 Fp를 넘으면 안 됩니다. 표에서 Fp를 찾지 못했으니 직접 확인하세요');
        else {
          if (id === 'bs_axial') {
            const k = o.st.findIndex(t => t.h.includes('정적안전계수')); if (k >= 0) o.st.splice(k, 1);
            const p1 = e.mount * Math.pow(e.d1, 4) / (e.la * e.la) * 1e4, p2 = 116 * e.d1 * e.d1, lo = Math.min(p1, p2, Fp);
            o.ver = `허용 축방향 하중 = min(P1, P2, 허용하중 Fp) = <b>${nf(lo)} N</b>`; o.cls = '';
            if (has(mx)) { o.cls = mx <= lo ? 'ok' : 'bad'; if (mx <= lo) o.ver += ok2(`최대 축방향 하중 ${nf(mx)} N ≤ ${nf(lo)} N → <b>문제 없음</b>`); else if (lo < Fp) no.push(`최대 축방향 하중 ${nf(mx)} N > 허용 ${nf(lo)} N`); }
          }
          o.st.push({ h: '허용하중 Fp 확인 (HBN·SBKH)', ref: 'dy_fp', f: 'Fp / Famax > 1', s: `Fp = ${nf(Fp)} N` + (has(mx) ? `,  Famax = ${nf(mx)} N` : ''), r: has(mx) ? `Fp / Famax = ${d2(Fp / mx)}` : `최대 하중이 ${nf(Fp)} N을 넘지 않아야 합니다` });
          if (has(mx) && mx >= Fp) no.push(`최대 하중 ${nf(mx)} N > 허용하중 Fp ${nf(Fp)} N`);
          else if (has(mx)) o.ver += ok2(`허용하중 안전율 Fp/Fa = <b>${d2(Fp / mx)}</b> (1보다 커야 함)`);
          else o.ver += red(`최대 축방향 하중이 허용하중 ${nf(Fp)} N(약 ${nf(Fp / G)} kg)을 넘으면 쓸 수 없습니다. 「볼나사 허용 축방향 하중」에서 확인하세요`);
        }
      }
      if (!ac && (id === 'bs_life' || has(e.Fa))) o.ver += red('입력한 축방향 하중에 가감속 힘이 들어 있는지 확인하세요. 모르면 「무게·가감속으로 계산」을 고르세요');
      if (no.length) { o.cls = 'bad'; o.ver = `<div style="font-size:1.25em;font-weight:700;color:#c62828">사용 불가</div>` + no.map(t => `<div style="color:#c62828;font-weight:700">${t}</div>`).join('') + `<div style="margin-top:8px;opacity:.75">${o.ver}</div>`; }
    }
    return o;
  }
  const key = t => String(t).replace(/\s/g, '').toUpperCase();
  // 목록 순서: 이름이 똑같은 형번 먼저, 그중 정격하중이 있는 행 먼저
  const rank = (r, q) => (r.z === key(q) ? 2 : 0) + (val(r, 'Ca') != null || val(r, 'C') != null ? 1 : 0);
  // 회신 문구용 한 줄 요약: 첫 결과 + 경고
  function brief(html) {
    const d = document.createElement('div'); d.innerHTML = String(html).replace(/<br\s*\/?>/g, '\n').replace(/<\/?div[^>]*>/g, '\n');
    if (d.querySelector('[data-dynpick]')) return '형번을 먼저 고르세요';
    const L = d.textContent.split('\n').map(t => t.trim()).filter(Boolean), no = L[0] === '사용 불가';
    return [no ? `${L[0]} — ${L[1]}` : L[0], ...L.slice(1).filter(t => t.startsWith('⚠'))].join(' / ');
  }
  return { init, loads, finish, fac, eq, rank, brief };
})();
