/* 근거 페이지: 표 머리글 + 해당 형번 줄만 잘라 좌우로 이어 붙여 보여주기 (폰에서 치수 확인용) */
(function () {
  'use strict';
  var W = 760; // 쪽 하나의 표시 폭(px)
  var HEAD = 0.11; // 머리글로 보여줄 높이(쪽 높이 대비)
  var PAD = 0.022; // 형번 줄 위아래 여유

  var css = '.rstrip{margin:12px 0 6px;min-width:0;max-width:100%;overflow:hidden}' +
    '.rstrip .rs-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 6px;font-size:14px;font-weight:700}' +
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
  function firstRowTop(model, band) {
    var S = window.THK_SPECS || [];
    var me = null;
    for (var k = 0; k < S.length; k++) {
      var e = S[k];
      if (e.m === model && Math.abs(e.t / e.h - band) < 0.004) { me = e; break; }
    }
    if (!me) return null;
    var top = 1;
    for (var j = 0; j < S.length; j++) {
      var x = S[j];
      if (x.i === me.i && x.t / x.h < top) top = x.t / x.h;
    }
    return top;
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
    if (top == null || top > b0 + 0.001) {
      wins = [[rowA - 0.04, rowB]];
    } else if (b0 - top < 0.05) {
      wins = [[top - HEAD, rowB]];
    } else {
      wins = [[top - HEAD, top + 0.004], [rowA, rowB]];
    }
    var use = pages.filter(function (p) { return p.bands.length || p === main; });
    if (!use.length) return;
    var cols = use.map(function (p) {
      var bands = p.bands.length ? p.bands : [];
      var inner = wins.map(function (w, k) { return (k ? '<div class="rs-cut"></div>' : '') + windowHtml(p, w[0], w[1], bands); }).join('');
      return '<div class="rs-pg" style="width:' + W + 'px"><div class="rs-cap">' + p.label + (p.side ? ' (옆 쪽)' : '') + '</div>' + inner + '</div>';
    }).join('');
    var two = use.length > 1;
    var box = document.createElement('div');
    box.className = 'rstrip';
    box.innerHTML = '<div class="rs-h">표 머리글 + 이 형번 줄만 보기<span>' + (two ? '좌우로 밀어 옆 쪽까지 이어서 읽기' : '좌우로 밀어서 보기') + '</span></div>' +
      '<div class="rs-sc"><div class="rs-row">' + cols + '</div></div>' +
      '<div class="rs-tip">' + (two ? '치수표가 두 쪽에 걸쳐 있어, 같은 줄을 옆으로 이어 붙였습니다. 파란 세로선 오른쪽이 옆 쪽입니다. ' : '') +
      '머리글과 노란 줄 사이에 다른 줄은 잘라냈습니다. 전체 쪽은 아래 그림에서 보세요.</div>';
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
