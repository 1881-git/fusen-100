/* 晋升考核修复回归测试：node test_promo_exam_fix.js */
var fs = require('fs'), path = require('path');
global.window = global;
function mkEl() {
  return {
    style: {}, innerHTML: '', textContent: '', children: [],
    classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
    setAttribute: function () {}, getAttribute: function () { return null; },
    appendChild: function () {}, removeChild: function () {}, focus: function () {},
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}
  };
}
global.document = {
  getElementById: function () { return mkEl(); }, querySelector: function () { return null; },
  querySelectorAll: function () { return []; }, createElement: function () { return mkEl(); },
  addEventListener: function () {}, body: mkEl(), documentElement: mkEl()
};
global.localStorage = {
  _d: {},
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
  setItem: function (k, v) { this._d[k] = String(v); },
  removeItem: function (k) { delete this._d[k]; }
};

var base = path.join(__dirname, 'js');
['data-regions', 'data-family', 'data-politics', 'data-edu', 'data-exam', 'data-career',
  'data-finance', 'data-events', 'data-job-events', 'data-events-more', 'engine', 'fix-promo-exam'
].forEach(function (f) { eval(fs.readFileSync(path.join(base, f + '.js'), 'utf8')); });

var G = global.G;
G.toast = function () {};

var pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); }
}

(function () {
  var s = { pending: null };
  G.PROMO_EXAM_GUARD.install(s);
  var quiz = { kind: 'quiz', title: '晋升考试' };
  s.pending = quiz;
  s.pending = { kind: 'choice', title: '随机事件' };
  ok(s.pending && s.pending.kind === 'choice', '用例1a 新弹窗正常显示');
  s.pending = null;
  ok(s.pending === quiz, '用例1b 弹窗关闭后考核题自动还原');
  s.pending = null;
  ok(s.pending === null, '用例1c 考核题交卷后不会重复还原');
})();

(function () {
  var s = { pending: null, dead: false, job: { special: 'civil', rankI: 4, examPending: true, lastRankCheckYear: 2030 } };
  G.PROMO_EXAM_GUARD.revive(s);
  ok(s.job.examPending === true && s.job.lastRankCheckYear === null, '用例2 公务员职级考核可重新触发');
})();

(function () {
  var s = { pending: null, dead: false, job: { special: '', rankI: 0, examPending: true, lastPromoYear: 2030, ladder: [{ n: 'a', mode: 'exam' }, { n: 'b', mode: 'auto' }] } };
  G.PROMO_EXAM_GUARD.revive(s);
  ok(s.job.examPending === true && s.job.lastPromoYear === null, '用例3 军队/事业编考试晋升可重新触发');
})();

(function () {
  var s = { pending: { kind: 'choice' }, dead: false, job: { special: 'civil', rankI: 4, examPending: true, lastRankCheckYear: 2030 } };
  G.PROMO_EXAM_GUARD.revive(s);
  ok(s.job.lastRankCheckYear === 2030, '用例4 当前有弹窗时保持原状');
})();

function drainState() {
  var guard = 0;
  while (G.state && G.state.pending && guard++ < 60) {
    var p = G.state.pending;
    try {
      if (p.kind === 'quiz') G.resolvePending(p.questions.map(function () { return Math.random() < 0.5 ? 0 : 1; }));
      else if (p.kind === 'choice' || p.kind === 'daily') G.resolvePending(0);
      else G.resolvePending(null);
    } catch (e) {
      console.log('  弹窗处理异常：' + e.message);
      try { G.state.pending = null; } catch (e2) {}
      break;
    }
  }
}

function runSim(years) {
  G.newGame({});
  var s = G.state, guard = 0;
  while (s && !s.dead && s.age < 22 && guard++ < 400) { G.advance('month'); drainState(); s = G.state; }
  for (var i = 0; i < years * 12 && s && !s.dead; i++) { G.advance('month'); drainState(); s = G.state; }
  if (!s) return null;
  return { age: s.age, dead: s.dead, money: Math.round(s.st.money), rep: Math.round(s.st.rep), log: s.log.length };
}

[5, 10].forEach(function (y) {
  var r = runSim(y);
  ok(!!r, y + ' 年自动模拟完成', r ? '年龄=' + r.age + ' 死亡=' + r.dead + ' 存款=' + r.money + ' 声望=' + r.rep + ' 日志=' + r.log : '');
});

console.log('\n合计：通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exitCode = fail ? 1 : 0;
