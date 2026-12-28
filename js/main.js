/* ==========================================================
   启动入口
   ========================================================== */
(function () {
  var G = window.G;

  /* 出错时把原因显示在页面上，避免"白屏无提示" */
  function showFatal(msg) {
    var el = document.getElementById('fatal');
    if (!el) return;
    el.textContent = '运行出错：' + msg;
    el.style.display = 'block';
  }
  window.addEventListener('error', function (e) {
    showFatal((e.message || '未知错误') + (e.filename ? '（' + e.filename.split('/').pop() + ':' + e.lineno + '）' : ''));
  });

  document.addEventListener('DOMContentLoaded', function () {
    try {
      if (!G || !G.UI) { showFatal('脚本未加载完成，请刷新页面'); return; }
      G.UI.init();
      window.Game = G;
    } catch (err) {
      showFatal(err && err.message ? err.message : String(err));
    }
  });
})();
