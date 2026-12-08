/* 근거 페이지: 두 쪽에 걸친 표를 폰·좁은 화면에서도 좌우로 나란히 (같은 줄이 같은 높이) */
(function () {
  'use strict';
  var css = '@media (max-width:1279px){' +
    '.imgs.two{display:flex;gap:0;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;padding-bottom:4px}' +
    '.imgs.two>.pg{flex:0 0 94%;min-width:0}' +
    '.imgs.two>.pg+.pg{border-left:3px solid #2b7bd6;padding-left:4px}' +
    '}' +
    '.sp-tip{display:none;font-size:12px;color:var(--muted,#5b6b78);margin:2px 2px 6px}' +
    '@media (max-width:1279px){.sp-tip{display:block}}';
  function init() {
    var st = document.createElement('style'); st.id = 'sp-css'; st.textContent = css; document.head.appendChild(st);
    var v = document.getElementById('viewer'); if (!v) return;
    function tip() {
      var two = v.querySelector('.imgs.two');
      if (!two || v.querySelector('.sp-tip')) return;
      var d = document.createElement('div'); d.className = 'sp-tip';
      d.textContent = '두 쪽을 옆으로 나란히 붙였습니다. 좌우로 밀면 옆 쪽의 같은 줄이 이어집니다. 폰을 가로로 돌리거나 두 손가락으로 확대해서 보세요.';
      two.parentNode.insertBefore(d, two);
    }
    new MutationObserver(function () { setTimeout(tip, 30); }).observe(v, { childList: true });
    tip();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
