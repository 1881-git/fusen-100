/* ==========================================================
   晋升考核弹窗保护（v19 修复）
   解决「考试型晋升卡死」的两个根因，不改动 engine.js：
   1. 月度结算弹出的考核题被随后的年度随机事件/政治事件覆盖而永久丢失；
   2. 刷新页面或旧存档残留 job.examPending = true 时考核题不再出现。
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});
  if (G.PROMO_EXAM_GUARD) return;

  /* 给状态对象的 pending 加拦截：被覆盖的考核题暂存，弹窗关闭后还原 */
  function install(s) {
    if (!s || typeof s !== 'object') return s;
    if (s.__promoExamGuard) return s;
    var current = s.pending;
    var backup = null;
    Object.defineProperty(s, '__promoExamGuard', { value: true, enumerable: false, writable: true, configurable: true });
    Object.defineProperty(s, 'pending', {
      enumerable: true,
      configurable: true,
      get: function () { return current; },
      set: function (v) {
        if (current && current.kind === 'quiz' && v && v.kind !== 'quiz') {
          backup = current;
        } else if (!v && backup) {
          v = backup;
          backup = null;
        }
        current = v;
      }
    });
    return s;
  }

  /* 残留 examPending 且无弹窗：重置当年评估标记，让引擎自行重新出题 */
  function reviveExam(s) {
    if (!s || s.dead || s.pending) return;
    var job = s.job;
    if (!job || !job.examPending) return;
    if (job.special === 'civil') {
      var ranks = G.CIVIL_RANKS || [];
      var rk = ranks[job.rankI];
      if (!rk || rk.mode !== 'exam' || job.rankI >= ranks.length - 1) { job.examPending = false; return; }
      job.lastRankCheckYear = null;
      return;
    }
    var ladder = job.ladder;
    if (!ladder || job.rankI >= ladder.length - 1) { job.examPending = false; return; }
    if (!ladder[job.rankI] || ladder[job.rankI].mode !== 'exam') { job.examPending = false; return; }
    job.lastPromoYear = null;
  }

  var _newGame = G.newGame;
  if (typeof _newGame === 'function') {
    G.newGame = function () {
      var s = _newGame.apply(this, arguments);
      install(s || G.state);
      return s;
    };
  }

  var _load = G.load;
  if (typeof _load === 'function') {
    G.load = function () {
      var r = _load.apply(this, arguments);
      if (G.state) { install(G.state); reviveExam(G.state); }
      return r;
    };
  }

  var _migrate = G.migrate;
  if (typeof _migrate === 'function') {
    G.migrate = function (s) {
      install(s);
      return _migrate.apply(this, arguments);
    };
  }

  var _nextGeneration = G.nextGeneration;
  if (typeof _nextGeneration === 'function') {
    G.nextGeneration = function () {
      var s = _nextGeneration.apply(this, arguments);
      install(s || G.state);
      return s;
    };
  }

  var _advance = G.advance;
  if (typeof _advance === 'function') {
    G.advance = function () {
      var s = G.state;
      install(s);
      reviveExam(s);
      return _advance.apply(this, arguments);
    };
  }

  var _resolvePending = G.resolvePending;
  if (typeof _resolvePending === 'function') {
    G.resolvePending = function () {
      install(G.state);
      var r = _resolvePending.apply(this, arguments);
      var s = G.state;
      install(s);
      reviveExam(s);
      return r;
    };
  }

  G.PROMO_EXAM_GUARD = { install: install, revive: reviveExam };
})();
