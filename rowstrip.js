/* 근거 페이지: 표 머리글 + 해당 형번 줄만 잘라 좌우로 이어 붙여 보여주기 (폰에서 치수 확인용) */
(function () {
  'use strict';
  var W = 760; // 쪽 하나의 표시 폭(px)
  var HEAD = 0.11; // 머리글로 보여줄 높이(쪽 높이 대비)
  var PAD = 0.022; // 형번 줄 위아래 여유
  var DRAW = 0.36; // 머리글 위 그림(치수 기호 위치) 높이

  var css = '.rstrip{margin:12px 0 6px;min-width:0;max-width:100%;overflow:hidden}' +
    '.rstrip .rs-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0 0 6px;font-size:14px;font-weight:700}' +
    '.rstrip .rs-h span{font-weight:400;font-size:12px;color:var(--muted,#5b6b78)}' +
    '.rs-sc{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line,#d5dce2);border-radius:8px;background:#fff;overscroll-behavior-x:contain}' +
    '.rs-row{display:flex;width:max-content}' +
    '.rs-pg{flex:none;position:relative}' +
    '.rs-pg+.rs-pg{border-left:3px solid #2b7bd6}' +
    '.rs-cap{position:sticky;left:0;display:inline-block;font-size:11px;color:#34495e;background:#eef4fa;padding:2px 8px;border-radius:0 0 6px 0}' +
    '.rs-win{position:relative;overflow:hidden;width:100%}' +
    '.rs-in{position:absolute;left:0;width:100%}' +
    '.rs-in img{position:absolute;left:0;max-width:none;display:block}' +
    '.rs-hl{position:absolute;left:0;right:0;background:rgba(255,207,46,.38);border-top:2px solid #e0a800;border-bottom:2px solid #e0a800;mix-blend-mode:multiply;pointer-events:none}' +
    '.rs-cut{height:6px;background:repeating-linear-gradient(90deg,#b9c6d2 0 8px,transparent 8px 13px);margin:2px 0}' +
    '.rs-nodraw .rs-d{display:none}' +
    '.rstrip .rs-tg{margin-left:auto;font-size:12px;padding:4px 10px;border:1px solid var(--line,#d5dce2);border-radius:14px;background:var(--surface,#fff);color:inherit;cursor:pointer;white-space:nowrap}' +
    '.rs-d{border-bottom:1px solid #e3e9ef}' +
    '.rs-tip{font-size:12px;color:var(--muted,#5b6b78);margin:6px 2px 0}' ;

  function addCss() {
    if (document.getElementById('rs-css')) return;
    var st = document.createElement('style');
    st.id = 'rs-css'; st.textContent = css;
    document.head.appendChild(st);
  }

  function pct(v) { return parseFloat(String(v || '').replace('%', '')) || 0; }

  // 한 쪽(.pg)의 정보: 이미지, 비율, 노란 줄
  function readPage(pg) {
    var crop = pg.querySelector('.crop'), img = crop && crop.querySelector('img');
    if (!crop || !img) return null;
    var ar = (crop.style.aspectRatio || '').split('/').map(function (x) { return parseFloat(x); });
    if (ar.length !== 2 || !ar[0] || !ar[1]) return null;
    var bands = Array.prototype.map.call(crop.querySelectorAll('.hlb'), function (b) {
      // 원래 그릴 때 top-0.5%, height+1% 했으므로 되돌림
      var t = (pct(b.style.top) + 0.5) / 100, h = (pct(b.style.height) - 1) / 100;
      return [t, t + Math.max(h, 0.004)];
    });
    var cap = pg.querySelector('.cap');
    return { img: img, w: ar[0], h: ar[1], bands: bands, side: cap && /옆 쪽/.test(cap.textContent), label: cap ? cap.textContent.split('·')[0].trim() : '' };
  }

  // 그 쪽 표의 첫 줄 위치(=머리글 바로 아래)를 THK_SPECS에서 찾음
  // 이 형번이 속한 표의 첫 줄 위치(=머리글 바로 아래). 한 쪽에 표가 여러 개면 위로 줄 간격이 크게 벌어지는 곳에서 멈춤
  function firstRowTop(model, band) {
    var S = window.THK_SPECS || [];
    var me = null;
    for (var k = 0; k < S.length; k++) {
      var e = S[k];
      if (e.m === model && Math.abs(e.t / e.h - band) < 0.004) { me = e; break; }
    }
    if (!me) return null;
    var ys = [];
    for (var j = 0; j < S.length; j++) { var x = S[j]; if (x.i === me.i) ys.push(x.t / x.h); }
    ys.sort(function (a, b) { return a - b; });
    var cur = me.t / me.h;
    for (var q = ys.length - 1; q >= 0; q--) {
      if (ys[q] >= cur - 0.0005) continue;
      if (cur - ys[q] <= 0.06) cur = ys[q]; else break;
    }
    return cur;
  }

  function windowHtml(p, y0, y1, bands) {
    y0 = Math.max(0, y0); y1 = Math.min(1, y1);
    if (y1 - y0 < 0.005) return '';
    var span = y1 - y0;
    var im = p.img;
    var hl = bands.map(function (b) {
      return '<div class="rs-hl" style="top:' + (b[0] * 100).toFixed(3) + '%;height:' + ((b[1] - b[0]) * 100).toFixed(3) + '%"></div>';
    }).join('');
    return '<div class="rs-win" style="aspect-ratio:' + p.w + '/' + (p.h * span).toFixed(2) + '">' +
      '<div class="rs-in" style="top:-' + (y0 / span * 100).toFixed(4) + '%;height:' + (100 / span).toFixed(4) + '%">' +
      '<img src="' + im.getAttribute('src') + '" alt="" style="top:' + im.style.top + ';left:' + im.style.left + ';width:' + im.style.width + '">' + hl +
      '</div></div>';
  }

  function build() {
    var v = document.getElementById('viewer');
    if (!v || v.hidden) return;
    var imgs = v.querySelector('#imgs');
    var spec = v.querySelector('.spec.one h3.big');
    if (!imgs || !spec || v.querySelector('.rstrip')) return;
    var model = (spec.firstChild && spec.firstChild.nodeType === 3 ? spec.firstChild.nodeValue : spec.textContent).trim();
    var pages = Array.prototype.map.call(imgs.querySelectorAll('.pg'), readPage).filter(Boolean);
    var main = pages.filter(function (p) { return !p.side && p.bands.length; })[0];
    if (!main) return;
    // 형번 줄: 원 쪽의 첫 노란 줄 기준 (여러 줄이면 묶어서)
    var b0 = main.bands[0][0], b1 = main.bands[0][1];
    main.bands.forEach(function (b) { if (b[0] - b1 < 0.03) { b0 = Math.min(b0, b[0]); b1 = Math.max(b1, b[1]); } });
    var top = firstRowTop(model, b0);
    var rowA = b0 - PAD, rowB = b1 + PAD * 2; // 병합 칸 값이 아래로 처질 수 있어 아래쪽은 넉넉히
    var wins;
    // [시작, 끝, 종류, 앞에 자름표시]  종류 d=그림, h=머리글, r=줄
    if (top == null || top > b0 + 0.001) {
      wins = [[rowA - 0.04, rowB, 'r', 0]];
    } else {
      var hs = Math.max(0.02, top - HEAD);
      wins = [[Math.max(0.015, hs - DRAW), hs, 'd', 0]];
      if (b0 - top < 0.05) wins.push([hs, rowB, 'h', 0]);
      else wins.push([hs, top + 0.004, 'h', 0], [rowA, rowB, 'r', 1]);
    }
    var use = pages.filter(function (p) { return p.bands.length || p === main; });
    if (!use.length) return;
    var cols = use.map(function (p) {
      var bands = p.bands.length ? p.bands : [];
      var inner = wins.map(function (w) {
        var h = windowHtml(p, w[0], w[1], bands);
        return h ? (w[3] ? '<div class="rs-cut"></div>' : '') + '<div class="rs-' + w[2] + '">' + h + '</div>' : '';
      }).join('');
      return '<div class="rs-pg" style="width:' + W + 'px"><div class="rs-cap">' + p.label + (p.side ? ' (옆 쪽)' : '') + '</div>' + inner + '</div>';
    }).join('');
    var two = use.length > 1;
    var box = document.createElement('div');
    box.className = 'rstrip';
    var nod = false; try { nod = localStorage.getItem('rs-nodraw') === '1'; } catch (e) { }
    if (nod) box.classList.add('rs-nodraw');
    box.innerHTML = '<div class="rs-h">그림 + 표 머리글 + 이 형번 줄<span>' + (two ? '좌우로 밀어 옆 쪽까지' : '좌우로 밀어서 보기') + '</span>' +
      '<button type="button" class="rs-tg">' + (nod ? '그림 보이기' : '그림 숨기기') + '</button></div>' +
      '<div class="rs-sc"><div class="rs-row">' + cols + '</div></div>' +
      '<div class="rs-tip">' + (two ? '치수표가 두 쪽에 걸쳐 있어, 같은 줄을 옆으로 이어 붙였습니다. 파란 세로선 오른쪽이 옆 쪽입니다. ' : '') +
      '맨 위 그림에서 각 치수 기호(M·W·L·B·C…)가 어디인지 보고, 머리글과 노란 줄의 숫자를 읽으세요. 머리글과 노란 줄 사이 다른 줄은 잘라냈습니다.</div>';
    box.querySelector('.rs-tg').addEventListener('click', function () {
      var on = box.classList.toggle('rs-nodraw');
      this.textContent = on ? '그림 보이기' : '그림 숨기기';
      try { localStorage.setItem('rs-nodraw', on ? '1' : '0'); } catch (e) { }
    });
    imgs.parentNode.insertBefore(box, imgs);
  }

  function init() {
    addCss();
    var v = document.getElementById('viewer');
    if (!v) return;
    var pend = false;
    new MutationObserver(function () {
      if (pend) return; pend = true;
      setTimeout(function () { pend = false; try { build(); } catch (e) { } }, 30);
    }).observe(v, { childList: true, subtree: false, attributes: true, attributeFilter: ['hidden'] });
    try { build(); } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
