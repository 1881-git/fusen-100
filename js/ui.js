/* ==========================================================
   界面层：渲染、弹窗、交互
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});
  var UI = G.UI = {};
  var tab = 'life';
  var logFilter = 'personal';
  var logQuery = '';
  var logOpenYears = {}; /* 年份 -> 是否展开（默认仅最近一年展开） */
  var seenActions = null; /* 已见过的主动行动 key 集合，用于「新」标记 */
  var actionsReturn = null; /* v21：从主动行动进入子流程（考试/选择/相亲/招聘等）时记下原分类，子流程结束（完成或取消）后回到行动弹窗 */
  var setup = null;

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  G.esc = esc;

  /* ---------------- toast ---------------- */
  G.toast = function (msg, type) {
    var layer = $('toast-layer');
    if (!layer) return;
    var d = document.createElement('div');
    d.className = 'toast' + (type ? ' ' + type : '');
    d.textContent = msg;
    layer.appendChild(d);
    setTimeout(function () { d.style.opacity = '0'; d.style.transition = 'opacity .3s'; }, 2200);
    setTimeout(function () { d.remove(); }, 2600);
  };

  /* ---------------- 顶部 ---------------- */
  function renderTop() {
    var s = G.state;
    $('clock').innerHTML =
      '<span class="clock-date">' + G.fmtDate(s.date) + '</span>' +
      '<span class="clock-age">' + s.age + ' 岁 · ' + G.phaseName(s) + ' · ' + G.zodiac(s.born.y) + '</span>';

    var st = s.st;
    function bar(v, color) { return '<span class="v-bar"><i style="width:' + U.clamp(v, 0, 100) + '%;background:' + color + '"></i></span>'; }
    var hpColor = st.hp > 60 ? '#7fa07f' : st.hp > 30 ? '#c9a24a' : '#b0544a';
    var stressColor = st.stress > 70 ? '#b0544a' : st.stress > 40 ? '#c9a24a' : '#8fa89a';
    var corrColor = st.corr > 60 ? '#b0544a' : st.corr > 30 ? '#c9a24a' : '#64705e';
    $('vitals').innerHTML =
      '<div class="vital"><span class="v-label">健康</span>' + bar(st.hp, hpColor) + '<span class="v-val">' + Math.round(st.hp) + '</span></div>' +
      '<div class="vital"><span class="v-label">压力</span>' + bar(st.stress, stressColor) + '<span class="v-val">' + Math.round(st.stress) + '</span></div>' +
      '<div class="vital"><span class="v-label">金钱</span><span class="v-val">' + (st.money < 0 ? '-' : '') + '¥' + U.money(Math.abs(st.money)) + '</span></div>' +
      '<div class="vital"><span class="v-label">声誉</span>' + bar(st.rep + 50, '#a3805a') + '<span class="v-val">' + Math.round(st.rep) + '</span></div>' +
      '<div class="vital"><span class="v-label">廉政</span>' + bar(100 - st.corr, corrColor) + '<span class="v-val">' + Math.round(st.corr) + '</span></div>';
  }

  /* ---------------- 属性 ---------------- */
  function attrRow(label, v, max, color) {
    return '<div class="attr-row"><div class="attr-top"><span>' + label + '</span><span>' + (Math.round(v * 10) / 10).toFixed(1) + '</span></div>' +
      '<div class="attr-bar"><i style="width:' + U.clamp(v / (max || 100) * 100, 0, 100) + '%;background:' + color + '"></i></div></div>';
  }

  function renderAttrs() {
    var s = G.state, a = s.attrs;
    var html = '<div class="attr-grid">' +
      attrRow('智力', a.int, 100, 'linear-gradient(90deg,#8fa9c4,#5f7f9e)') +
      attrRow('体质', a.con, 100, 'linear-gradient(90deg,#a8bfa4,#6f9268)') +
      attrRow('魅力', a.cha, 100, 'linear-gradient(90deg,#e2cabe,#b4785f)') +
      attrRow('情商', a.eq, 100, 'linear-gradient(90deg,#d4c6e0,#8d76a8)') +
      attrRow('品德', a.mor, 100, 'linear-gradient(90deg,#e0cb9a,#bd9a52)') +
      attrRow('运气', a.luck, 100, 'linear-gradient(90deg,#c9d6d6,#7e9b9b)') +
      '</div><div class="attr-sep"></div>';

    var eduTxt = s.edu.degree + (s.edu.major ? ' · ' + s.edu.major : '');
    html += '<div class="stat-list">' +
      '<div class="stat-line"><span>学历</span><b>' + esc(eduTxt) + '</b></div>' +
      '<div class="stat-line"><span>出生地</span><b>' + esc(s.loc.county) + '</b></div>' +
      '<div class="stat-line"><span>家庭</span><b>' + esc(s.fam.clsName) + '</b></div>' +
      '<div class="stat-line"><span>现金</span><b class="money">¥' + (s.st.money < 0 ? '-' : '') + U.money(Math.abs(s.st.money)) + '</b></div>' +
      '<div class="stat-line"><span>荣誉</span><b>' + s.honors.length + ' 项</b></div>' +
      '</div>';
    $('attrs-body').innerHTML = html;
  }

  /* ---------------- 目标 ---------------- */
  function goals() {
    var s = G.state, list = [];
    if (s.age < 6) list = [{ t: '健康长大', d: true }, { t: '上幼儿园', d: s.age >= 3 }];
    else if (s.phase === 'primary' || s.phase === 'junior') list = [
      { t: '读完小学、初中', d: s.phase === 'junior' },
      { t: '中考考上高中', d: ['high', 'college', 'grad', 'work'].indexOf(s.phase) >= 0 }
    ];
    else if (s.phase === 'high') list = [
      { t: '完成文理分科', d: !!s.edu.track },
      { t: '参加高考', d: !!s.flags.gaokaoScore },
      { t: '考上大学', d: !!s.edu.uni }
    ];
    else if (s.phase === 'college' || s.phase === 'grad') list = [
      { t: '修满学分（' + s.edu.credits + '/' + (s.edu.totalSem * 6) + '）', d: s.edu.credits >= s.edu.totalSem * 6 * 0.85 },
      { t: '完成毕业论文', d: s.edu.thesis },
      { t: '拿到 offer', d: !!s.job }
    ];
    else {
      if (!s.job) list.push({ t: '找到一份工作', d: false });
      else list.push({ t: '当前：' + s.job.rankName, d: true });
      if (!s.marriage && s.age >= G.marryAge(s)) list.push({ t: '结婚成家', d: false });
      if (s.marriage) list.push({ t: '经营好家庭', d: true });
      if (s.job && s.job.rankI < s.job.ladder.length - 1) list.push({ t: '晋升：' + s.job.ladder[s.job.rankI + 1].n, d: false });
      if (s.st.corr > 50) list.push({ t: '降低廉政风险', d: false });
      if (s.age >= 55) list.push({ t: '安度晚年', d: false });
    }
    return list;
  }

  function renderGoals() {
    var s = G.state;
    var html = '<div class="goal-title">' + (s.dead ? '人生已落幕' : G.phaseName(s) + '阶段') + '</div><ul>';
    if (G.guideSteps && s.age < 30 && !s.marriage) {
      G.guideSteps(s).slice(0, 4).forEach(function (g) {
        html += '<li class="' + (g.d ? 'done' : '') + '">引导：' + esc(g.t) + '</li>';
      });
    }
    if (G.planProgress) {
      var pp = G.planProgress(s);
      if (pp && s.life && s.life.plan.year === s.date.y) html += '<li class="' + (pp.done ? 'done' : '') + '">年度目标：' + esc(pp.goal.n) + ' ' + Math.round(pp.pct * 100) + '%</li>';
    }
    if (s.life && s.life.romance && s.life.romance.cand) {
      html += '<li>恋爱期：与' + esc(s.life.romance.cand.name) + ' · ' + ['相识','约会交往','确定关系','见家长','订婚'][s.life.romance.stage] + ' · 好感' + Math.round(s.life.romance.affection) + '</li>';
    }
    goals().forEach(function (g) {
      html += '<li class="' + (g.d ? 'done' : '') + '">' + esc(g.t) + '</li>';
    });
    html += '</ul>';
    $('goal-body').innerHTML = html;
  }

  /* 身份文案：婴儿/学生不再显示「待业」 */
  function jobStatusText(s) {
    if (s.job) return (s.job.org || s.job.company || '') + ' · ' + s.job.rankName +
      (s.job.concurrent && s.job.concurrent.length ? '（兼' + s.job.concurrent.join('、') + '）' : '');
    if (s.flags.retired) return '已退休' + ((s.retireJob || s.lastJob) ? '（' + (s.retireJob || s.lastJob).rankName + '）' : '');
    if (s.biz) return '经营' + s.biz.typeName;
    if (s.lastJob && s.age >= 50) return '曾任' + (s.lastJob.org ? s.lastJob.org + ' · ' : '') + s.lastJob.rankName; /* v10 不再显示无业 */
    if (s.age < 3) return '婴幼儿';
    if (s.phase === 'preschool') return '幼儿园在读';
    if (G.isStudent(s)) return '在校就读';
    if (s.age < 16) return '未成年';
    return '待业';
  }

  /* ---------------- 人生主视图 ---------------- */
  function renderLife() {
    var s = G.state;
    var eduLine = s.edu.uni ? (s.edu.uni + ' · ' + s.edu.major + ' · ' + s.edu.degree)
      : (s.edu.school ? (s.edu.school + ' · ' + s.edu.level) : (s.edu.degree === '无' ? '尚未入学' : s.edu.degree));
    var jobLine = jobStatusText(s);
    var lastStory = s.log.length ? s.log[0].text : '';

    $('life-hero').innerHTML =
      '<div class="hero">' +
      '<div class="hero-top">' +
      '<div class="hero-avatar"><img src="' + G.avatar(s.name) + '" alt="头像" /></div>' +
      '<div class="hero-id">' +
      '<div class="hero-name">' + esc(s.name) + '<button class="name-edit" data-act="rename">改名</button></div>' +
      '<div class="hero-meta">' + s.gender + ' · ' + s.age + ' 岁 · ' + esc(G.locName(s)) +
      ' · ' + esc(s.fam.clsName) + '（' + esc(s.fam.structName) + '）</div>' +
      '<div class="hero-meta">' + esc(eduLine) + '</div>' +
      '<div class="hero-meta">' + esc(jobLine) + '</div>' +
      '</div>' +
      '<div class="hero-phase"><span class="phase-badge' + (s.st.hp < 35 ? ' warn' : '') + '">' + G.phaseName(s) + '</span>' +
      '<span class="hero-meta">' + G.fmtShort(s.date) + ' · 第 ' + s.stat.days + ' 天</span></div>' +
      '</div>' +
      '<div class="hero-story">' + esc(lastStory) + '</div>' +
      '</div>';

    /* 时间推进按钮 */
    var btns = '<button class="time-btn primary" data-act="adv" data-k="day"><b>1天</b><small>一天 · 随机触发今日事件</small></button>' +
      '<button class="time-btn" data-act="adv" data-k="ten"><b>10天</b><small>十天 · 可能触发随机事件</small></button>' +
      '<button class="time-btn" data-act="adv" data-k="month"><b>一个月</b><small>30天 · 月度结算</small></button>' +
      '<button class="time-btn" data-act="adv" data-k="quarter"><b>一个季度</b><small>90天 · 三次月度结算</small></button>';
    btns += '<button class="time-btn adv-event" data-act="adv-event"><b>推进到下一个重要事件</b><small>' +
      (s.age < 16 ? '幼年快进 · 遇到抉择自动停下' : '最多推进 2 年 · 遇到事件自动停下') + '</small></button>';
    var acts = G.actions();
    if (acts.length) {
      var newCount = acts.filter(function (a) { return isNewAction(a); }).length;
      btns += '<button class="time-btn" data-act="open-actions"><b>主动行动' +
        (newCount ? '<span class="new-badge">' + newCount + ' 新</span>' : '') +
        '</b><small>' + acts.length + ' 项可选 · 按类别分组</small></button>';
    }
    if (G.aiEvent && !s.dead) {
      btns += '<button class="time-btn" data-act="ai-event"><b>AI人生事件</b>' +
        '<small>Qwen 现编一段专属剧情 · 约十几秒</small></button>';
    }
    $('life-actions').innerHTML = btns;

    renderLogs();
  }

  /* 宏观日志识别：各党派自动发布的政策、执政党选举、干部调整等与个人无关的刷屏记录。
     玩家亲自发布/投票/当选的记录不算宏观。 */
  function isMacroLog(l) {
    var t = l.text || '';
    if (/^你/.test(t)) return false;
    if (/【执政党选举】/.test(t)) return true;
    if (/在全国发布政策|在.+发布政策「/.test(t) && !/你代表/.test(t)) return true;
    if (/^今年干部调整/.test(t)) return true;
    if (/群众投票结果|公信力(上升|下降|跌)/.test(t) && !/你/.test(t)) return true;
    return false;
  }
  G.isMacroLog = isMacroLog;

  function renderLogs() {
    var s = G.state;
    var q = logQuery.trim();
    var list = s.log.filter(function (l) {
      if (q && l.text.indexOf(q) < 0) return false;
      if (logFilter === 'personal') return !isMacroLog(l);
      if (logFilter === 'macro') return isMacroLog(l);
      if (logFilter === 'all') return true;
      return l.tag === logFilter;
    });
    var macroCount = s.log.filter(isMacroLog).length;
    var countEl = $('log-macro-count');
    if (countEl) countEl.textContent = macroCount ? '（' + macroCount + '）' : '';
    if (!list.length) {
      $('log-list').innerHTML = '<div class="empty">' + (q ? '没有找到包含「' + esc(q) + '」的记录' : '还没有记录') + '</div>';
      return;
    }
    /* 按年分组折叠：搜索时全部展开；否则默认只展开最近一年 */
    var years = [], byYear = {};
    list.forEach(function (l) {
      if (!byYear[l.y]) { byYear[l.y] = []; years.push(l.y); }
      byYear[l.y].push(l);
    });
    var html = '';
    years.forEach(function (y, yi) {
      var items = byYear[y];
      var open = q ? true : (logOpenYears[y] != null ? logOpenYears[y] : yi === 0);
      html += '<div class="log-year' + (open ? ' open' : '') + '">' +
        '<button class="log-year-head" data-act="log-year" data-y="' + y + '" aria-expanded="' + open + '">' +
        '<span class="ly-arrow">' + (open ? '▾' : '▸') + '</span>' +
        '<span class="ly-title">' + y + ' 年</span>' +
        '<span class="ly-age">' + (items[0].age != null ? items[0].age + ' 岁' : '') + '</span>' +
        '<span class="ly-count">' + items.length + ' 条</span></button>';
      if (open) {
        html += '<div class="log-year-body">';
        items.forEach(function (l) {
          html += '<div class="log-item"><div class="log-when">' + (l.m < 10 ? '0' + l.m : l.m) + '月</div>' +
            '<div class="log-body"><span class="log-tag ' + (isMacroLog(l) ? 'macro' : l.tag) + '">' +
            (isMacroLog(l) ? '宏观' : tagName(l.tag)) + '</span>' + esc(l.text) + '</div></div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    $('log-list').innerHTML = html;
  }

  function tagName(t) {
    return { edu: '学业', work: '事业', family: '家庭', event: '事件', corruption: '廉政', health: '健康' }[t] || '人生';
  }

  /* ---------------- 学业 ---------------- */
  function diplomasCard(s) {
    var list = (s.edu && s.edu.diplomas) || [];
    var h = '<div class="card diploma-card"><div class="card-head"><h3>学历证书 · 个人档案</h3>' +
      '<div class="card-tools"><span class="tag gold">' + list.length + ' 本</span></div></div>';
    if (!list.length) {
      h += '<div class="empty">暂无学历证书。大专及以上每取得/晋升一次学历，都会颁发毕业证书并存入个人档案。</div>';
    } else {
      h += '<div class="diploma-grid">';
      list.slice().reverse().forEach(function (d) {
        h += '<div class="diploma"><div class="diploma-seal">证</div><div class="diploma-main">' +
          '<div class="diploma-name">' + esc(d.name) + '</div>' +
          '<div class="diploma-meta">' + esc(d.level || '') + (d.major ? ' · ' + esc(d.major) : '') + ' · ' + esc(d.school || '—') + '</div>' +
          '<div class="diploma-when">' + d.year + ' 年颁发 · ' + d.age + ' 岁 · ' + esc(d.type || '全日制') + '</div>' +
          '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  function renderEdu() {
    var s = G.state, e = s.edu;
    var html = '<div class="card"><div class="card-head"><h3>学业概览</h3></div><div class="kv-grid">' +
      '<div class="kv"><span class="k">当前学历</span><span class="v">' + esc(e.degree) + '</span></div>' +
      '<div class="kv"><span class="k">就读学校</span><span class="v">' + esc(e.uni || e.school || '—') + '</span></div>' +
      '<div class="kv"><span class="k">专业</span><span class="v">' + esc(e.major || '—') + '</span></div>' +
      '<div class="kv"><span class="k">文理分科</span><span class="v">' + esc((e.track === '文科' || e.track === '理科') ? e.track : (e.track === '中专' || e.track === '技校' ? '中职（无文理分科）' : '—')) + '</span></div>' +
      '<div class="kv"><span class="k">中考成绩</span><span class="v">' + (s.flags.zhongkaoScore ? s.flags.zhongkaoScore + ' 分（答对 ' + (s.flags.zhongkaoRight || 0) + '/' + (s.flags.zhongkaoTotal || 8) + '）' : '—') + '</span></div>' +
      '<div class="kv"><span class="k">高考成绩</span><span class="v">' + (s.flags.gaokaoScore ? s.flags.gaokaoScore + ' 分（答对 ' + (s.flags.gaokaoRight || 0) + '/' + (s.flags.gaokaoTotal || 10) + '）' : '—') + '</span></div>' +
      '<div class="kv"><span class="k">挂科次数</span><span class="v">' + e.failCount + '</span></div>' +
      '<div class="kv"><span class="k">当前阶段</span><span class="v">' + esc(G.phaseName(s)) + (s.phase === 'high' ? ' · 复读 ' + G.repeatCountOf(s) + '/2 次' : '') + '</span></div>' +
      '</div>';

    if (e.uni && e.totalSem > 0) {
      var req = e.totalSem * 6;
      html += '<div class="hr"></div><div class="section-title">学分进度</div>' +
        '<div class="row"><div class="row-main"><div class="row-title">已修 ' + e.credits + ' / ' + req + ' 学分</div>' +
        '<div class="row-sub">共 ' + e.totalSem + ' 个学期，已完成 ' + e.semIndex + ' 个</div>' +
        '<div class="meter"><i style="width:' + U.clamp(e.credits / req * 100, 0, 100) + '%"></i></div></div></div>';

      if (e.semesterLog.length) {
        html += '<div class="hr"></div><div class="section-title">学期成绩</div><div class="sem-grid">';
        e.semesterLog.forEach(function (x) {
          html += '<div class="sem-item ' + (x.score >= 60 ? 'pass' : 'fail') + '"><div class="s-name">' + x.name + '</div>' +
            '<div class="s-val">' + x.score + '</div><div class="s-name">学分 +' + x.credits + '</div></div>';
        });
        html += '</div>';
      }
    } else if (e.uni) {
      html += '<div class="hr"></div><div class="row"><div class="row-main">' +
        '<div class="row-title">' + esc(e.uni) + ' · 已毕业</div>' +
        '<div class="row-sub">' + esc(e.degree) + (e.major ? ' · ' + esc(e.major) : '') + (e.gradYear ? ' · ' + e.gradYear + ' 年毕业' : '') + '（学分已修满，不再显示学期进度）</div>' +
        '</div><div class="row-right"><span class="tag green">毕业</span></div></div>';
    } else if (e.school) {
      html += '<div class="hr"></div><div class="row"><div class="row-main">' +
        '<div class="row-title">' + esc(e.school) + '</div>' +
        '<div class="row-sub">' + G.SCHOOL_TIER_NAME[e.tier] + ' · 在校时间 ' + (e.stageStart || '—') + ' 年至今</div>' +
        '</div><div class="row-right"><span class="tag blue">' + esc(e.level) + '</span></div></div>';
    }
    html += '</div>';

    /* 证书 */
    var certs = s.certs.length ? s.certs.map(function (c) {
      return '<span class="tag green">' + esc(c.name) + '（' + c.year + '）</span>';
    }).join('') : '<span class="note">暂无</span>';
    html += '<div class="card"><div class="card-head"><h3>职业资格证书</h3></div><div>' + certs + '</div>' +
      '<div class="note" style="margin-top:8px">证书红利：相关证书解锁岗位、持证入职薪资+8%、在职相关涨薪6%、晋升考核加分、转业安置每证+2万元。现役只考军内可用证书，退役后兑现。</div></div>';

    /* 自考成人大学进度 */
    if (s.selfStudy) {
      var ss = s.selfStudy;
      html += '<div class="card"><div class="card-head"><h3>自考成人大学</h3>' +
        '<div class="card-tools"><span class="tag ' + (ss.active ? 'green' : '') + '">' + (ss.active ? '在读' : '已毕业') + '</span></div></div>' +
        '<div class="kv-grid">' +
        kv('自考专业', esc(ss.major)) +
        kv('考期进度', ss.semIndex + ' / ' + ss.totalSem + ' 个考期') +
        kv('入学年份', ss.startedYear + ' 年') +
        kv('毕业证书', ss.active ? '通过全部考期后颁发成人高等教育大专毕业证书' : '已颁发并存入个人档案') +
        '</div>' +
        '<div class="row" style="margin-top:10px"><div class="row-main"><div class="meter"><i style="width:' + U.clamp(ss.semIndex / ss.totalSem * 100, 0, 100) + '%"></i></div></div></div>' +
        '<div class="note" style="margin-top:8px">自考为半工半读，可正常上班；每年 1 月、6 月各一次考期，单科挂科需补考。</div></div>';
    }
    html += diplomasCard(s);

    $('edu-body').innerHTML = html;
  }

  /* ---------------- 事业 ---------------- */
  function kv(k, v) { return '<div class="kv"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'; }

  function renderCivilJob(s, j) {
    var h = '';
    var lvName = G.civilLvName(j.lv);
    h += '<div class="note" style="margin-bottom:8px">现任职务：<b>' + esc(G.civilFullTitle ? G.civilFullTitle(s, j) : (j.posTitle || j.rankTitle || '')) + '</b>' +
      (j.concurrent && j.concurrent.length ? '（兼任' + esc(j.concurrent.join('、')) + '）' : '') +
      ' · 职级 ' + esc(j.rankTitle || '') + ' · ' + esc(lvName) +
      (G.policeRankOf && G.policeRankOf(j) ? ' · 警衔 ' + esc(G.policeRankOf(j)) : '') +
      ' · ' + esc(G.civilTenureText ? G.civilTenureText(s, j) : '') + '</div>';
    h += '<div class="kv-grid">' +
      kv('所属系统', esc(j.orgTypeName || G.civilSystemName(j.orgType) || '政府系统')) +
      kv('政治面貌', esc(G.partyNameOf ? G.partyNameOf(s) : '群众')) +
      kv('所属党派支持', (G.isPartyMember && G.isPartyMember(s)) ? Math.round(G.partySupportOf(s)) + ' / 100' : '—（无党派）') +
      kv('组织评价', (j.orgLuck || 1) >= 1.2 ? '高（职数较宽裕）' : (j.orgLuck || 1) <= 0.75 ? '低（职数紧张）' : '中') +
      kv('专业匹配', j.majorMatch === null || j.majorMatch === undefined ? '专业不限' : j.majorMatch ? '专业对口' : '专业不对口（晋升打折）') +
      kv('考核绩效分', Math.round(j.perf || 60) + ' 分') +
      kv('跨系统经历', (j.crossSystems || 0) + ' 次') +
      kv('单位', esc(j.org || '—')) +
      kv('单位层级', esc(G.CIVIL_ORG_LEVEL_NAME[j.orgLevel] || '—')) +
      kv('现任职务全称', '<b>' + esc(G.civilFullTitle ? G.civilFullTitle(s, j) : (j.posTitle || '—')) + '</b>') +
      kv('领导职务', esc(j.posTitle || '—（职级序列）')) +
      (G.policeRankOf && G.policeRankOf(j) ? kv('警衔', esc(G.policeRankOf(j))) : '') +
      kv('任现职时间', esc(G.civilTenureText ? G.civilTenureText(s, j) : '—')) +
      kv('职级', esc(j.rankTitle || '')) +
      kv('级别', '<b>' + lvName + '</b>') +
      kv('月薪', '¥' + U.money(j.salary)) +
      kv('现职级年限', Math.floor(j.months / 12) + ' 年 ' + (j.months % 12) + ' 个月') +
      kv('任现职务年限', j.posI >= 0 ? Math.floor(j.posMonths / 12) + ' 年 ' + (j.posMonths % 12) + ' 个月' : '—（未任领导职务）') +
      kv('兼任', j.concurrent && j.concurrent.length ? esc(j.concurrent.join('、')) : '—') +
      kv('廉政风险', Math.round(s.st.corr) + ' / 100') +
      kv('身份状态', j.civilProbation > 0 ? '试用期（还剩 ' + j.civilProbation + ' 个月）' : '正式公务员') +
      kv('录用通道', j.xuandiao ? '选调生' + (j.grassrootsMonths > 0 ? '（基层锻炼还剩 ' + j.grassrootsMonths + ' 个月）' : '') : '公开招考') +
      kv('上年度考核', j.lastGrade ? esc(j.lastGrade) + '（' + j.lastGradeYear + '年）' : '—（入职首年）') +
      kv('交流锻炼', (j.secondments || 0) + ' 次') +
      (j.lastDiscipline ? kv('处分记录', esc(j.lastDiscipline) + '（' + j.lastDisciplineYear + '年）') : '') +
      '</div>';
    /* v15 月薪构成 */
    if (G.civilPayBreakdown) {
      var pb = G.civilPayBreakdown(j);
      h += '<div class="note" style="margin-top:6px">月薪构成（约占）：级别工资 ¥' + U.money(pb.levelPay) + ' + 职务（职级）工资 ¥' + U.money(pb.postPay) + ' + 津贴补贴 ¥' + U.money(pb.allowance) + ' = ¥' + U.money(pb.total) + '。晋升职务/职级、级别提升都会涨薪，且不降薪。</div>';
    }

    if (j.posI >= 0) {
      var band = G.CIVIL_GRADE_BANDS[9 - j.posI];
      if (band) {
        h += '<div class="hr"></div><div class="section-title">职务层次：' + esc(band.n) + '（对应 ' + band.lvMin + '—' + band.lvMax + ' 级）</div>' +
          '<div class="note">' + esc(band.desc) + '</div>' +
          '<div class="note" style="margin-top:4px">军地对应：<b>' + esc(band.mil) + '</b></div>';
      }
    } else {
      h += '<div class="hr"></div><div class="note">你目前在职级序列内发展，尚未担任领导职务。' +
        '领导职务与职级并行：职级到年限且考核合格可晋升；担任领导职务还需职数空缺、组织考察与民主推荐。</div>';
    }

    /* 职级晋升进度 */
    var rk = G.CIVIL_RANKS[j.rankI];
    var maxRank = G.CIVIL_ORG_RANK_MAX[j.orgLevel] != null ? G.CIVIL_ORG_RANK_MAX[j.orgLevel] : 11;
    if (rk && j.rankI < G.CIVIL_RANKS.length - 1) {
      var nextRank = G.CIVIL_RANKS[j.rankI + 1];
      if (j.rankI < maxRank) {
        var need = rk.y * 12;
        var p = U.clamp(Math.min(j.months / need, 1) * 100, 0, 100);
        var modeName = { auto: '到年限自然晋升', exam: '需通过晋升考核', review: '需考核+职数空缺' }[rk.mode] || '';
        h += '<div class="hr"></div><div class="section-title">下一职级：' + esc(nextRank.n) + '（' + nextRank.lvMin + '—' + nextRank.lvMax + ' 级）</div>' +
          '<div class="row"><div class="row-main"><div class="row-title">职级年限 ' + j.months + ' / ' + need + ' 个月<span class="tag">' + modeName + '</span></div>' +
          '<div class="meter"><i style="width:' + p + '%"></i></div></div></div>';
      } else {
        h += '<div class="hr"></div><div class="note">受本单位层级职数限制，你已到达' + esc(G.CIVIL_ORG_LEVEL_NAME[j.orgLevel] || '') + '可晋升的最高职级（' + esc(rk.n) + '）。可通过调任上级机关获得更高空间。</div>';
      }
    } else {
      h += '<div class="hr"></div><div class="note">你已到达公务员职级序列的最高职级——一级巡视员。</div>';
    }

    /* 领导职务通道 */
    var range = G.CIVIL_ORG_POS_RANGE[j.orgLevel] || { min: 0, max: 1 };
    if (j.posI < range.max) {
      var targetPos = j.posI < 0 ? range.min : j.posI + 1;
      var td = G.CIVIL_POSITIONS[targetPos];
      var waitY = j.posI < 0 ? (j.orgLevel >= 4 ? 4 : 3) : G.CIVIL_POSITIONS[j.posI].y;
      var title = (G.civilPostTitleFor ? G.civilPostTitleFor(j, targetPos) : td.n) + '（' + td.n + '）';
      var needSupport = targetPos >= 5 ? G.civilPartySupportNeed(targetPos) : 0;
      var mySupport = G.partySupportOf ? Math.round(G.partySupportOf(s)) : 0;
      var isMass = !(G.isPartyMember && G.isPartyMember(s));
      var lackSupport = targetPos >= 5 && (isMass || mySupport < needSupport);
      h += '<div class="hr"></div><div class="section-title">下一领导职务：' + esc(title) + '</div>' +
        '<div class="row"><div class="row-main"><div class="row-title">组织考察（需任现职满 ' + waitY + ' 年、职级达' + G.CIVIL_RANKS[td.rankNeed].n + '以上' + (targetPos >= 5 ? '、且须获得所属党派支持 ≥ ' + needSupport : '') + '）</div>' +
        '<div class="row-sub">达成后每年年底按声誉、情商、廉政与职数综合研判，层级越高越难。每次晋升后还可选择是否调入其他系统。</div>' +
        (targetPos >= 5 ? '<div class="note" style="color:' + (lackSupport ? '#b0451c' : '#406b45') + '">竞选' + esc(title) + '须获得所属党派支持：当前政治面貌' + esc(G.partyNameOf(s)) + '，支持度 ' + mySupport + ' / ' + needSupport + '。' +
          (isMass ? '你尚无正式党派，请先在初中加入青年团组织、年满18岁后申请加入各党派。' : (lackSupport ? '请在「党派」页签或「主动行动」中争取所属党派支持。' : '已满足党派支持条件。')) + '</div>' : '') +
        '<div class="note">晋升差距：任现职 ' + Math.floor(j.posMonths / 12) + ' / ' + waitY + ' 年' +
          (j.posMonths >= waitY * 12 ? '（年限已满）' : '（还差 ' + Math.ceil((waitY * 12 - j.posMonths) / 12) + ' 年）') +
          ' · 职级 ' + esc(G.CIVIL_RANKS[j.rankI].n) + (j.rankI >= td.rankNeed ? '（已达标）' : '（需' + G.CIVIL_RANKS[td.rankNeed].n + '，还差 ' + (td.rankNeed - j.rankI) + ' 级）') +
          ' · 退休年龄 ' + G.retireAgeOf(s) + ' 岁' +
          (targetPos >= 6 ? ' · 破格提拔：' + (j.breakUsed ? '已使用' : '未使用（考核≥85、声誉≥90、党派支持≥90、党内高位时可跳年限档）') : '') + '</div>' +
        (targetPos >= 3 ? '<div class="note">任职资格：处级以上领导职务原则上须中共党员（民主党派走政协/政府副职通道，上限厅局级副职），当前政治面貌 ' + esc(G.partyNameOf(s)) + '。</div>' : '') +
        (j.civilProbation > 0 ? '<div class="note">试用期内不晋升，转正后进入晋升序列。</div>' : '') +
        (j.lastDisciplineYear && s.date.y - j.lastDisciplineYear < 2 ? '<div class="note">处分影响期内（' + esc(j.lastDiscipline) + '，至 ' + (j.lastDisciplineYear + 2) + ' 年），暂不晋升。</div>' : '') +
        (j.lastGrade === '不称职' && j.lastGradeYear === s.date.y ? '<div class="note">本年度考核不称职，当年不晋升。</div>' : '') +
        '</div></div>';
    } else if (j.orgLevel < 5) {
      h += '<div class="hr"></div><div class="note">你已担任' + esc(G.CIVIL_ORG_LEVEL_NAME[j.orgLevel] || '') + '最高领导职务。遴选通道：任现职满3年（或职级到本层级上限且任满5年）后，每年有机会遴选调任上级机关，声誉与考核越好机会越大。</div>';
    } else {
      h += '<div class="hr"></div><div class="note">你已到达公务员职务层次的最高峰。</div>';
    }

    /* v15 公务员体系说明:入口→单位→职务/职级并行→考核奖惩→退休 */
    h += '<div class="hr"></div><div class="section-title">公务员体系说明</div>' +
      '<div class="note">入口：国考（中央部委）/省考省直/市直/县乡/选调生，18—35周岁（硕博40岁）、大专以上（国考省直本科以上），法院检察院须法学+法考，党委机关须党员/青年团员。落榜可全职/在职备考或调剂基层，备考积累保留。</div>' +
      '<div class="note" style="margin-top:4px">单位五级：乡镇/街道→县级→市级→省级→中央部委。机关体系：' + esc((G.CIVIL_SYSTEM_OVERVIEW || []).join('；')) + '。单位层级决定职务与职级天花板，到顶后可遴选调任上级机关。</div>' +
      '<div class="note" style="margin-top:4px">公安系统：' + esc((G.POLICE_SYSTEM || []).map(function (p) { return p.unit + '（' + p.posts + '）'; }).join(' → ')) + '。警衔随职级职务对应：警员→警司→警督→警监→总警监。</div>' +
      '<div class="note" style="margin-top:4px">双通道晋升：领导职务（乡科副职→…→国家级正职）与职级（二级科员→…→一级巡视员）并行，级别1—27级随职务职级与年限变动。处级以上领导职务原则上须中共党员，民主党派走政协/政府副职通道（上限厅局级副职）；厅局级正职以上还须党派支持达标。</div>' +
      '<div class="note" style="margin-top:4px">考核奖惩：年度考核分优秀/称职/基本称职/不称职，优秀记嘉奖、连续优秀记三等功；不称职当年不晋升，连续两年降职级。廉政风险过高触发纪检：警告→记过→降级→撤职→开除，处分影响期2年内不晋升。</div>' +
      '<div class="note" style="margin-top:4px">交流与退休：可平级调任、跨系统交流、挂职/借调锻炼（不改变编制职务）。退休年龄：一般男60女55，处级以上女干部60，省部副63、省部正/国家副65、正国70；养老金与缴费年限和退休前工资挂钩，退休后可返聘。</div>';

    /* 领导职务晋升路径（标注当前位置） */
    h += '<div class="hr"></div><div class="section-title">领导职务晋升路径（当前：' + esc(G.civilFullTitle ? G.civilFullTitle(s, j) : '职级序列') + '）</div><div class="list-rows">';
    G.CIVIL_POSITIONS.forEach(function (p, i) {
      var cur = i === j.posI, done = j.posI > i;
      var ttl = '';
      try { ttl = G.civilPostTitleFor ? G.civilPostTitleFor(j, i) : ''; } catch (e) { ttl = ''; }
      h += '<div class="row"' + (cur ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
        (cur ? '<span class="tag gold">当前任职</span>' : (done ? '<span class="tag green">已历</span>' : '')) + esc(p.n) + (ttl ? ' · ' + esc(ttl) : '') + '</div>' +
        '<div class="row-sub">对应级别 ' + p.lvMin + '—' + p.lvMax + ' 级 · 任满 ' + p.y + ' 年可晋下一层次 · 需职级' + esc(G.CIVIL_RANKS[p.rankNeed].n) + '以上</div></div></div>';
    });
    h += '</div>';

    /* 职级并行序列 */
    h += '<div class="hr"></div><div class="section-title">职级并行序列（逐级晋升）</div><div class="list-rows">';
    G.CIVIL_RANKS.forEach(function (r, i) {
      var cur = i === j.rankI;
      h += '<div class="row"' + (cur ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
        (cur ? '<span class="tag gold">当前</span>' : '') + esc(r.n) + '</div>' +
        '<div class="row-sub">对应级别 ' + r.lvMin + '—' + r.lvMax + ' 级 · 晋升需任职 ' + r.y + ' 年 · ' + ({ auto: '自然晋升', exam: '考试晋升', review: '考核晋升' }[r.mode]) + '</div></div></div>';
    });
    h += '</div>';

    /* 职务层次与级别对应表 */
    h += '<div class="hr"></div><div class="section-title">职务层次 · 级别 · 军队级别对应表</div><div class="list-rows">';
    G.CIVIL_GRADE_BANDS.forEach(function (b) {
      var curBand = j.posI >= 0 && b.n === (G.CIVIL_POSITIONS[j.posI] || {}).n;
      h += '<div class="row"' + (curBand ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
        (curBand ? '<span class="tag gold">当前职务层次</span>' : '') + esc(b.n) + '</div>' +
        '<div class="row-sub">级别 ' + b.lvMin + '—' + b.lvMax + ' 级 · 对应军队：' + esc(b.mil) + '</div></div></div>';
    });
    h += '</div>';
    return h;
  }

  function renderMilitaryJob(s, j) {
    var h = '';
    var posts = G.MILITARY.officer;
    var postInfo = j.id === 'officer' ? G.MIL_OFFICER_POSTS[j.rankI] : null;
    var totalMilMonths = G.milServiceMonths ? G.milServiceMonths(s, j) : (j.totalMonths || j.months || 0);
    h += '<div class="note" style="margin-bottom:8px">现任职务：<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, j) : j.rankName) + '</b> · 总服役 ' + Math.floor(totalMilMonths / 12) + ' 年 ' + (totalMilMonths % 12) + ' 个月</div>';
    h += '<div class="kv-grid">' +
      kv('军种', esc(j.service || (j.company || '').replace('中国人民解放军', ''))) +
      kv('兵种/部队', esc((j.branch || '—') + ' · ' + (j.unitType || G.milUnitOf(j.branch)))) +
      kv('身份', esc(G.milIdentity(j) + (j.milSource ? ' · ' + j.milSource : ''))) +
      kv('发展路径', esc(G.milTrackName ? G.milTrackName(j.milTrack || 'cmd') : '指挥管理')) +
      kv('军衔', esc(j.ladder[j.rankI] ? j.ladder[j.rankI].n : j.rankName)) +
      (postInfo ? kv('职务级别', esc(postInfo.post + '（' + postInfo.grade + ' · ' + postInfo.sub + '）')) : kv('军衔说明', esc((G.MILITARY.soldierNote || {})[(j.ladder[j.rankI] || {}).n] || '—'))) +
      kv('月薪', '¥' + U.money(j.salary)) +
      kv('总服役年限', Math.floor(totalMilMonths / 12) + ' 年 ' + (totalMilMonths % 12) + ' 个月') +
      kv('本衔年限', Math.floor(j.months / 12) + ' 年 ' + (j.months % 12) + ' 个月') +
      (postInfo ? kv('军地对应', '转业可安置：' + esc(G.CIVIL_POSITIONS[postInfo.civilPos] ? G.CIVIL_POSITIONS[postInfo.civilPos].n : '科员级（' + G.CIVIL_RANKS[postInfo.civilRank].n + '）')) : kv('安置', j.rankI >= 4 ? '满12年可转业安置进国企/机关' : '义务兵期满默认转军士路线')) +
      '</div>';
    /* 晋升进度 */
    if (j.rankI < j.ladder.length - 1) {
      var cur = j.ladder[j.rankI], next = j.ladder[j.rankI + 1];
      var need = (cur.y || 2) * 12;
      var p = U.clamp(Math.min(j.months / need, 1) * 100, 0, 100);
      var ceilAge = G.milCeilAge(j);
      var remainMonths = Math.max(0, need - j.months);
      var remainYears = Math.ceil(remainMonths / 12);
      var promoAge = s.age + Math.floor(remainMonths / 12);
      var retireAge = G.retireAgeOf(s);
      var unreachable = j.months < need && promoAge > retireAge;
      h += '<div class="hr"></div><div class="section-title">下一军衔：' + esc(next.n) + (next.post ? '（' + esc(next.post) + '）' : '') + '</div>' +
        '<div class="row"><div class="row-main"><div class="row-title">本衔年限 ' + j.months + ' / ' + need + ' 个月<span class="tag">' + ({ auto: '自然晋升', exam: '需通过考核', review: '需考核+名额' }[cur.mode] || '') + '</span></div>' +
        '<div class="meter"><i style="width:' + p + '%"></i></div>' +
        '<div class="note">晋升差距：' + (j.months >= need ? '年限已满，等名额评审' : '还差 ' + remainMonths + ' 个月（约' + promoAge + '岁满年限）') +
          ' · 本衔任职上限 ' + ceilAge + ' 岁' + (s.age > ceilAge ? '（<b>已超上限</b>，将面临转业/延期服役抉择）' : '') + ' · 退休/服役上限 ' + retireAge + ' 岁' +
          (unreachable ? ' · <b>按年限晋升将超过退休年龄，常规晋升不可达</b>，只能靠重大任务破格或延期服役，否则到龄转业/退休安置' : '') +
          (j.id === 'officer' && j.rankI >= 5 ? ' · 重大任务破格：' + (j.milBreakUsed ? '已使用' : '未使用（军功卓著时极低概率触发）') : '') + '</div>' +
        '</div></div>';
    } else {
      h += '<div class="hr"></div><div class="note">你已到达该序列的最高军衔。</div>';
    }
    h += '<div class="note" style="margin-top:8px">三轨：义务兵（2年）→期满未提干默认转军士（下士→中士→上士→四级军士长→三级/二级/一级军士长）；军官来源军校/直招/士兵提干，职务排→连→营→团/旅→师→军→战区→军委。</div>' +
      '<div class="note" style="margin-top:8px">军旅发展路径细分：' + G.MIL_TRACKS.map(function (t) { return '<b>' + esc(t.n) + '</b>（' + esc(t.desc) + '）'; }).join('；') + '。可在「主动行动」中选择路径、军内学习或参加演训比武。</div>';
    /* 序列 */
    h += '<div class="hr"></div><div class="section-title">' + (j.id === 'officer' ? '军官军衔与职务级别' : '士兵军衔序列') + '</div><div class="list-rows">';
    j.ladder.forEach(function (st, i) {
      var cur = i === j.rankI;
      h += '<div class="row"' + (cur ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
        (cur ? '<span class="tag gold">当前</span>' : '') + esc(st.n) + (st.post ? ' · ' + esc(st.post) : '') + '</div>' +
        '<div class="row-sub">' + (st.grade ? '级别：' + esc(st.grade) + ' · ' : '') + (st.unit ? '编制：' + esc(st.unit) + ' · ' : '') + '本衔 ' + st.y + ' 年' + (st.ceil ? ' · 任职上限 ' + st.ceil + ' 岁' : '') + ' · ' + ({ auto: '自然晋升', exam: '考核晋升', review: '考察晋升' }[st.mode] || '') + (st.cond ? ' · 晋升条件：' + esc(st.cond) : '') + (st.bandPay ? ' · 薪资档 ' + esc(st.bandPay) : '') + '</div></div>' +
        '<div class="row-right"><span class="tag">¥' + U.money(st.pay) + '</span></div></div>';
    });
    h += '</div>';
    if (j.id === 'officer') {
      h += '<div class="hr"></div><div class="section-title">军地对应关系</div><div class="list-rows">';
      G.MIL_CIVIL_MAP.forEach(function (m) {
        h += '<div class="row"><div class="row-main"><div class="row-title">' + esc(m.mil) + '</div></div><div class="row-right"><span class="tag blue">' + esc(m.civil) + '</span></div></div>';
      });
      h += '</div>';
    }
    return h;
  }

  function renderBizJob(s, j) {
    var b = s.biz;
    if (!b) return '<div class="empty">公司已关闭。</div>';
    var t = G.bizByKey(b.typeKey);
    var stageNames = G.BIZ_STAGE_NAMES || ['初创期', '成长期', '扩张期', '成熟期', '上市集团'];
    var thresholds = [1200000, 3000000, 6000000, 60000000, 1e12]; /* v10 */
    var ar = Math.round(b.rev * 12);
    var emps = b.employees || [];
    var maxEmp = G.bizMaxEmp ? G.bizMaxEmp(b) : 3;
    var hr = G.bizHasHR && G.bizHasHR(b);
    var h = '<div class="kv-grid">' +
      kv('公司', esc(j.company || '—')) +
      kv('创业方向', esc(b.typeName)) +
      kv('发展阶段', '<b>' + (b.listed ? '上市集团（' + esc(b.board) + '）' : stageNames[b.stage]) + '</b>') +
      kv('月营收', '¥' + U.money(b.rev)) +
      kv('年化营收', '¥' + U.money(ar)) +
      kv('账上现金', '¥' + U.money(b.cash)) +
      kv('公司估值', '¥' + U.money(b.val)) +
      kv('你的持股', b.equity + '%') +
      kv('累计利润', '¥' + U.money(b.totalProfit)) +
      kv('员工人数', emps.length + ' / ' + maxEmp + ' 人') +
      kv('月度人力成本', '工资 ¥' + U.money(b.payrollMonth || 0) + ' + 五险一金 ¥' + U.money(b.socialMonth || 0)) +
      kv('品牌 / 技术', Math.round(b.brand || 0) + ' / ' + Math.round(b.tech || 0)) +
      kv('创业基金', b.govFund ? '¥' + U.money(b.govFund) : '无（自有资金）') +
      (b.listed ? kv('上市信息', b.listYear + ' 年 · ' + esc(b.board) + ' · IPO 募资 ¥' + U.money(b.ipoRaise || 0)) : '') +
      '</div>' +
      '<div class="note" style="margin-top:8px">' + esc(t.desc) + ' · 基础毛利率约 ' + Math.round(t.margin * 100) + '% · 关键属性：' + ({ con: '体质/吃苦', cha: '魅力', int: '智力', eq: '情商' }[t.attr] || '') + '</div>';

    /* 业务经营快捷入口 */
    h += '<div class="fin-actions" style="margin-top:10px">' +
      '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="biz_ops">经营公司业务</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="biz_recruit">招聘员工</button>' +
      (b.stage >= 1 && b.equity > 30 ? '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="biz_finance">公司融资</button>' : '') +
      (!b.listed && b.stage >= 2 ? '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="biz_ipo">申请上市 IPO</button>' : '') +
      '</div>';

    /* 上市 / IPO 进度 */
    if (!b.listed) {
      var readyArr = ar >= G.BIZ_IPO.minArr;
      var readyMonths = b.months >= G.BIZ_IPO.minMonths;
      var readyEmp = emps.length >= G.BIZ_IPO.minEmp;
      var readyProfit = b.totalProfit > 0;
      h += '<div class="hr"></div><div class="section-title">上市进度（IPO）</div>' +
        '<div class="note">在' + (ar >= 200000000 ? '主板' : ar >= 80000000 ? '科创板' : ar >= 50000000 ? '创业板' : '北交所') + '上市条件：年营收 ≥ ¥' + U.money(G.BIZ_IPO.minArr) + '（' + (readyArr ? '已达标' : '未达标') + '）、成立 ≥ ' + G.BIZ_IPO.minMonths + ' 个月（' + (readyMonths ? '已达标' : '当前 ' + b.months + ' 个月') + '）、员工 ≥ ' + G.BIZ_IPO.minEmp + ' 人（' + (readyEmp ? '已达标' : '当前 ' + emps.length + ' 人') + '）、累计盈利为正（' + (readyProfit ? '已达标' : '未达标') + '）。</div>' +
        '<div class="meter"><i style="width:' + U.clamp(ar / G.BIZ_IPO.minArr * 100, 0, 100) + '%"></i></div>';
      if (b.stage < 4) {
        var nextTh = thresholds[Math.min(3, b.stage + 1)] || thresholds[3];
        h += '<div class="note" style="margin-top:8px">当前阶段：' + stageNames[b.stage] + ' → ' + (b.stage < 3 ? stageNames[b.stage + 1] + '（年营收 ¥' + U.money(nextTh) + '）' : '成熟期（可申请上市）') + '</div>';
      }
    } else {
      h += '<div class="hr"></div><div class="note">公司在<b>' + esc(b.board) + '</b>上市，市值约 ¥' + U.money(b.val) + '，你持股 ' + b.equity + '%。</div>';
    }

    h += '<div class="note" style="margin-top:8px">现任职务：<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, j) : '创始人') + '</b></div>';
    h += '<div class="hr"></div><div class="section-title">创业职务序列（个体 → 小微 → 公司 → 集团 → 上市）</div><div class="list-rows">';
    (G.CAREERS.founder.ladder || []).forEach(function (st, i) {
      var curI = b.listed ? 4 : (b.stage >= 3 ? 3 : b.stage >= 1 ? 2 : 1);
      var cur = i === curI;
      h += '<div class="row"' + (cur ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
        (cur ? '<span class="tag gold">当前任职</span>' : (i < curI ? '<span class="tag green">已历</span>' : '')) + esc(st.post || st.n) + '</div>' +
        '<div class="row-sub">' + esc(st.band || '') + ' · ' + esc(st.cond || '') + ' · 收入 ' + esc(st.bandPay || '按经营利润') + '</div></div></div>';
    });
    h += '</div>';
    /* 组织架构 */
    h += '<div class="hr"></div><div class="section-title">公司组织架构</div>' +
      '<div class="org-ceo"><div class="org-ceo-name">' + esc(s.name) + ' <span class="tag gold">创始人 / ' + (b.listed ? '董事长' : 'CEO') + '</span></div>' +
      '<div class="row-sub">' + esc(b.typeName) + ' · 员工 ' + emps.length + ' 人 · 月度工资 ¥' + U.money(b.payrollMonth || 0) + '，公司缴五险一金 ¥' + U.money(b.socialMonth || 0) + '</div></div>' +
      '<div class="org-grid">';
    (G.BIZ_DEPTS || []).forEach(function (d) {
      var list = emps.filter(function (e) { return e.dept === d.k; });
      h += '<div class="org-dept"><div class="org-dept-head"><span>' + esc(d.n) + '</span><span class="tag">' + list.length + ' 人</span></div>' +
        '<div class="row-sub" style="margin-bottom:6px">' + esc(d.desc) + '</div>';
      if (!list.length) {
        h += '<div class="note">暂无员工' + (d.k === 'hr' ? '（招聘 HR 后可自动招聘）' : '') + '</div>';
      } else {
        list.forEach(function (e) {
          h += '<div class="emp-row"><div><b>' + esc(e.name) + '</b> <span class="tag">' + esc(e.position) + '</span>' +
            '<div class="row-sub">' + e.age + '岁 · ' + esc(e.edu) + ' · 能力 ' + e.skill + ' · 月薪 ¥' + U.money(e.salary) + ' · 司龄 ' + Math.floor((e.months || 0) / 12) + '年' + ((e.months || 0) % 12) + '月</div></div>' +
            '<button class="btn btn-sm btn-ghost" data-act="biz-fire" data-id="' + esc(e.id) + '">辞退</button></div>';
        });
      }
      h += '</div>';
    });
    h += '</div>';
    if (!b.listed) {
      h += '<div class="note" style="margin-top:8px">阶段编制上限：初创 3 人 → 成长 8 人 → 扩张 20 人 → 成熟 60 人 → 上市 500 人。' +
        (hr ? '公司已设人力资源部，可在招聘中使用「HR 自动招聘」。' : '招聘一名人力资源部员工（HR）后，可使用「HR 自动招聘」自动筛选简历录用。') + '</div>';
    }
    h += '<div class="note" style="margin-top:6px">公司每月结算：营收 × 毛利率 − 员工工资 − 单位承担的 33.7% 五险一金 = 净利润；净利润 45% 归你个人（按 20% 缴纳经营所得税），55% 留存公司账户。</div>';
    return h;
  }

  function renderGenericJob(s, j) {
    var ladder = j.ladder;
    var pay = G.payroll ? G.payroll(j.salary || 0) : { employee: { total: 0 }, employer: { total: 0 }, tax: 0, net: j.salary || 0 };
    var insured = j.insured !== false && j.special !== 'biz';
    var isProb = !!j.probation;
    var probMonths = j.probationMonths || 0;
    var probTotal = j.probationTotal || 3;
    var probAvg = isProb ? (probMonths ? Math.round((j.probAcc || 0) / probMonths) : 0) : 0;
    var certOk = !j.certNeed || G.hasCert(s, j.certNeed);
    var curStep = ladder[j.rankI] || {};
    var h = '<div class="note" style="margin-bottom:8px">现任职务：<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, j) : (j.rankName || '')) + '</b>' +
      (curStep.band ? ' · ' + esc(curStep.band) : '') + ' · 任职 ' + Math.floor((j.totalMonths != null ? j.totalMonths : j.months) / 12) + ' 年 ' + ((j.totalMonths != null ? j.totalMonths : j.months) % 12) + ' 个月</div>';
    h += '<div class="kv-grid">' +
      kv('现任职务全称', '<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, j) : (j.rankName || '—')) + '</b>') +
      kv('单位', esc(j.org || j.company || '—')) +
      kv('部门 / 岗位', esc((j.dept ? j.dept + ' · ' : '') + (j.position || j.rankName))) +
      kv('岗位方向', esc(j.track || '—')) +
      kv('员工状态', isProb ? '<span class="tag gold">' + (j.campus ? '实习期/试用期' : '试用期') + '</span> ' + probMonths + '/' + probTotal + ' 个月' : '<span class="tag green">正式员工</span>' + (j.campus ? '（校招）' : '')) +
      kv('月薪（应发）', '¥' + U.money(j.salary) + (isProb && j.salaryBase ? ' <small>（转正后 ¥' + U.money(j.salaryBase) + '）</small>' : '')) +
      kv('五险一金', insured ? '<span class="tag green">单位缴纳</span> 个人扣 ¥' + U.money(pay.employee.total) + ' · 单位缴 ¥' + U.money(pay.employer.total) : '<span class="tag">未缴纳</span>') +
      kv('个税 / 实发', '¥' + U.money(pay.tax) + ' / <b>¥' + U.money(pay.net) + '</b>') +
      kv('任职时间', Math.floor((j.totalMonths != null ? j.totalMonths : j.months) / 12) + ' 年 ' + ((j.totalMonths != null ? j.totalMonths : j.months) % 12) + ' 个月（本公司累计）') +
      (j.needEdu ? kv('岗位学历要求', esc(j.needEdu)) : '') +
      (G.isCompanyJob && G.isCompanyJob(j) && !isProb && G.severanceCompensation ? (function () { var c = G.severanceCompensation(j); return kv('辞退补偿（2n+1）', 'n=' + c.n + ' 年 · 若被辞退约 ¥' + U.money(c.amount)); })() : '') +
      (j.concurrent && j.concurrent.length ? kv('兼任', esc(j.concurrent.join('、'))) : '') +
      '</div>';
    if (isProb) {
      h += '<div class="note" style="margin-top:8px">试用期/实习期考核：已进行 ' + probMonths + ' / ' + probTotal + ' 个月 · 平均考核分 <b>' + probAvg + '</b>（需 ≥62 分）。试用期工资为转正工资的 80%（转正后 ¥' + U.money(j.salaryBase) + '），试用期内不参与晋升。' +
        (j.certNeed ? '<br>岗位证书要求：<b>' + esc(j.certNeed) + '</b> — ' + (certOk ? '<span class="tag green">已取得</span>' : '<span class="tag pink">未取得</span> ' + (j.campus ? '校招可先入职后考，须在转正前取得' : '社招须持证上岗')) : '') +
        (j.probationExtends ? '<br>已延长试用期 ' + j.probationExtends + ' 次（再次考核不通过将被解除劳动合同）。' : '') +
        '<br>试用期解除不适用转正后辞退的 2n+1 补偿。' +
        '</div>';
    }
    if (j.pip) {
      h += '<div class="note" style="margin-top:8px;border-color:#d9a0a0;background:#fff7f7">【绩效预警】你正处于绩效改进期：' + esc(j.pip.reason || '') +
        '。剩余 ' + (j.pip.monthsLeft || 0) + ' 个月，改进期平均考核分 <b>' + (j.pipAvg || 0) + '</b>（需 ≥55 分）。达标解除预警；仍不达标公司将依法辞退并支付 2n+1 补偿。</div>';
    }
    var next = ladder[j.rankI + 1];
    if (next) {
      var need = (ladder[j.rankI].y || 2) * 12;
      var p = U.clamp(Math.min(j.months / need, 1) * 100, 0, 100);
      var modeName = { auto: '到年限自然晋升', exam: '需通过晋升考核', review: '需考核+名额' }[ladder[j.rankI].mode] || '';
      h += '<div class="hr"></div><div class="section-title">下一台阶：' + esc(next.n) + '</div>' +
        '<div class="row"><div class="row-main"><div class="row-title">任职年限 ' + j.months + ' / ' + need + ' 个月<span class="tag">' + modeName + '</span></div>' +
        '<div class="meter"><i style="width:' + p + '%"></i></div></div>' +
        '<div class="row-right"><span class="tag gold">¥' + U.money(next.pay) + '</span></div></div>';
    } else {
      h += '<div class="hr"></div><div class="note">你已到达该序列的最高台阶。</div>';
    }
    var careerDef = G.CAREERS[j.id] || {};
    h += '<div class="hr"></div><div class="section-title">职务序列 · 晋升通道（当前：' + esc(G.jobFullTitle ? G.jobFullTitle(s, j) : (j.rankName || '')) + '）</div>' +
      (careerDef.mgmtSeq ? '<div class="note" style="margin-bottom:6px">管理序列对照：' + esc(careerDef.mgmtSeq) + '</div>' : '') + '<div class="list-rows">';
    ladder.forEach(function (st, i) {
      var cls = i === j.rankI ? ' style="border-color:#c9a878;background:#fffdf6"' : '';
      h += '<div class="row"' + cls + '><div class="row-main"><div class="row-title">' +
        (i === j.rankI ? '<span class="tag gold">当前任职</span>' : (i < j.rankI ? '<span class="tag green">已历</span>' : '')) + esc(st.post || st.n) + (st.band ? ' <span class="tag">' + esc(st.band) + '</span>' : '') + '</div>' +
        '<div class="row-sub">任职 ' + st.y + ' 年 · ' + ({ auto: '自然晋升', exam: '考试晋升', review: '考核晋升' }[st.mode]) +
        (st.cond ? ' · 晋升条件：' + esc(st.cond) : '') + (st.duty ? ' · 职责：' + esc(st.duty) : '') +
        (st.bandPay ? ' · 薪资档 ' + esc(st.bandPay) : '') + '</div></div>' +
        '<div class="row-right"><span class="tag">¥' + U.money(st.pay) + '</span></div></div>';
    });
    h += '</div>';
    return h;
  }

  function renderWork() {
    var s = G.state;
    var html = '';
    /* 失业补助卡片 */
    if (s.unemployment) {
      var u = s.unemployment;
      var uc = G.canClaimUnemployment ? G.canClaimUnemployment(s) : { ok: false, msg: '' };
      html += '<div class="card"><div class="card-head"><h3>失业补助</h3><div class="card-tools"><span class="tag ' + (u.applied && !u.stopped ? 'green' : '') + '">' + (u.stopped ? '已停止' : (u.applied ? '已申领' : '待申领')) + '</span></div></div>';
      html += '<div class="kv-grid">' +
        kv('毕业年份', u.gradYear + ' 年') +
        kv('补助标准', '约 ¥' + U.money(G.unemploymentAmount(s)) + ' / 年（按当地生活成本折算）') +
        kv('可领年限', '最多 3 年（已领 ' + (u.paidYears || 0) + ' 年 · 剩余 ' + (u.yearsLeft || 0) + ' 年）') +
        kv('累计领取', '¥' + U.money(u.total || 0)) +
        kv('当前状态', u.stopped ? '找到工作，补助已停止' : (u.applied ? '按年发放，找到工作即停' : '毕业后 1 年内可申领')) +
        '</div>';
      if (uc.ok) html += '<div class="fin-actions" style="margin-top:10px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="claim_unemployment">' + (u.applied ? '领取本年度失业补助' : '申领失业补助') + '</button></div>';
      html += '<div class="note" style="margin-top:6px">' + esc(uc.ok ? '毕业后 1 年内可申领：每年约 ¥' + U.money(G.unemploymentAmount(s)) + '（当地生活成本的 55%×12），最多持续 3 年；找到工作后不可再领取，在校就读期间停发。' : uc.msg) + '</div></div>';
    }
    /* 现役军人学历提升:军校通道,保留军籍 */
    if (G.isMilitary && G.isMilitary(s) && s.job.id === 'soldier') {
      var cadet = G.isCadet && G.isCadet(s);
      html += '<div class="card"><div class="card-head"><h3>学历提升 · 军校通道</h3><div class="card-tools"><span class="tag gold">' + (cadet ? '军校学员' : '保留军籍') + '</span></div></div>' +
        '<div class="note">' + (cadet ? '你正在军队院校就读（保留军籍与军龄，免学费、包吃住，津贴 ¥2,200/月），预计 ' + s.job.cadetUntilYear + ' 年毕业，取得本科学历并授少尉军衔回部队。' :
          '现役士兵不参加地方专升本/自考。' + (G.eduRank(s) >= 4 ? '大专学历可报考军校专升本（2年）' : '高中学历可报考军校本科（4年）') + '：保留军籍军龄，免学费包吃住，毕业本科授少尉回部队。23岁以下可在「主动行动 → 学习提升」报考军校（提干）。') + '</div></div>';
    }
    /* 大专专升本入口 */
    if ((s.edu.degree === '大专' || s.edu.degree === '专科') && !G.isStudent(s) && !(G.isMilitary && G.isMilitary(s)) && !s.flags.retired) {
      html += '<div class="card"><div class="card-head"><h3>学历提升</h3><div class="card-tools"><span class="tag gold">大专</span></div></div>' +
        '<div class="note">你目前是大专学历，可报考统招专升本（全日制 2 年，4 个学期），毕业获得本科学历：校招薪资系数由大专 0.90 提升为本科 1.00，并可报考要求本科学历的岗位与考研。</div>' +
        '<div class="fin-actions" style="margin-top:10px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="upgrade_degree">专升本（全日制2年）</button></div></div>';
    }
    /* 自考成人大学入口（未考上大专） */
    if (G.eduRank(s) < 4 && s.age >= 16 && !G.isStudent(s) && !(G.isMilitary && G.isMilitary(s)) && !s.flags.retired) {
      var ss2 = s.selfStudy;
      html += '<div class="card"><div class="card-head"><h3>学历提升 · 自考成人大学</h3><div class="card-tools"><span class="tag ' + (ss2 && ss2.active ? 'green' : 'gold') + '">' + (ss2 && ss2.active ? '在读' : (s.flags.selfStudyDone ? '已毕业' : '可报名')) + '</span></div></div>';
      if (ss2 && ss2.active) {
        html += '<div class="note">自考专业：' + esc(ss2.major) + ' · 已通过 ' + ss2.semIndex + '/4 个考期 · 半工半读，通过全部考期后颁发成人高等教育大专毕业证书并记入个人档案。</div>' +
          '<div class="row" style="margin-top:8px"><div class="row-main"><div class="meter"><i style="width:' + U.clamp(ss2.semIndex / ss2.totalSem * 100, 0, 100) + '%"></i></div></div></div>';
      } else if (s.flags.selfStudyDone) {
        html += '<div class="note">你已通过自考成人大学取得大专学历，毕业证书已存入个人档案。</div>';
      } else {
        html += '<div class="note">没考上大专也能读大学：高等教育自学考试（成人大学）半工半读 2 年，共 4 个考期；通过后颁发国家承认的大专毕业证书并记入个人档案，在读期间可正常工作。</div>' +
          '<div class="fin-actions" style="margin-top:10px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="self_study">报名自考成人大学</button></div>';
      }
      html += '</div>';
    }
    if (!s.job) {
      var sev = s.flags.lastSeverance;
      html += '<div class="card"><div class="card-head"><h3>事业</h3></div>' +
        '<div class="empty">' + (s.flags.retired ? '你已退休，颐养天年。' : G.isStudent(s) ? '你目前在' + G.phaseName(s) + '就读，毕业后可以选择工作、考公、参军或自主创业。' :
          '目前待业' + (G.unemployedMonthsOf && G.unemployedMonthsOf(s) ? '（已待业 ' + G.unemployedMonthsOf(s) + ' 个月）' : '') + '。可以在「人生」页使用「主动行动」找工作（按' + esc(s.edu.degree) + '学历匹配岗位）、考公、参军或自主创业。' +
          (G.fallbackJobEligible && G.fallbackJobEligible(s) ? '基础就业渠道已开放：零工/劳务/社区岗位学历不限，可先就业。' : '') +
          (G.eduUpgradeHint ? G.eduUpgradeHint(s) : '')) + '</div>' +
        (sev ? '<div class="note" style="margin-top:8px">最近一次辞退补偿：' + esc(sev.company) + '·' + esc(sev.position) + '，本公司工作 ' + sev.months + ' 个月（n=' + sev.n + ' 年），月薪 ¥' + U.money(sev.monthly) + ' × (2×' + sev.n + '+1) = <b>¥' + U.money(sev.amount) + '</b>，已一次性到账。</div>' : '') +
        '</div>';
      if (s.jobHistory.length) {
        html += '<div class="card"><div class="card-head"><h3>职业履历</h3></div><div class="timeline">';
        s.jobHistory.slice().reverse().forEach(function (h2) {
          html += '<div class="tl-item"><div class="tl-year">' + h2.year + ' 年</div><div class="tl-text">' + esc(h2.text) + '</div></div>';
        });
        html += '</div></div>';
      }
      $('work-body').innerHTML = html;
      return;
    }
    var j = s.job;
    var catObj = G.CAREER_CATS.filter(function (c) { return c.k === j.cat; })[0] || {};
    html += '<div class="card"><div class="card-head"><h3>当前岗位 · ' + esc(j.name) + '</h3>' +
      '<div class="card-tools"><span class="tag gold">' + esc(catObj.n || '') + '</span></div></div>';
    if (j.special === 'civil') html += renderCivilJob(s, j);
    else if (j.cat === 'military') html += renderMilitaryJob(s, j);
    else if (j.special === 'biz') html += renderBizJob(s, j);
    else html += renderGenericJob(s, j);
    html += '</div>';

    if (s.jobHistory.length) {
      html += '<div class="card"><div class="card-head"><h3>职业履历</h3></div><div class="timeline">';
      s.jobHistory.slice().reverse().forEach(function (h2) {
        html += '<div class="tl-item"><div class="tl-year">' + h2.year + ' 年</div><div class="tl-text">' + esc(h2.text) + '</div></div>';
      });
      html += '</div></div>';
    }
    $('work-body').innerHTML = html;
  }

  /* ---------------- 家庭 ---------------- */
  function renderFamily() {
    var s = G.state;
    var html = '<div class="card"><div class="card-head"><h3>原生家庭</h3></div><div class="kv-grid">' +
      '<div class="kv"><span class="k">家庭阶层</span><span class="v">' + esc(s.fam.clsName) + '</span></div>' +
      '<div class="kv"><span class="k">家庭结构</span><span class="v">' + esc(s.fam.structName) + '</span></div>' +
      '<div class="kv"><span class="k">父亲</span><span class="v">' + (s.fam.father ? esc(s.fam.father.name + ' · ' + (s.fam.father.alive ? s.fam.father.job : '已故')) : '不详') + '</span></div>' +
      '<div class="kv"><span class="k">母亲</span><span class="v">' + (s.fam.mother ? esc(s.fam.mother.name + ' · ' + (s.fam.mother.alive ? s.fam.mother.job : '已故')) : '不详') + '</span></div>' +
      '<div class="kv"><span class="k">兄弟姐妹</span><span class="v">' + (s.fam.siblings.length ? esc(s.fam.siblings.map(function (x) { return x.name; }).join('、')) : '独生子女') + '</span></div>' +
      '</div></div>';

    /* 婚姻 */
    html += '<div class="card"><div class="card-head"><h3>婚姻</h3></div>';
    if (s.marriage) {
      var m = s.marriage;
      html += '<div class="row"><div class="row-main"><div class="row-title">' + esc(m.name) +
        '<span class="tag green">' + esc(m.job) + '</span><span class="tag">' + esc(m.family) + '</span></div>' +
        '<div class="row-sub">结婚年份 ' + m.marryYear + ' · 已结婚 ' + G.marriageYears(s) + ' 年' + (G.marriageYears(s) >= 50 ? '（金婚）' : G.marriageYears(s) >= 25 ? '（银婚）' : '') + ' · 配偶 ' + (m.age || '—') + ' 岁 · 感情 ' + Math.round(m.rel) + '/100</div>' +
        '<div class="meter"><i style="width:' + m.rel + '%"></i></div></div></div>' +
        '<div class="kv-grid" style="margin-top:10px">' +
        kv('配偶学历', esc(m.edu || '—')) +
        kv('配偶月收入', '¥' + U.money(m.income || 0)) +
        kv('籍贯', esc((m.province || '') + (m.city ? ' · ' + m.city : ''))) +
        kv('彩礼', m.bridePrice ? '¥' + U.money(m.bridePrice) + '（' + esc(m.province || '') + '习俗）' : '象征性') +
        kv('夫妻共同财产', '婚后双方收入合并入家庭账户' + (m.jointTotal ? ' · 配偶累计贡献 ¥' + U.money(m.jointTotal) : '')) +
        kv('婚姻风险', s.affair ? '<span class="tag pink">婚外情中 · 被发现将净身出户</span>' : (m.cheat ? '<span class="tag">配偶行踪反常</span>' : '稳定')) +
        '</div>' +
        (m.brideCustom ? '<div class="note" style="margin-top:8px">' + esc(m.province || '') + '婚俗：' + esc(m.brideCustom) + '</div>' : '') +
        '<div class="note" style="margin-top:6px">婚后配偶收入属于夫妻共同财产，每月自动并入家庭账户。感情会随相处自然起伏，可在「主动行动 → 经营婚姻」中陪伴、沟通、旅行让感情回升；感情越好、年龄越大，出轨概率越低。结婚 25 年为银婚、50 年为金婚。</div>' +
        '<div class="fin-actions" style="margin-top:8px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="couple">经营婚姻</button></div>';
    } else {
      html += '<div class="empty">' + (s.age >= G.marryAge(s)
        ? '未婚。可在「人生 → 主动行动」中进入<b>相亲市场</b>，按条件筛选对象，约见后表白进入恋爱期（约会→确定关系→见家长→订婚→结婚）。彩礼在结婚时按对方所在省份习俗给付。'
        : '尚未到法定婚龄（' + (s.gender === '女' ? '女20周岁' : '男22周岁') + '）。') + '</div>';
    }
    html += '</div>';

    /* 子女 */
    html += '<div class="card"><div class="card-head"><h3>子女</h3></div>';
    if (s.children.length) {
      html += '<div class="list-rows">';
      s.children.forEach(function (c) {
        var tl = G.childTalent(c.talentKey);
        var last = c.lifeLog && c.lifeLog.length ? c.lifeLog[c.lifeLog.length - 1] : (c.futurePath ? '方向：' + c.futurePath : '正在成长');
        html += '<div class="row"><div class="row-main"><div class="row-title">' + esc(c.name) +
          '<span class="tag blue">' + c.gender + '</span><span class="tag">' + c.age + ' 岁</span>' +
          '<span class="tag gold">' + tl.n + '天赋 ' + c.talentScore + '</span></div>' +
          '<div class="row-sub">培养等级 ' + (c.talentLv || 0) + ' · 亲子关系 ' + Math.round(c.bond || 0) + '/100 · ' + esc(last) + '</div>' +
          '<div class="meter"><i style="width:' + U.clamp(c.talentScore || 0, 0, 100) + '%"></i></div></div></div>';
      });
      html += '</div>' +
        '<div class="fin-actions" style="margin-top:8px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="child_train">培养子女</button></div>' +
        '<div class="note" style="margin-top:6px">每个孩子每年可重点培养一次；6/12/15/18/22 岁会触发大事并征求你的意见。你的选择会影响其天赋、亲子关系与未来人生道路。</div>';
    } else {
      html += '<div class="empty">暂无子女</div>';
    }
    html += '</div>';

    /* 遗愿与晚年 */
    var v4f = G.ensureV4 ? G.ensureV4(s) : {};
    html += '<div class="card"><div class="card-head"><h3>遗愿与晚年</h3></div><div class="kv-grid">' +
      kv('孙辈', (v4f.grandchildren || 0) + ' 人') +
      kv('婚姻经历', '结婚 ' + (v4f.marriages || 0) + ' 次 · 离婚 ' + (v4f.divorces || 0) + ' 次 · 丧偶 ' + (v4f.widowed || 0) + ' 次 · 最长婚姻 ' + (v4f.maxMarriageYears || 0) + ' 年') +
      kv('遗嘱', v4f.will ? esc(v4f.will.label) + '（子女' + v4f.will.children + '% · 配偶' + v4f.will.spouse + '% · 捐赠' + v4f.will.donate + '%，' + v4f.will.year + '年立）' : '尚未订立（60岁后可在主动行动中立遗嘱）') +
      kv('退休生活', s.flags.retired ? '已退休 · 退休活动 ' + (v4f.retireActs || 0) + ' 次' + (v4f.memoir ? ' · 回忆录 ' + v4f.memoir + '/3' : '') : '尚未退休') +
      '</div>' +
      ((s.flags.retired || s.age >= 60) ? '<div class="fin-actions" style="margin-top:8px"><button class="btn btn-sm btn-primary" data-act="do-action" data-k="retire_life">退休生活</button>' +
        '<button class="btn btn-sm" data-act="do-action" data-k="will">' + (v4f.will ? '修订遗嘱' : '立遗嘱') + '</button></div>' : '') +
      '</div>';

    /* 资产概览 */
    var nw = G.netWorth ? G.netWorth(s) : s.st.money;
    var stockVal = 0, codes = Object.keys(s.finance.stocks || {});
    codes.forEach(function (c) {
      var hh = s.finance.stocks[c];
      if (hh && hh.shares) stockVal += (s.finance.mkt[c] || 0) * hh.shares;
    });
    var loanBal = 0;
    (s.finance.loans || []).forEach(function (l) { loanBal += l.balance; });
    html += '<div class="card"><div class="card-head"><h3>家庭资产</h3><div class="card-tools"><span class="tag gold">净资产 ¥' + U.money(nw) + '</span></div></div><div class="stat-list">' +
      '<div class="stat-line"><span>现金与存款</span><b class="money">¥' + U.money(s.st.money) + '</b></div>' +
      '<div class="stat-line"><span>房产（' + s.finance.houses.length + ' 套）</span><b>' + (s.finance.houses.length ? '估值 ¥' + U.money(s.finance.houses.reduce(function (a, x) { return a + x.value; }, 0)) : '无') + '</b></div>' +
      '<div class="stat-line"><span>车辆（' + s.finance.cars.length + ' 辆）</span><b>' + (s.finance.cars.length ? '估值 ¥' + U.money(s.finance.cars.reduce(function (a, x) { return a + x.value; }, 0)) : '无') + '</b></div>' +
      '<div class="stat-line"><span>股票市值</span><b>' + (stockVal ? '¥' + U.money(stockVal) : '无持仓') + '</b></div>' +
      '<div class="stat-line"><span>贷款余额</span><b' + (loanBal ? ' style="color:#c0392b"' : '') + '>' + (loanBal ? '¥' + U.money(loanBal) : '无负债') + '</b></div>' +
      '<div class="stat-line"><span>退休金</span><b>' + (s.pension ? '¥' + U.money(s.pension) + '/月' : '—') + '</b></div>' +
      '</div><div class="note" style="margin-top:10px">贷款、股票、买房买车与消费请前往「财务」页签操作。</div></div>';

    $('family-body').innerHTML = html;
  }

  /* ---------------- 财务（银行 / 股票 / 房产 / 车辆 / 消费） ---------------- */
  function renderFinance() {
    var s = G.state;
    if (!s) return;
    var f = s.finance;
    var h = '';
    /* 资产总览 */
    var stockVal = 0, stockCost = 0;
    Object.keys(f.stocks).forEach(function (code) {
      var hh = f.stocks[code];
      if (hh && hh.shares) { stockVal += (f.mkt[code] || 0) * hh.shares; stockCost += hh.cost; }
    });
    var houseVal = f.houses.reduce(function (a, x) { return a + x.value; }, 0);
    var carVal = f.cars.reduce(function (a, x) { return a + x.value; }, 0);
    var loanBal = f.loans.reduce(function (a, x) { return a + x.balance; }, 0);
    var nw = G.netWorth(s);
    h += '<div class="fin-cards">' +
      '<div class="fin-card"><span>现金与存款</span><b>¥' + U.money(s.st.money) + '</b><small>年化 ' + (G.FIN.depositRate * 100).toFixed(1) + '% 利息</small></div>' +
      '<div class="fin-card"><span>股票市值</span><b>¥' + U.money(stockVal) + '</b><small>' + (stockCost ? '盈亏 ' + (stockVal - stockCost >= 0 ? '+' : '') + U.money(stockVal - stockCost) : '暂无持仓') + '</small></div>' +
      '<div class="fin-card"><span>房产估值</span><b>¥' + U.money(houseVal) + '</b><small>' + f.houses.length + ' 套</small></div>' +
      '<div class="fin-card"><span>车辆估值</span><b>¥' + U.money(carVal) + '</b><small>' + f.cars.length + ' 辆</small></div>' +
      '<div class="fin-card"><span>贷款余额</span><b' + (loanBal ? ' class="neg"' : '') + '>¥' + U.money(loanBal) + '</b><small>月供 ¥' + U.money(f.loans.reduce(function (a, x) { return a + x.monthly; }, 0)) + '</small></div>' +
      '<div class="fin-card gold"><span>家庭净资产</span><b>¥' + U.money(nw) + '</b><small>信用评分 ' + Math.round(G.creditScore(s)) + '</small></div>' +
      '</div>';

    /* 五险一金与个税 */
    var soc = s.social || { pension: 0, medical: 0, unemployment: 0, fund: 0, months: 0, totalTax: 0, lastPay: null };
    var lp = soc.lastPay;
    h += '<div class="card"><div class="card-head"><h3>五险一金 · 工资个税</h3><div class="card-tools"><span class="tag">累计缴纳 ' + (soc.months || 0) + ' 个月</span></div></div>';
    h += '<div class="fin-cards">' +
      '<div class="fin-card"><span>养老保险账户</span><b>¥' + U.money(soc.pension || 0) + '</b><small>个人 8% + 单位 16%</small></div>' +
      '<div class="fin-card"><span>医疗保险账户</span><b>¥' + U.money(soc.medical || 0) + '</b><small>个人 2% + 单位 9%</small></div>' +
      '<div class="fin-card"><span>失业保险账户</span><b>¥' + U.money(soc.unemployment || 0) + '</b><small>个人 0.5% + 单位 0.5%</small></div>' +
      '<div class="fin-card gold"><span>住房公积金</span><b>¥' + U.money(soc.fund || 0) + '</b><small>个人 7% + 单位 7% · 计入净资产</small></div>' +
      '</div>';
    if (lp) {
      h += '<div class="section-title" style="margin-top:10px">' + lp.year + '年' + lp.month + '月工资条</div>';
      if (lp.insured) {
        var e = lp.employee, er = lp.employer;
        h += '<div class="pay-slip">' +
          '<div><span>应发工资</span><b>¥' + U.money(lp.gross) + '</b></div>' +
          '<div><span>养老（个人8%）</span><b>-¥' + U.money(e.pension) + '</b></div>' +
          '<div><span>医疗（个人2%）</span><b>-¥' + U.money(e.medical) + '</b></div>' +
          '<div><span>失业（个人0.5%）</span><b>-¥' + U.money(e.unemp) + '</b></div>' +
          '<div><span>公积金（个人7%）</span><b>-¥' + U.money(e.fund) + '</b></div>' +
          '<div><span>个人所得税（起征点5000）</span><b>-¥' + U.money(lp.tax) + '</b></div>' +
          '<div class="pay-net"><span>实发到手</span><b>¥' + U.money(lp.net) + '</b></div>' +
          '<div><span>单位另缴五险一金（33.7%）</span><b>+¥' + U.money(er.total) + '</b></div>' +
          '</div>' +
          '<div class="note">个税按 3%—45% 七级超额累进计算；个人与单位缴纳的养老、医疗、失业、公积金均计入你的社保公积金账户（可在净资产中体现）。</div>';
      } else {
        h += '<div class="note">当前职业未由单位缴纳五险一金，收入按 6% 综合费率扣减。' + (lp.gross ? '上月应发 ¥' + U.money(lp.gross) + '，实发 ¥' + U.money(lp.net) + '。' : '') + '</div>';
      }
    } else {
      h += '<div class="note" style="margin-top:8px">入职企业/机关事业单位后，单位会为你缴纳五险一金：个人部分从工资代扣（养老8% + 医疗2% + 失业0.5% + 公积金7%），单位另外承担约 33.7%；工资超过 5000 元的部分按 3%—45% 七级超额累进缴纳个税。自主创业/自由职业期间不缴纳。' + (s.job && s.job.special === 'biz' ? ' 你目前经营公司，可在公司模块为员工缴纳五险一金。' : '') + '</div>';
    }
    h += '</div>';

    /* 银行与贷款 */
    h += '<div class="card"><div class="card-head"><h3>银行 · 贷款</h3><div class="card-tools"><span class="tag">信用评分 ' + Math.round(G.creditScore(s)) + '</span></div></div>';
    h += '<div class="note">存款按月自动计息。贷款均为等额本息，每月自动从现金扣月供。可贷额度参考：消费贷 ¥' + U.money(G.loanMax(s, G.LOAN_PRODUCTS.consumer)) + '。</div>';
    h += '<div class="fin-actions">' +
      '<button class="btn btn-sm btn-ghost" data-act="fin" data-k="loan" data-arg="consumer:50000:3">消费贷 5万/3年</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="fin" data-k="loan" data-arg="consumer:100000:3">消费贷 10万/3年</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="fin" data-k="loan" data-arg="consumer:200000:5">消费贷 20万/5年</button>' +
      '</div>';
    if (f.loans.length) {
      h += '<div class="list-rows" style="margin-top:10px">';
      f.loans.forEach(function (l) {
        h += '<div class="row"><div class="row-main"><div class="row-title">' + esc(l.name) + '<span class="tag">' + (l.rate * 100).toFixed(2) + '%</span></div>' +
          '<div class="row-sub">剩余本金 ¥' + U.money(l.balance) + ' · 月供 ¥' + U.money(l.monthly) + ' · 剩余 ' + l.monthsLeft + ' 期 · 已还 ' + (l.totalMonths - l.monthsLeft) + '/' + l.totalMonths + ' 期</div>' +
          '<div class="meter"><i style="width:' + Math.round((1 - l.monthsLeft / l.totalMonths) * 100) + '%"></i></div></div>' +
          '<div class="row-right"><button class="btn btn-sm btn-ghost" data-act="fin" data-k="repay" data-arg="' + l.id + '">提前结清</button></div></div>';
      });
      h += '</div>';
    } else {
      h += '<div class="empty" style="margin-top:8px">暂无贷款</div>';
    }
    h += '</div>';

    /* 股票 */
    h += '<div class="card"><div class="card-head"><h3>股票市场</h3><div class="card-tools"><span class="tag">一手 = 100 股 · 佣金 0.05%</span></div></div>' +
      '<div class="fin-actions" style="margin-bottom:8px">' +
      '<button class="btn btn-sm btn-ghost" data-act="fin" data-k="stock-buy" data-arg="all:1">各买 1 手</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="fin" data-k="stock-sell" data-arg="all:1">各卖 1 手</button></div>';
    h += '<div class="stock-table"><div class="st-head"><span>名称/行业</span><span>现价</span><span>本月涨跌</span><span>持仓</span><span>操作</span></div>';
    G.STOCKS.forEach(function (st) {
      var price = f.mkt[st.code] || st.price;
      var chg = (f.mktChg[st.code] || 0) * 100;
      var hh = f.stocks[st.code];
      var shares = hh ? hh.shares : 0;
      var cls = chg >= 0 ? 'up' : 'down';
      h += '<div class="st-row"><span><b>' + esc(st.name) + '</b><small>' + esc(st.industry) + ' · ' + st.code + '</small></span>' +
        '<span>¥' + price.toFixed(2) + '</span>' +
        '<span class="' + cls + '">' + (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%</span>' +
        '<span>' + (shares ? shares + '股<small>' + (shares && hh ? ((price * shares - hh.cost) >= 0 ? '盈' : '亏') + U.money(Math.abs(price * shares - hh.cost)) : '') + '</small>' : '—') + '</span>' +
        '<span class="st-ops">' +
        '<button class="mini-btn" data-act="fin" data-k="stock-buy" data-arg="' + st.code + ':1">买1手</button>' +
        '<button class="mini-btn" data-act="fin" data-k="stock-sell" data-arg="' + st.code + ':1">卖1手</button>' +
        '</span></div>';
    });
    h += '</div><div class="note" style="margin-top:8px">股价每月随大盘与个股波动，可自选买卖时机；股市有风险，入市需谨慎。</div></div>';

    /* 房产 */
    var unit = G.houseUnitPrice(s.loc.tier);
    h += '<div class="card"><div class="card-head"><h3>房产</h3><div class="card-tools"><span class="tag gold">' + esc(s.loc.city) + ' 均价 ¥' + unit.toLocaleString('zh-CN') + '/㎡</span></div></div>';
    h += '<div class="house-grid">';
    G.HOUSE_AREAS.forEach(function (ha) {
      var total = unit * ha.area;
      var down = Math.round(total * 0.3);
      var loanAmt = total - down;
      var monthly = Math.round(G.monthlyPayment(loanAmt, G.LOAN_PRODUCTS.house.rate, 360));
      var tax = Math.round(total * 0.015);
      h += '<div class="house-card"><div class="hc-name">' + ha.n + ' · ' + ha.area + '㎡</div>' +
        '<div class="hc-price">总价 ¥' + U.money(total) + '</div>' +
        '<div class="hc-sub">首付三成 ¥' + U.money(down) + ' + 税费 ¥' + U.money(tax) + '</div>' +
        '<div class="hc-sub">商贷30年 月供约 ¥' + U.money(monthly) + '</div>' +
        '<div class="hc-ops">' +
        '<button class="mini-btn primary" data-act="fin" data-k="house-buy" data-arg="' + ha.area + ':loan">按揭购买</button>' +
        '<button class="mini-btn" data-act="fin" data-k="house-buy" data-arg="' + ha.area + ':full">全款 ¥' + U.money(total + tax) + '</button>' +
        '</div></div>';
    });
    h += '</div>';
    if (f.houses.length) {
      h += '<div class="list-rows" style="margin-top:10px">';
      f.houses.forEach(function (ho, i) {
        h += '<div class="row"><div class="row-main"><div class="row-title">' + esc(ho.name) + (ho.rented ? '<span class="tag green">出租中</span>' : '') + (ho.loanId ? '<span class="tag">有按揭</span>' : '') + '</div>' +
          '<div class="row-sub">' + ho.buyYear + ' 年购入 · 购入价 ¥' + U.money(ho.buyPrice) + ' · 现估值 ¥' + U.money(ho.value) + (ho.rented ? ' · 月租 ¥' + U.money(ho.rent) : '') + '</div></div>' +
          '<div class="row-right"><button class="mini-btn" data-act="fin" data-k="house-rent" data-arg="' + i + '">' + (ho.rented ? '收回' : '出租') + '</button>' +
          '<button class="mini-btn" data-act="fin" data-k="house-sell" data-arg="' + i + '">出售</button></div></div>';
      });
      h += '</div>';
    }
    h += '</div>';

    /* 车辆 */
    h += '<div class="card"><div class="card-head"><h3>车辆</h3><div class="card-tools"><span class="tag">年折旧约 14%</span></div></div><div class="house-grid">';
    G.CARS.forEach(function (car) {
      var tax = Math.round(car.price * 0.085);
      var down = Math.round(car.price * 0.3);
      var monthly = Math.round(G.monthlyPayment(car.price - down, G.LOAN_PRODUCTS.car.rate, 36));
      h += '<div class="house-card"><div class="hc-name">' + esc(car.name) + '</div>' +
        '<div class="hc-price">¥' + U.money(car.price) + ' <small>' + esc(car.level) + '</small></div>' +
        '<div class="hc-sub">购置税约 ¥' + U.money(tax) + ' · 年养车约 ¥' + U.money(car.upkeep) + '</div>' +
        '<div class="hc-sub">分期首付三成 ¥' + U.money(down) + '，月供 ¥' + U.money(monthly) + '</div>' +
        '<div class="hc-ops"><button class="mini-btn primary" data-act="fin" data-k="car-buy" data-arg="' + car.id + ':full">全款</button>' +
        '<button class="mini-btn" data-act="fin" data-k="car-buy" data-arg="' + car.id + ':loan">分期</button></div></div>';
    });
    h += '</div>';
    if (f.cars.length) {
      h += '<div class="list-rows" style="margin-top:10px">';
      f.cars.forEach(function (c, i) {
        h += '<div class="row"><div class="row-main"><div class="row-title">' + esc(c.name) + '</div>' +
          '<div class="row-sub">' + c.buyYear + ' 年购入 ¥' + U.money(c.buyPrice) + ' · 现估值 ¥' + U.money(c.value) + ' · 年养护 ¥' + U.money(c.upkeep) + '</div></div>' +
          '<div class="row-right"><button class="mini-btn" data-act="fin" data-k="car-sell" data-arg="' + i + '">出售</button></div></div>';
      });
      h += '</div>';
    }
    h += '</div>';

    /* 消费 */
    h += '<div class="card"><div class="card-head"><h3>消费升级</h3><div class="card-tools"><span class="tag">按所在城市物价浮动</span></div></div><div class="cons-grid">';
    G.CONSUMPTION.forEach(function (it) {
      var cost = Math.round(it.cost * (s.loc.tier <= 2 ? 1.2 : s.loc.tier >= 5 ? 0.8 : 1));
      var fxDesc = [];
      if (it.fx.hp) fxDesc.push('健康+' + it.fx.hp);
      if (it.fx.stress) fxDesc.push('压力' + it.fx.stress);
      if (it.fx.cha) fxDesc.push('魅力+' + it.fx.cha);
      if (it.fx.con) fxDesc.push('体质+' + it.fx.con);
      if (it.fx.int) fxDesc.push('智力+' + it.fx.int);
      if (it.fx.eq) fxDesc.push('情商+' + it.fx.eq);
      if (it.fx.mor) fxDesc.push('品德+' + it.fx.mor);
      if (it.fx.rep) fxDesc.push('声誉+' + it.fx.rep);
      if (it.fx.rel) fxDesc.push('感情+' + it.fx.rel);
      var cdLeft = G.consumeCooldown ? G.consumeCooldown(s, it.k) : 0;
      h += '<button class="cons-item" data-act="fin" data-k="consume" data-arg="' + it.k + '">' +
        '<div class="ci-name">' + esc(it.n) + (cdLeft ? '（冷却中）' : '') + '</div><div class="ci-cost">¥' + U.money(cost) + '</div>' +
        '<div class="ci-desc">' + esc(it.desc) + '<br>' + fxDesc.join(' · ') + (it.cd ? '<br>每 ' + it.cd + ' 个月可购买一次' + (cdLeft ? ' · 还需 ' + cdLeft + ' 个月' : '') : '') + '</div></button>';
    });
    h += '</div></div>';

    $('finance-body').innerHTML = h;
  }

  /* ---------------- 个人档案 ---------------- */
  function renderProfile() {
    var s = G.state;
    var finalTitle = (s.job && s.job.special === 'civil' && G.civilFullTitle) ? G.civilFullTitle(s, s.job) + ' · ' + (s.job.rankTitle || '') : s.job ? s.job.rankName : ((s.retireJob || s.lastJob) && s.age >= 50 ? ((s.flags.retired ? '退休' : '曾任') + ' · ' + (s.retireJob || s.lastJob).rankName) : jobStatusText(s)); /* v10 */
    var html = '<div class="card"><div class="card-head"><h3>个人主页</h3></div>' +
      '<div class="hero" style="border:0;padding:0;background:none;box-shadow:none">' +
      '<div class="hero-top"><div class="hero-avatar" style="width:64px;height:64px;font-size:28px"><img src="' + G.avatar(s.name) + '" alt="头像" /></div>' +
      '<div class="hero-id"><div class="hero-name" style="font-size:26px">' + esc(s.name) + '<button class="name-edit" data-act="rename">改名</button></div>' +
      '<div class="hero-meta">' + s.gender + ' · ' + s.age + ' 岁 · ' + esc(G.locName(s)) + '</div>' +
      '<div class="hero-meta">' + esc(finalTitle) + ' · ' + esc(s.edu.degree) + (s.edu.major ? ' · ' + esc(s.edu.major) : '') + '</div>' +
      '</div></div></div></div>';

    html += '<div class="card"><div class="card-head"><h3>人生数据</h3></div><div class="kv-grid">' +
      '<div class="kv"><span class="k">出生日期</span><span class="v">' + s.born.y + '年' + s.born.m + '月' + s.born.d + '日</span></div>' +
      '<div class="kv"><span class="k">人生天数</span><span class="v">' + s.stat.days + ' 天</span></div>' +
      '<div class="kv"><span class="k">晋升次数</span><span class="v">' + s.stat.promotions + ' 次</span></div>' +
      '<div class="kv"><span class="k">考试通过率</span><span class="v">' + (s.stat.exams ? Math.round(s.stat.examPass / s.stat.exams * 100) + '%' : '—') + '</span></div>' +
      '<div class="kv"><span class="k">荣誉</span><span class="v">' + s.honors.length + ' 项</span></div>' +
      '<div class="kv"><span class="k">廉政风险</span><span class="v">' + Math.round(s.st.corr) + ' / 100</span></div>' +
      '</div></div>';

    if (s.job) {
      var pj = s.job, pStep = (pj.ladder && pj.ladder[pj.rankI]) || {};
      html += '<div class="card"><div class="card-head"><h3>现任职务</h3><div class="card-tools"><span class="tag gold">' + esc(pj.rankTitle || pStep.band || pj.name || '') + '</span></div></div><div class="kv-grid">' +
        kv('职务全称', '<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, pj) : (pj.rankName || '—')) + '</b>') +
        kv('单位', esc(pj.org || pj.company || '—') + (pj.orgLevel ? '（' + esc(G.CIVIL_ORG_LEVEL_NAME[pj.orgLevel] || '') + '）' : '')) +
        (pj.special === 'civil' ? kv('职级 / 级别', esc(pj.rankTitle || '') + ' · ' + esc(G.civilLvName(pj.lv))) : kv('职业 / 层级', esc(pj.name || '') + (pStep.band ? ' · ' + esc(pStep.band) : ''))) +
        (G.policeRankOf && G.policeRankOf(pj) ? kv('警衔', esc(G.policeRankOf(pj))) : '') +
        kv('任职时间', pj.special === 'civil' ? esc(G.civilTenureText(s, pj)) : (Math.floor((pj.totalMonths != null ? pj.totalMonths : pj.months || 0) / 12) + ' 年 ' + ((pj.totalMonths != null ? pj.totalMonths : pj.months || 0) % 12) + ' 个月')) +
        kv('兼任', pj.concurrent && pj.concurrent.length ? esc(pj.concurrent.join('、')) : '—') +
        '</div></div>';
    }
    /* 个人档案：学历证书 */
    html += diplomasCard(s);

    /* 成就图鉴（跨局保存） */
    if (G.achievementList) {
      var achs = G.achievementList();
      var unlockedN = achs.filter(function (a) { return a.unlocked; }).length;
      html += '<div class="card"><div class="card-head"><h3>成就图鉴</h3><div class="card-tools"><span class="tag gold">已解锁 ' + unlockedN + ' / ' + achs.length + '</span></div></div>' +
        '<div class="note" style="margin-bottom:10px">成就跨局保存在本机。金婚、百岁、上市、白手起家千万、厅局级、传奇人生……每一局都在为图鉴添砖。</div><div class="ach-grid">';
      achs.forEach(function (a) {
        html += '<div class="ach' + (a.unlocked ? ' unlocked' : ' locked') + '">' +
          '<div class="ach-icon">' + esc(a.unlocked ? a.icon : '?') + '</div><div class="ach-main">' +
          '<div class="ach-name">' + esc(a.n) + '</div><div class="ach-desc">' + esc(a.d) + '</div>' +
          (a.unlocked && a.when ? '<div class="ach-when">' + esc(a.when.name || '') + ' · ' + a.when.year + '年 · ' + a.when.age + '岁解锁</div>' : '<div class="ach-when">未解锁</div>') +
          '</div></div>';
      });
      html += '</div></div>';
    }

    /* 荣誉 */
    html += '<div class="card"><div class="card-head"><h3>荣誉墙</h3></div>';
    if (s.honors.length) {
      html += '<div class="honor-grid">';
      s.honors.forEach(function (h) {
        html += '<div class="honor"><div class="medal">★</div><div><div class="h-name">' + esc(h.name) + '</div>' +
          '<div class="h-when">' + h.year + ' 年 · ' + h.age + ' 岁</div></div></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="empty">还没有获得荣誉</div>';
    }
    html += '</div>';

    /* 经历 */
    html += '<div class="card"><div class="card-head"><h3>人生经历</h3></div><div class="timeline">';
    if (s.timeline.length) {
      s.timeline.slice().reverse().forEach(function (t) {
        html += '<div class="tl-item major"><div class="tl-year">' + t.y + ' 年 · ' + t.age + ' 岁</div>' +
          '<div class="tl-text">' + esc(t.text) + '</div></div>';
      });
    } else {
      html += '<div class="empty">暂无</div>';
    }
    html += '</div></div>';

    $('profile-body').innerHTML = html;
  }

  /* ---------------- 弹窗 ---------------- */
  var quizState = null;
  var lastModalPending = null;

  function renderModal() {
    var s = G.state;
    var layer = $('modal-layer');
    if (!s || !s.pending) {
      lastModalPending = null;
      /* v21：主动行动弹窗打开且无子弹窗时保留弹窗（选完一项不自动返回主页），
         由 openActions 局部刷新列表；手动点「关闭」才关。已关闭（hidden）时不触碰。 */
      if (s && !s.dead && layer.querySelector('.modal-actions')) return;
      layer.classList.add('hidden'); layer.innerHTML = ''; return;
    }
    var p = s.pending;
    var keepScroll = 0;
    if (lastModalPending === p) {
      var prevBody = layer.querySelector('.modal-body');
      if (prevBody) keepScroll = prevBody.scrollTop;
    }
    layer.classList.remove('hidden');

    var body = '', foot = '';
    if (p.kind === 'choice') {
      body = (p.desc ? '<div class="note" style="margin-bottom:12px;white-space:pre-line">' + esc(p.desc) + '</div>' : '') + '<div class="opt-list">';
      p.options.forEach(function (o, i) {
        var blk = G.optionBlock ? G.optionBlock(s, p, o, p.options) : { blocked: !!o.disabled, reason: o.disabledReason || '' };
        body += '<button class="opt"' + (blk.blocked ? ' disabled aria-disabled="true"' : ' data-act="pick" data-i="' + i + '"') + '><div class="o-label"><span>' + esc(o.t) + '</span>' +
          (o.note ? '<span class="o-cost">' + esc(o.note) + '</span>' : '') + '</div>' +
          (o.d ? '<div class="o-desc">' + esc(o.d) + '</div>' : '') +
          (blk.reason ? '<div class="o-desc">' + (blk.blocked ? '⛔ ' : '⚠ ') + esc(blk.reason) + '</div>' : '') + '</button>';
      });
      body += '</div>';
      if (p.cancellable) foot = '<button class="btn btn-ghost" data-act="cancel-choice">' + esc(p.cancelLabel || '取消') + '</button>';
    } else if (p.kind === 'quiz') {
      if (!quizState || quizState.token !== p) {
        quizState = { token: p, answers: p.questions.map(function () { return null; }) };
      }
      body = '<div class="note" style="margin-bottom:12px">' + esc(p.desc) + '</div>';
      p.questions.forEach(function (q, qi) {
        body += '<div class="quiz-q"><div class="quiz-stem">' + (qi + 1) + '. ' + esc(q.q) + '</div><div class="quiz-opts">';
        q.o.forEach(function (o, oi) {
          var sel = quizState.answers[qi] === oi ? ' sel' : '';
          body += '<button class="quiz-opt' + sel + '" data-act="ans" data-q="' + qi + '" data-o="' + oi + '">' +
            String.fromCharCode(65 + oi) + '. ' + esc(o) + '</button>';
        });
        body += '</div></div>';
      });
      foot = (p.cancellable ? '<button class="btn btn-ghost" data-act="cancel-choice">' + esc(p.cancelLabel || '放弃考试') + '</button>' : '') +
        '<button class="btn btn-primary" data-act="submit-quiz">交 卷</button>';
    } else if (p.kind === 'daily') {
      var ev = p.events[p.idx];
      if (ev) {
        body = '<div class="note" style="margin-bottom:10px">今日事件 ' + (p.idx + 1) + ' / ' + p.events.length + '</div>' +
          '<div class="quiz-stem">' + esc(ev.text) + '</div><div class="opt-list" style="margin-top:12px">';
        ev.opts.forEach(function (o, i) {
          var blk = G.optionBlock ? G.optionBlock(s, p, o, ev.opts) : { blocked: !!o.disabled, reason: o.disabledReason || '' };
          body += '<button class="opt"' + (blk.blocked ? ' disabled aria-disabled="true"' : ' data-act="daily-pick" data-i="' + i + '"') + '><div class="o-label"><span>' + esc(o.t) + '</span></div>' +
            (blk.reason ? '<div class="o-desc">' + (blk.blocked ? '⛔ ' : '⚠ ') + esc(blk.reason) + '</div>' : '') + '</button>';
        });
        body += '</div>';
        foot = '<button class="btn btn-ghost" data-act="daily-skip">跳过这件事</button>';
      }
    } else if (p.kind === 'info') {
      body = '<div class="result-box"><div class="result-score">' + esc(p.title) + '</div>' +
        '<div class="result-label">' + esc(p.eyebrow || '') + '</div>' +
        '<div class="result-text">' + esc(p.desc) + '</div></div>';
      foot = '<button class="btn btn-primary" data-act="close-info">继 续</button>';
    } else if (p.kind === 'death') {
      var sm = p.summary || {};
      var dims = sm.dims || {};
      function dimBar(label, val) {
        return '<div class="sc-dim"><span>' + label + '</span><div class="sc-bar"><i style="width:' + U.clamp(val || 0, 0, 100) + '%"></i></div><b>' + (val || 0) + '</b></div>';
      }
      body = '<div class="share-card">' +
        '<div class="sc-seal">生</div>' +
        '<div class="sc-eyebrow">浮 生 百 年 · 人 生 终 章</div>' +
        '<div class="sc-name">' + esc(sm.name || s.name) + '</div>' +
        '<div class="sc-years">' + (sm.birthYear || '—') + ' — ' + (sm.deathYear || '—') + ' · 享年 ' + (sm.age || 0) + ' 岁 · ' + esc(sm.place || '') + '</div>' +
        '<div class="sc-title">' + esc(sm.title || '人生总结') + '<span>评分 ' + (sm.score || 0) + ' / 100</span></div>' +
        (sm.epitaph ? '<div class="sc-epitaph">「' + esc(sm.epitaph) + '」</div>' : '') +
        '<div class="sc-dims">' + dimBar('财富', dims.wealth) + dimBar('地位', dims.status) + dimBar('家庭', dims.family) +
        dimBar('健康', dims.health) + dimBar('声誉', dims.rep) + dimBar('幸福', dims.happiness) + '</div>' +
        '<div class="sc-facts">' +
        '<span>净资产 ¥' + U.money(sm.netWorth || 0) + '</span>' +
        (sm.marriage ? '<span>与' + esc(sm.marriage) + '相伴' + (sm.marriageYears || 0) + '年</span>' : '<span>未婚</span>') +
        '<span>子女 ' + (sm.children || 0) + ' 人' + (sm.grandchildren ? ' · 孙辈 ' + sm.grandchildren + ' 人' : '') + '</span>' +
        '<span>' + esc(sm.finalJob || '') + '</span></div>' +
        ((sm.achievements && sm.achievements.length) ? '<div class="sc-ach">本局成就：' + esc(sm.achievements.join(' · ')) + '</div>' : '') +
        '<div class="sc-foot">长按截图，分享这一生</div></div>' +
        '<div class="death-score"><div class="ds-title">' + esc(sm.title || '人生总结') + '</div>' +
        '<div class="ds-num">人生评分 ' + (sm.score || 0) + ' / 100 · 幸福 ' + (sm.happiness || 0) + ' · 第 ' + (sm.generation || 1) + ' 代</div></div>' +
        '<div class="death-summary">' +
        '<div class="death-item"><span>生卒</span><b>' + (sm.birthYear || '—') + ' — ' + (sm.deathYear || '—') + '（享年 ' + (sm.age || 0) + ' 岁）</b></div>' +
        '<div class="death-item"><span>离世原因</span><b>' + esc(sm.reason || '—') + '</b></div>' +
        '<div class="death-item"><span>出生地</span><b>' + esc(sm.place || '—') + '</b></div>' +
        '<div class="death-item"><span>最高学历</span><b>' + esc(sm.degree || '无') + '</b></div>' +
        '<div class="death-item"><span>最终事业</span><b>' + esc(sm.finalJob || '无') + '</b></div>' +
        '<div class="death-item"><span>净资产</span><b>¥' + U.money(sm.netWorth || 0) + '</b></div>' +
        '<div class="death-item"><span>婚姻</span><b>' + (sm.marriage ? esc(sm.marriage) : '未婚/离异') + '</b></div>' +
        '<div class="death-item"><span>子女</span><b>' + (sm.children || 0) + ' 人</b></div>' +
        '<div class="death-item"><span>荣誉</span><b>' + (sm.honors || 0) + ' 项</b></div>' +
        '<div class="death-item"><span>政治面貌</span><b>' + esc(sm.party || '群众') + '</b></div>' +
        '<div class="death-item"><span>婚姻经历</span><b>结婚 ' + (sm.marriages || 0) + ' 次 · 离婚 ' + (sm.divorces || 0) + ' 次 · 丧偶 ' + (sm.widowed || 0) + ' 次 · 最长 ' + (sm.marriageYears || 0) + ' 年</b></div>' +
        (sm.will ? '<div class="death-item"><span>遗嘱</span><b>' + esc(sm.will.label) + '（捐赠' + sm.will.donate + '%' + (sm.will.donateAmt ? '，约¥' + U.money(sm.will.donateAmt) : '') + '）</b></div>' : '') +
        ((sm.diseases && sm.diseases.length) ? '<div class="death-item"><span>患病史</span><b>' + esc(sm.diseases.join('、')) + '</b></div>' : '') +
        '</div>' +
        '<div class="note" style="margin-top:8px">这一生的足迹：' + esc((sm.highlights || []).join('；') || '平平淡淡才是真') + '。</div>';
      if (s && s.children && s.children.length) {
        body += '<div class="hr"></div><div class="section-title">子女（可继承其一继续家族人生）</div><div class="list-rows">';
        s.children.forEach(function (c) {
          var last = c.lifeLog && c.lifeLog.length ? c.lifeLog[c.lifeLog.length - 1] : '尚在成长';
          body += '<div class="row"><div class="row-main"><div class="row-title">' + esc(c.name) + '<span class="tag blue">' + c.gender + '</span><span class="tag">' + c.age + ' 岁</span></div>' +
            '<div class="row-sub">' + G.childTalent(c.talentKey).n + '天赋 ' + c.talentScore + ' · 培养等级 ' + c.talentLv + ' · 亲子关系 ' + Math.round(c.bond) + ' · ' + esc(last) + '</div></div></div>';
        });
        body += '</div><div class="note" style="margin-top:8px">选择「继承子女继续游玩」后，将由其中一位子女接续人生，并按 10%—30% 超额累进缴纳继承税后继承你的净资产。</div>';
      }
      foot = (p.canInherit ? '<button class="btn btn-primary" data-act="death-inherit">' + ((s && s.children && s.children.length) ? '继承子女继续游玩' : '继承配偶继续游玩') + '</button>' : '') +
        '<button class="btn btn-ghost" data-act="death-end">结束这一生</button>';
    } else if (p.kind === 'market') {
      body = '<div class="note" style="margin-bottom:12px">' + esc(p.desc) + '</div><div class="market-grid">';
      p.cands.forEach(function (c, i) {
        var pct = Math.round(c.chance * 100);
        body += '<div class="m-card">' +
          '<div class="m-top"><div class="m-avatar"><img src="' + G.avatar(c.name) + '" alt="" /></div>' +
          '<div><div class="m-name">' + esc(c.name) + '<span class="tag ' + (c.gender === '女' ? 'pink' : 'blue') + '">' + c.gender + '</span></div>' +
          '<div class="m-sub">' + c.age + ' 岁 · ' + esc(c.edu) + ' · ' + esc(c.job) + '</div>' +
          '<div class="m-sub">' + esc(c.province) + esc(c.city) + ' · ' + esc(c.family) + '</div>' +
          '<div class="m-sub">车房：' + esc(c.houseDesc || '暂无房') + ' · ' + esc(c.carDesc || '暂无车') + '</div>' +
          '<div class="m-sub">家庭情况：' + esc(c.famDetail || c.family || '—') + '</div></div></div>' +
          '<div class="m-stats">' +
          '<span>月收入 <b>¥' + U.money(c.income) + '</b></span>' +
          '<span>颜值 <b>' + c.cha + '</b></span><span>情商 <b>' + c.eq + '</b></span><span>品德 <b>' + c.mor + '</b></span>' +
          '</div>' +
          '<div class="m-bride">' + (s.gender === '女'
            ? '男方需给付你彩礼：<b>¥' + U.money(c.bridePrice * 10000) + '</b>（' + esc(c.province) + '习俗）'
            : '彩礼参考：<b>¥' + U.money(c.bridePrice * 10000) + '</b>（' + esc(c.province) + '习俗）') +
          '<div class="m-note">' + esc(c.brideNote || '') + '</div></div>' +
          '<div class="m-chance">表白交往成功率约 <b>' + pct + '%</b>' + (c.looked ? ' <span class="tag green">已约见</span>' : '') + '</div>' +
          '<div class="m-ops">' +
          '<button class="btn btn-sm btn-ghost" data-act="market-meet" data-i="' + i + '">约见（¥200）</button>' +
          '<button class="btn btn-sm btn-primary" data-act="market-propose" data-i="' + i + '">表白交往</button>' +
          '</div></div>';
      });
      body += '</div>';
      if (!p.cands.length) body += '<div class="empty">这一批对象都已经没有缘分了，换一批看看吧。</div>';
      foot = '<button class="btn btn-ghost" data-act="market-refresh">换一批（¥200）</button>' +
        '<button class="btn btn-ghost" data-act="market-close">离 开</button>';
    } else if (p.kind === 'recruit') {
      var hb = s.biz;
      var hasHR = G.bizHasHR && G.bizHasHR(hb);
      body = '<div class="note" style="margin-bottom:12px">' + esc(p.desc) + '</div><div class="market-grid">';
      p.cands.forEach(function (c, i) {
        var rs = c.resume || {};
        body += '<div class="m-card recruit-card">' +
          '<div class="m-top"><div class="m-avatar"><img src="' + G.avatar(c.name) + '" alt="" /></div>' +
          '<div><div class="m-name">' + esc(c.name) + '<span class="tag ' + (c.gender === '女' ? 'pink' : 'blue') + '">' + c.gender + '</span>' +
          '<span class="tag">' + esc(c.deptName) + '</span></div>' +
          '<div class="m-sub">' + c.age + ' 岁 · ' + esc(c.edu) + ' · ' + esc(c.major) + '</div>' +
          '<div class="m-sub">应聘岗位：<b>' + esc(c.position) + '</b> · ' + c.yrs + ' 年经验</div></div></div>' +
          '<div class="m-stats"><span>能力 <b>' + c.skill + '</b></span><span>学历 <b>' + esc(c.edu) + '</b></span><span>期望月薪 <b>¥' + U.money(c.salary) + '</b></span></div>' +
          (c.open ? '<div class="resume-box">' +
            '<div><span>求职意向</span>' + esc(rs.intent || c.position) + '</div>' +
            '<div><span>教育背景</span>' + esc(rs.eduDesc || '') + '</div>' +
            '<div><span>工作经历</span>' + esc(rs.expDesc || '') + '</div>' +
            '<div><span>核心业绩</span>' + esc(rs.highlight || '') + '</div>' +
            '<div><span>个人优势</span>' + esc(rs.strength || '') + '</div>' +
            '<div><span>待改进处</span>' + esc(rs.weakness || '') + '</div>' +
            '<div><span>薪资期望</span>' + esc(rs.expectation || '') + '</div>' +
            '</div>' : '') +
          '<div class="m-ops">' +
          '<button class="btn btn-sm btn-ghost" data-act="recruit-view" data-i="' + i + '">' + (c.open ? '收起简历' : '查看简历') + '</button>' +
          '<button class="btn btn-sm btn-primary" data-act="recruit-hire" data-i="' + i + '">录用</button>' +
          '</div></div>';
      });
      body += '</div>';
      if (!p.cands.length) body += '<div class="empty">这一批候选人都已处理，换一批或使用 HR 自动招聘吧。</div>';
      foot = (hasHR
        ? '<button class="btn btn-primary" data-act="recruit-auto">HR 自动招聘（择优录用）</button>'
        : '<span class="tag">尚无 HR · 招一名人力资源部员工后可自动招聘</span>') +
        '<button class="btn btn-ghost" data-act="recruit-refresh">换一批（¥300）</button>' +
        '<button class="btn btn-ghost" data-act="recruit-close">离 开</button>';
    }

    layer.innerHTML = '<div class="modal"><div class="modal-head">' +
      '<div class="modal-eyebrow">' + esc(p.eyebrow || '') + '</div>' +
      '<div class="modal-title">' + esc(p.title) + '</div></div>' +
      '<div class="modal-body">' + body + '</div>' +
      (foot ? '<div class="modal-foot">' + foot + '</div>' : '') + '</div>';
    lastModalPending = p;
    if (keepScroll) {
      var newBody = layer.querySelector('.modal-body');
      if (newBody) newBody.scrollTop = keepScroll;
    }
  }

  /* ---------------- 主动行动列表（分类导航 + 新解锁标记） ----------------
     v18：主标题并列成标签页，点哪个展开哪个，不再长滑；
     排序按常用程度，考证所在的「学习提升」沉到最后。 */
  var ACTION_CATS = [
    { n: '工作事业', ks: ['jobhunt', 'fallback_job', 'claim_unemployment', 'civil', 'enlist', 'startbiz', 'biz_ops', 'biz_recruit', 'biz_ipo', 'biz_finance', 'media_side', 'transfer', 'civil_second', 'integrity', 'transfer_civil', 'mil_track', 'mil_drill', 'resign', 'biz_close'] },
    { n: '家庭社交', ks: ['romance', 'date', 'couple', 'child', 'child_train', 'parents_care', 'kid_family', 'v6_kid_support', 'v6_mil_family', 'end_affair', 'affair'] },
    { n: '党派组织', ks: ['apply_party', 'join_league', 'branch_act', 'party_lobby', 'branch_election', 'party_election', 'party_policy', 'party_vote', 'switch_party', 'leave_party'] },
    { n: '健康运动', ks: ['sport', 'hobby_pet'] },
    { n: '生活保障', ks: ['annual_plan', 'legacy_center', 'move_city', 'insurance', 'legal_aid', 'veteran_life'] },
    { n: '晚年安排', ks: ['retire_life', 'will', 'biz_retire'] },
    { n: '其他', ks: ['v6_npc_maintain', 'v6_npc_help'] },
    { n: '学习提升', ks: ['campus_life', 'upgrade_degree', 'self_study', 'mil_exam', 'mil_study', 'license', 'cert'] }
  ];
  /* 分类内常用优先：按上面 ks 的顺序排，考证（cert）天然最后 */
  function actionPriority(a) {
    for (var i = 0; i < ACTION_CATS.length; i++) {
      var idx = ACTION_CATS[i].ks.indexOf(a.k);
      if (idx >= 0) return idx;
    }
    return 999;
  }
  function actionCat(k) {
    for (var i = 0; i < ACTION_CATS.length; i++) {
      if (ACTION_CATS[i].ks.indexOf(k) >= 0) return ACTION_CATS[i].n;
    }
    return '其他';
  }
  function actionKey(a) { return a.k + (a.cert ? ':' + a.cert : (a.arg ? ':' + a.arg : '')); }
  function ensureSeen() {
    if (seenActions) return seenActions;
    try {
      var raw = localStorage.getItem('fusheng100_seen_actions');
      seenActions = raw ? JSON.parse(raw) : null;
    } catch (e) { seenActions = null; }
    if (!seenActions) {
      /* 首次使用：把当前已解锁的行动记为已见，之后新解锁的才标「新」 */
      seenActions = {};
      G.actions().forEach(function (a) { seenActions[actionKey(a)] = 1; });
      saveSeen();
    }
    return seenActions;
  }
  function saveSeen() {
    try { localStorage.setItem('fusheng100_seen_actions', JSON.stringify(seenActions || {})); } catch (e) {}
  }
  function isNewAction(a) {
    if (!G.state || G.state.pending) return false;
    return !ensureSeen()[actionKey(a)];
  }

  /* opts.refresh：执行完一项后原地刷新（留在当前分类、保留列表滚动位置，
     分类数量/新标记/可用项按最新状态重算）；当前分类已空时落到第一个有项的分类。 */
  function openActions(selectedCat, opts) {
    var refresh = !!(opts && opts.refresh);
    if (G.state && G.state.life && G.state.life.guide) G.state.life.guide.done.actions = 1; /* 新手引导进度 */
    var acts = G.actions();
    var s = G.state;
    var seen = ensureSeen();
    var groups = {};
    acts.forEach(function (a) {
      var c = actionCat(a.k);
      (groups[c] = groups[c] || []).push(a);
    });
    var order = ACTION_CATS.map(function (c) { return c.n; });
    order.forEach(function (cat) {
      if (groups[cat]) groups[cat].sort(function (x, y) { return actionPriority(x) - actionPriority(y); });
    });
    var cats = order.filter(function (cat) { return groups[cat] && groups[cat].length; });
    /* 默认展开最常用分类：待业先看找工作，退休先看晚年安排，否则第一个分类 */
    var active = selectedCat && groups[selectedCat] && groups[selectedCat].length ? selectedCat : null;
    if (!active && refresh) active = cats[0] || null;
    if (!active) {
      var hasJob = acts.some(function (a) { return a.k === 'jobhunt'; });
      if (hasJob && groups['工作事业']) active = '工作事业';
      else if (s && (s.flags.retired || s.age >= 60) && groups['晚年安排']) active = '晚年安排';
      else if (acts.some(function (a) { return a.k === 'fallback_job'; }) && groups['工作事业']) active = '工作事业';
      else active = cats[0] || null;
    }
    /* 各分类新行动数（在标记已见之前算，供标题徽标显示） */
    var newCounts = {};
    cats.forEach(function (cat) {
      newCounts[cat] = groups[cat].filter(function (a) { return !seen[actionKey(a)]; }).length;
    });
    /* 当前分类的行动卡（切换分类时只换这一块，不重建弹窗） */
    var cards = '';
    if (!acts.length) {
      cards = '<div class="empty">当前没有可选的主动行动</div>';
    } else {
      cards += '<div class="choice-cards action-cards">';
      (groups[active] || []).forEach(function (a) {
        var isNew = !seen[actionKey(a)];
        cards += '<button class="choice-card' + (isNew ? ' is-new' : '') + '" data-act="do-action" data-from="actions" data-cat="' + esc(active || '') + '" data-k="' + a.k + '" data-arg="' + esc(a.cert || a.arg || '') + '">' +
          '<div class="c-name">' + esc(a.n) + (isNew ? '<span class="new-badge">新</span>' : '') + '</div>' +
          '<div class="c-sub">' + esc(a.d || '') + '</div></button>';
      });
      cards += '</div>';
    }
    /* 只把当前展开分类视为已查看，未点开分类的新标记保留在标题上 */
    if (active && groups[active]) {
      groups[active].forEach(function (a) { seen[actionKey(a)] = 1; });
      saveSeen();
    }
    var body = '';
    if (acts.length) {
      /* 主标题并列：横向标签，点哪个展开哪个（固定在列表上方，不随列表滚动） */
      body += '<div class="action-tabs" role="tablist" aria-label="主动行动分类">';
      cats.forEach(function (cat) {
        var on = cat === active;
        body += '<button class="action-tab' + (on ? ' active' : '') + '" role="tab" aria-selected="' + on + '"' +
          ' data-act="action-cat" data-k="' + esc(cat) + '">' + esc(cat) +
          '<span class="action-tab-count">' + groups[cat].length + '</span>' +
          (newCounts[cat] && !on ? '<span class="action-tab-new">新' + newCounts[cat] + '</span>' : '') +
          '</button>';
      });
      body += '</div>';
    }
    body += '<div class="action-list">' + cards + '</div>';
    var layer = $('modal-layer');
    /* v19/v21：弹窗已打开时切分类或执行完一项后刷新，只换弹窗主体
       （标签行+列表，数量与可用项实时更新），不重建遮罩/弹窗外壳、
       不重播入场动画，消除重影闪烁；弹窗固定高度（见 .modal-actions）。
       切分类列表回顶部，执行后刷新保留滚动位置方便继续选下一项。 */
    var existingBody = selectedCat && !layer.classList.contains('hidden')
      ? layer.querySelector('.modal-actions .action-body') : null;
    if (existingBody) {
      var oldList = existingBody.querySelector('.action-list');
      var keepScroll = refresh && oldList ? oldList.scrollTop : 0;
      existingBody.innerHTML = body;
      var newList = existingBody.querySelector('.action-list');
      if (newList) newList.scrollTop = keepScroll;
      return active;
    }
    layer.classList.remove('hidden');
    layer.innerHTML = '<div class="modal modal-actions"><div class="modal-head"><div class="modal-eyebrow">主 动 行 动</div>' +
      '<div class="modal-title">你想做什么</div></div><div class="modal-body action-body">' + body + '</div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-act="close-sheet">关 闭</button></div></div>';
    return active;
  }
  UI.openActions = openActions;
  UI.actionCats = function () { return ACTION_CATS.map(function (c) { return c.n; }); };

  /* ---------------- 新游戏设置 ---------------- */
  function openSetup() {
    var baseAttrs = {};
    ATTR_META.forEach(function (a) { baseAttrs[a.k] = G.util.int(18, 38); });
    setup = {
      gender: '男',
      province: '', city: '', county: '',
      clsKey: '', structKey: '',
      name: '',
      baseAttrs: baseAttrs,
      attrBonus: { int: 0, con: 0, cha: 0, eq: 0, mor: 0, luck: 0 }
    };
    var clsOpts = G.FAMILY_CLASSES.map(function (c) {
      return '<button class="choice-card" data-act="set-cls" data-k="' + c.key + '"><div class="c-name">' + c.name +
        '</div><div class="c-sub">' + c.desc + '</div></button>';
    }).join('');
    var stOpts = G.FAMILY_STRUCTS.map(function (c) {
      return '<button class="choice-card" data-act="set-struct" data-k="' + c.key + '"><div class="c-name">' + c.name +
        '</div><div class="c-sub">' + c.desc + '</div></button>';
    }).join('');
    var provOpts = G.REGIONS.map(function (p) { return '<option value="' + p.name + '">' + p.name + '</option>'; }).join('');

    var layer = $('modal-layer');
    layer.classList.remove('hidden');
    layer.innerHTML = '<div class="modal" style="width:min(760px,100%)">' +
      '<div class="modal-head"><div class="modal-eyebrow">人 生 设 置</div><div class="modal-title">你将以怎样的身份来到这个世界</div></div>' +
      '<div class="modal-body">' +
      '<div class="section-title">性别与姓名</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px">' +
      '<div class="hero-avatar" id="setup-avatar" style="width:48px;height:48px;font-size:22px"><img src="' + G.avatar('无名') + '" alt="头像预览" /></div>' +
      '<button class="chip active" data-act="set-gender" data-k="男">男</button>' +
      '<button class="chip" data-act="set-gender" data-k="女">女</button>' +
      '<input id="setup-name" class="setup-input" placeholder="姓名（留空则随机）" value="" />' +
      '<button class="btn btn-sm btn-ghost" data-act="rand-name">随机姓名</button>' +
      '</div>' +
      '<div class="note" style="margin-bottom:14px">头像会根据你的姓名自动生成（同名同头像），改名后头像也会随之变化。</div>' +
      '<div class="section-title">出生地</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px">' +
      '<select id="sel-prov" class="setup-select">' + provOpts + '</select>' +
      '<select id="sel-city" class="setup-select"></select>' +
      '<select id="sel-county" class="setup-select"></select>' +
      '<button class="btn btn-sm btn-ghost" data-act="rand-place">随机出生地</button>' +
      '</div>' +
      '<div class="note" style="margin-bottom:14px">共收录 ' + G.regionMeta.provinces + ' 个省级行政区、' +
      G.regionMeta.cities + ' 个地级行政区、' + G.regionMeta.counties + ' 个县级行政区。' +
      '<b>出生地影响：</b>一线/省会城市生活成本更高、好学校与好工作机会更多；小县城开支低、竞争小，但升学与就业资源相对有限。出生地也会影响彩礼习俗与房价。</div>' +
      '<div class="section-title">随机基础属性 + 自主加点（共 30 点，可自由分配）</div>' +
      '<div id="setup-attrs"></div>' +
      '<div class="section-title">家庭阶层</div>' +
      '<div class="note" style="margin-bottom:10px"><b>家庭阶层影响：</b>决定父母职业、家庭收入与教育投入，童年培养方向也不同（如军人家庭重体质品德、从政家庭重情商）。阶层越好，大学期间家庭支持越多；不选则随机。</div>' +
      '<div class="choice-cards" style="margin-bottom:14px">' + clsOpts + '</div>' +
      '<div class="section-title">人生种子与挑战模式</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:6px">' +
      '<input id="setup-seed" class="setup-input" placeholder="种子码（留空自动生成）" value="" />' +
      '<select id="setup-challenge" class="setup-select">' +
      (G.CHALLENGES || [{id:'',n:'自由人生'}]).map(function (c) { return '<option value="' + c.id + '">' + c.n + (c.goal ? '：' + c.goal : '') + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="note" style="margin-bottom:14px"><b>种子码：</b>输入相同种子码将复现相同的出生、家庭与属性开局，可分享给朋友同局竞技。<b>挑战模式：</b>白手起家、县乡逆袭、金婚人生、百岁老人、清廉一生、军旅荣光、上市敲钟、平凡幸福，跨局记录完成情况。</div>' +
      '<div class="section-title">家庭结构</div>' +
      '<div class="note" style="margin-bottom:10px"><b>家庭结构影响：</b>双亲家庭照料与经济最完整；单亲家庭更早懂事但支持较少；孤儿院长大最独立，大学有助学金兜底。不选则随机。</div>' +
      '<div class="choice-cards">' + stOpts + '</div>' +
      '</div>' +
      '<div class="note" style="margin-top:12px">新手提示：点「快速开始」随机出生立刻开局；首局目标路径会显示在目标卡。游戏每推进一次自动存档（独立自动槽，不覆盖手动档），关页不丢局。</div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-act="cancel-setup">取 消</button>' +
      '<button class="btn btn-ghost" data-act="quick-start">快速开始</button>' +
      '<button class="btn btn-primary" data-act="start-game">开 始 人 生</button></div>' +
      '</div>';

    setTimeout(function () {
      var sp = $('sel-prov');
      if (!sp) return;
      fillCities();
      sp.onchange = function () { fillCities(); };
      $('sel-city').onchange = fillCounties;
      fillCounties();
      var ni = $('setup-name');
      if (ni) ni.addEventListener('input', updateSetupAvatar);
      renderSetupAttrs();
    }, 0);
  }

  var ATTR_META = [
    { k: 'int', n: '智力', d: '学习与考试' }, { k: 'con', n: '体质', d: '健康与吃苦' },
    { k: 'cha', n: '魅力', d: '相亲与人缘' }, { k: 'eq', n: '情商', d: '交际与晋升' },
    { k: 'mor', n: '品德', d: '声誉与入党' }, { k: 'luck', n: '运气', d: '机遇与意外' }
  ];
  function attrUsed() {
    var u = 0;
    ATTR_META.forEach(function (a) { u += (setup.attrBonus[a.k] || 0); });
    return u;
  }
  function renderSetupAttrs() {
    var box = $('setup-attrs');
    if (!box) return;
    var left = 30 - attrUsed();
    box.innerHTML = '<div class="attr-alloc">' + ATTR_META.map(function (a) {
      var v = setup.attrBonus[a.k] || 0;
      var base = (setup.baseAttrs && setup.baseAttrs[a.k]) || 20;
      return '<div class="attr-alloc-row"><div><div class="nm">' + a.n + '</div><div class="note" style="font-size:11px">' + a.d + '</div>' +
        '<div class="note" style="font-size:11px">随机基础 ' + base + ' → 最终 <b>' + (base + v) + '</b></div></div>' +
        '<button class="mini-round" data-act="attr-minus" data-k="' + a.k + '"' + (v <= 0 ? ' disabled' : '') + '>−</button>' +
        '<span class="val">+' + v + '</span>' +
        '<button class="mini-round" data-act="attr-plus" data-k="' + a.k + '"' + (left <= 0 ? ' disabled' : '') + '>＋</button></div>';
    }).join('') + '</div>' +
      '<div class="note" style="margin-bottom:14px">已先为你随机生成基础属性，再提供 <b>30 点</b> 自主加点。剩余可分配点数：<b id="setup-attr-left">' + left + '</b> / 30。' +
      '<b>属性上限 100</b>，一生中还能靠事件、培养与行动继续成长（面板显示一位小数）。属性影响考试、健康、相亲成功率、晋升与机遇，分配后开局即生效。</div>';
  }

  function updateSetupAvatar() {
    var box = $('setup-avatar');
    if (!box) return;
    var ni = $('setup-name');
    var nm = (ni && ni.value.trim()) || '无名';
    var img = box.querySelector('img');
    if (img) img.src = G.avatar(nm);
  }

  function fillCities() {
    var sp = $('sel-prov'), sc = $('sel-city'), sn = $('sel-county');
    if (!sp || !sc) return;
    var p = G.getProvince(sp.value);
    sc.innerHTML = p.cities.map(function (c) { return '<option value="' + c.name + '">' + c.name + '</option>'; }).join('');
    fillCounties();
  }

  function fillCounties() {
    var sc = $('sel-city'), sn = $('sel-county');
    if (!sc || !sn) return;
    var prov = $('sel-prov').value;
    var counties = G.getCounties(prov, sc.value);
    sn.innerHTML = counties.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
  }

  function startGame() {
    var nameInput = $('setup-name');
    var prov = $('sel-prov').value;
    var city = $('sel-city').value;
    var county = $('sel-county').value;
    var cfg = {
      gender: setup.gender, name: (nameInput && nameInput.value.trim()) || '',
      province: prov || undefined, city: city || undefined, county: county || undefined,
      clsKey: setup.clsKey || undefined, structKey: setup.structKey || undefined,
      baseAttrs: setup.baseAttrs || undefined,
      attrBonus: setup.attrBonus || undefined,
      seed: (($('setup-seed') && $('setup-seed').value.trim()) || ''),
      challenge: (($('setup-challenge') && $('setup-challenge').value) || ''),
      fromSetup: true
    };
    if (!cfg.province) {
      var r = G.randomOrigin();
      cfg.province = r.province; cfg.city = r.city; cfg.county = r.county;
    }
    G.newGame(cfg);
    enterGame();
  }
  function quickStart() {
    var r = G.randomOrigin();
    G.newGame({ gender: Math.random() < 0.5 ? '男' : '女', province: r.province, city: r.city, county: r.county, fromSetup: true, quick: true });
    enterGame();
    G.toast('快速开始：随机人生已开启，自动存档已生效', 'good');
  }
  function enterGame() {
    actionsReturn = null;
    logFilter = 'personal'; logQuery = ''; logOpenYears = {};
    var se = $('log-search'); if (se) se.value = '';
    document.querySelectorAll('[data-logfilter]').forEach(function (x) {
      x.classList.toggle('active', x.getAttribute('data-logfilter') === 'personal');
    });
    $('modal-layer').classList.add('hidden');
    $('boot').classList.add('hidden');
    $('boot').style.display = 'none';
    $('app').classList.remove('hidden');
    $('app').style.display = 'flex';
    renderAll();
    G.toast('人生开始了（每推进一次自动存档）', 'good');
  }

  /* ---------------- 党派体系（青年团 / 入党条件 / 退党转党 / 地区选举 / 政策 / 执政党改选） ---------------- */
  function renderParty() {
    var s = G.state;
    if (!s || !s.partyInfo) return;
    if (G.ensurePartyData) G.ensurePartyData(s);
    var pi = s.partyInfo, pol = s.politics || { powers: {}, cred: {}, approval: {}, history: [], policies: [], elections: [], betrayals: [], coups: 0 };
    var full = G.isPartyMember ? G.isPartyMember(s) : (pi.party !== '群众' && pi.party !== 'youth' && pi.party !== '共青团');
    var youth = G.isYouthMember ? G.isYouthMember(s) : (pi.party === 'youth' || pi.party === '共青团');
    var curP = full ? G.partyByKey(pi.party) : null;
    var curPos = (typeof pi.partyPos === 'number' && pi.partyPos >= 0 && G.PARTY_POSITIONS && G.PARTY_POSITIONS[pi.partyPos]) ? G.PARTY_POSITIONS[pi.partyPos] : null;
    var support = Math.round(G.partySupportOf ? G.partySupportOf(s) : (pi.support || 0));
    var html = '<div class="card"><div class="card-head"><h3>政治面貌</h3><div class="card-tools"><span class="tag gold">' + esc(G.partyNameOf(s)) + '</span>' + (pi.delegate ? '<span class="tag green">' + esc(G.PARTY_DELEGATE_LEVELS[pi.delegateLevel] ? G.PARTY_DELEGATE_LEVELS[pi.delegateLevel].title : '党代会代表') + '</span>' : '') + (full && pol.leaders && pol.leaders[pi.party] === s.name ? '<span class="tag gold">党内领导人</span>' : '') + '</div></div>';
    html += '<div class="kv-grid">' +
      kv('当前身份', esc(G.partyNameOf(s))) +
      kv('入党/入团年份', pi.joinedYear ? pi.joinedYear + ' 年' : '—') +
      (full ? kv('所属党派', esc(curP ? curP.n : '')) : (youth ? kv('青年团组织', esc(pi.youthName || '青年团组织')) : kv('所属党派', '—'))) +
      kv('支部/基层', pi.branch ? esc(pi.branch.name) : '—') +
      kv('支部职务', pi.role ? esc(pi.role) : (full ? '普通党员' : '—')) +
      kv('支部贡献', pi.branchScore || 0) +
      kv('支部活动', (pi.activities || 0) + ' 次') +
      kv('所属党派支持', '<b>' + support + '</b> / 100') +
      kv('党内身份', full ? esc(G.partyPosTitle ? G.partyPosTitle(s) : '普通党员') : '—') +
      kv('现任职务', s.job ? '<b>' + esc(G.jobFullTitle ? G.jobFullTitle(s, s.job) : (s.job.rankName || '')) + '</b>' + (s.job.special === 'civil' ? ' · ' + esc(s.job.rankTitle || '') + ' · ' + esc(G.civilTenureText(s, s.job)) : '') : '—') +
      kv('入党申请进度', pi.application ? esc(G.partyAppStageText ? G.partyAppStageText(s) : '考察中') : (full ? '已转正' : (s.age >= 18 ? '未申请（条件符合即可申请）' : '年满18岁可申请'))) +
      kv('户籍地', esc(G.partyHukou && G.partyHukou(s) ? G.partyHukou(s).path : '—')) +
      kv('工作地（代表选举地）', esc(G.workLocOf && G.workLocOf(s) ? G.workLocOf(s).path : '—')) +
      kv('党代会代表', pi.delegateLevel >= 0 ? esc(G.PARTY_DELEGATE_LEVELS[pi.delegateLevel].title) : '—') +
      kv('政策发布辖区', (function () { var ps = G.policyScopeOf ? G.policyScopeOf(s) : null; return ps ? esc(ps.scope + '（' + ps.title + '）') : '须任主官职务'; })()) +
      '</div>';
    if (full) {
      html += '<div class="meter" style="margin-top:8px"><i style="width:' + U.clamp(support, 0, 100) + '%"></i></div>';
    }
    if (youth) {
      html += '<div class="note" style="margin-top:8px">你目前是青年团组织成员（不是正式党派成员）。年满18岁后只要条件符合即可申请入党：积极分子考察1年→预备党员1年→转正。28岁退团后同样可以申请，申请进度不受退团影响。</div>';
    } else if (full) {
      html += '<div class="note" style="margin-top:8px">所有党派均已开放申请，各党派有各自的学历、能力、品德、声誉条件；转入其他党派必须表达忠心并出卖原党派丑事。初中阶段可加入共青团或各党派青年团组织。公务员系统中，竞选市长直至国家主席等领导职务，仍须获得<b>所属党派支持</b>（市长需 50、副省长 56、省长 62、副国级 68、正国级 75）。</div>';
    } else {
      html += '<div class="note" style="margin-top:8px">你目前是群众。初中阶段可申请加入共青团或各党派青年团组织（共 ' + G.YOUTH_LEAGUES.length + ' 个）；<b>年满18岁后只要条件符合即可申请入党</b>，流程为积极分子考察1年→预备党员1年→转正。' + esc(G.partyApplyStatus ? G.partyApplyStatus(s).text : '') + '</div>';
    }
    var btns = '';
    if (pi.party === '群众' && s.age >= 13 && s.age <= 15 && (s.phase === 'junior' || G.isStudent(s)) && s.flags.youthTriedYear !== s.date.y) {
      btns += '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="join_league">申请青年团组织（' + G.YOUTH_LEAGUES.length + '个可选）</button>';
    }
    if (s.age >= 16 && (!full || (pi.application && pi.application.stage === 'probationary'))) btns += '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="apply_party">' + (pi.application ? '入党申请进度' : '申请入党（18岁后条件符合即可）') + '</button>';
    if (full) {
      if (s.age >= 18 && pi.lastLobbyYear !== s.date.y) btns += '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="party_lobby">争取所属党派支持</button>';
      if (pi.lastActivityYear !== s.date.y) btns += '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="branch_act">参加支部活动</button>';
      if (pi.party === 'ccp' && pi.branch && pi.role !== '党支部书记') btns += '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="branch_election">竞选党支部书记</button>';
      if (s.age >= 18 && s.flags.partySwitchYear !== s.date.y) btns += '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="switch_party">转到其他党派</button>';
    }
    if (pi.party !== '群众' || pi.application) btns += '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="leave_party">' + (pi.application && pi.application.stage === 'activist' ? '撤回入党申请' : youth ? '退出青年团组织' : '退党') + '</button>';
    if (btns) html += '<div class="fin-actions" style="margin-top:10px">' + btns + '</div>';
    html += '</div>';

    if (full && pi.branch) {
      var names = []; for (var i = 0; i < 5; i++) names.push(G.randomName(U.chance(0.5) ? '男' : '女'));
      html += '<div class="card"><div class="card-head"><h3>支部与基层</h3></div><div class="branch-box"><div class="org-dept-head"><span>' + esc(pi.branch.name) + '</span><span class="tag">' + pi.branch.members + ' 名成员</span></div>' +
        '<div class="row-sub">支部负责人：' + esc(pi.role === '党支部书记' && pi.party === 'ccp' ? s.name : (pi.branch.secretary || '—')) + ' · 你的支部贡献 ' + (pi.branchScore || 0) + ' · 参加活动 ' + (pi.activities || 0) + ' 次</div>' +
        '<div class="note" style="margin-top:6px">支部成员：' + esc(names.join('、')) + ' 等</div>' +
        '<div class="note" style="margin-top:4px">参加支部活动可积累支部贡献与所属党派支持度；支持度是竞选党代会代表、中央领导机构成员与公务员高阶领导职务的关键。</div></div></div>';
    }

    /* v22 党内身份与选举 */
    html += '<div class="card"><div class="card-head"><h3>党内身份与选举</h3><div class="card-tools"><span class="tag">' + (full ? esc(G.partyPosTitle ? G.partyPosTitle(s) : '普通党员') : '需先加入党派') + '</span></div></div>';
    if (!full) {
      html += '<div class="note">只有正式党派成员才能参加党内选举。党内身份真实序列：党员→党支部书记→党委委员/常委→党委书记→全国党代会代表→中央候补委员→中央委员→中央政治局委员→常委→中共中央总书记。委员/常委/书记与中央委员随领导职务自动获得，代表按工作地逐级选举。</div>';
    } else {
      html += '<div class="note" style="margin-bottom:8px">党代会代表按<b>工作地</b>逐级选举（县→市→省→全国），主官异地交流任职：你的工作地是 <b>' + esc(G.workLocOf && G.workLocOf(s) ? G.workLocOf(s).path : '—') + '</b>，户籍地 ' + esc(G.partyHukou && G.partyHukou(s) ? G.partyHukou(s).path : '—') + '。党委委员/常委/书记、中央委员随领导职务自动获得；政策发布须任主官职务。</div>';
      html += '<div class="list-rows">';
      G.PARTY_POSITIONS.forEach(function (pos, idx) {
        var isCur = pi.partyPos === idx, done = pi.partyPos > idx;
        html += '<div class="row"' + (isCur ? ' style="border-color:#c9a878;background:#fffdf6"' : '') + '><div class="row-main"><div class="row-title">' +
          (isCur ? '<span class="tag gold">当前</span>' : (done ? '<span class="tag green">已历</span>' : '')) + esc(pos.title) + ' <span class="tag">' + esc(pos.n) + '</span></div>' +
          '<div class="row-sub">' + esc(pos.how || '') + ' · 需支持度≥' + pos.needSupport + ' · 声誉≥' + pos.needRep + ' · 年龄≥' + pos.ageMin + '</div></div>' +
          '<div class="row-right"><span class="tag">' + (pos.electable ? '选举产生' : '随职务获得') + '</span></div></div>';
      });
      html += '</div>';
      var pScope2 = G.policyScopeOf ? G.policyScopeOf(s) : null;
      html += '<div class="note" style="margin-top:8px">当前党内身份：<b>' + esc(G.partyPosTitle ? G.partyPosTitle(s) : '普通党员') + '</b>' + (pi.delegate ? ' · ' + esc(G.PARTY_DELEGATE_LEVELS[pi.delegateLevel].title) + '（可参加政策投票）' : '') + (pScope2 ? ' · 以' + esc(pScope2.title) + '身份可在<b>' + esc(pScope2.scope) + '</b>发布政策' : ' · 政策发布须任主官职务') + '。</div>';
      var chk = G.partyElectionCheck ? G.partyElectionCheck(s) : null;
      if (chk && chk.pos) {
        html += '<div class="note" style="margin-top:6px;color:' + (chk.ok ? '#406b45' : '#b0451c') + '">下一目标：' + esc(chk.pos.title) + ' — ' + (chk.ok ? '条件已满足，可竞选/申请。' : esc((chk.unmet || []).join('；'))) + '</div>';
      } else if (chk && chk.done) {
        html += '<div class="note" style="margin-top:6px;color:#406b45">' + esc(chk.reason) + '</div>';
      }
      var ob = '';
      if (s.age >= 18 && chk && !chk.done && chk.pos && s.flags.partyElectionYear !== s.date.y) ob += '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="party_election">竞选' + esc(chk.pos.n) + '</button>';
      var pScope3 = G.policyScopeOf ? G.policyScopeOf(s) : null;
      if (s.age >= 18 && pScope3 && pol.lastPolicyYear && pol.lastPolicyYear[pi.party] !== s.date.y) ob += '<button class="btn btn-sm btn-primary" data-act="do-action" data-k="party_policy">发布政策（辖区：' + esc(pScope3.scope) + '）</button>';
      if (s.age >= 18 && pi.delegate && pol.lastVoteYear !== s.date.y) ob += '<button class="btn btn-sm btn-ghost" data-act="do-action" data-k="party_vote">参加政策投票</button>';
      if (ob) html += '<div class="fin-actions" style="margin-top:10px">' + ob + '</div>';
      if (pi.regionHistory && pi.regionHistory.length) {
        html += '<div class="hr"></div><div class="section-title">党内身份履历</div><div class="list-rows">';
        pi.regionHistory.slice(-6).reverse().forEach(function (rh) {
          html += '<div class="row"><div class="row-main"><div class="row-title">' + rh.year + ' 年 · ' + esc(rh.title) + '</div><div class="row-sub">' + esc(rh.region) + '</div></div></div>';
        });
        html += '</div>';
      }
      if (pol.betrayals && pol.betrayals.length) {
        html += '<div class="hr"></div><div class="section-title">转党投名状记录</div><div class="list-rows">';
        pol.betrayals.slice(-5).reverse().forEach(function (bb) {
          var fo = G.partyByKey(bb.from), to = G.partyByKey(bb.to);
          html += '<div class="row"><div class="row-main"><div class="row-title">' + bb.year + ' 年 · ' + esc((fo ? fo.short : '') + ' → ' + (to ? to.short : '')) + ' · ' + esc(bb.title) + '</div><div class="row-sub">' + esc(bb.text) + '（旧党公信力 -' + bb.credDrop + '）</div></div></div>';
        });
        html += '</div>';
      }
    }
    html += '</div>';

    /* 执政党与政策 */
    var ruling = G.partyByKey(pol.ruling || 'ccp');
    html += '<div class="card"><div class="card-head"><h3>执政党与国家政治</h3><div class="card-tools"><span class="tag gold">执政党：' + esc(ruling ? ruling.short : '中共') + '</span></div></div>';
    html += '<div class="kv-grid">' +
      kv('当前执政党', esc(ruling ? ruling.n : '—')) +
      kv('民众总体满意度', '<b>' + Math.round(pol.satisfaction || 0) + '</b> / 100') +
      kv('改选门槛', '执政党公信力 &lt; ' + G.POLITICS.credElectionThreshold + ' 或每 ' + G.POLITICS.regularElectionYears + ' 年大选') +
      kv('上次大选', pol.lastElectionYear ? pol.lastElectionYear + ' 年' : '—') +
      '</div>';
    html += '<div class="meter" style="margin-top:8px"><i style="width:' + U.clamp(pol.satisfaction || 0, 0, 100) + '%"></i></div>';
    html += '<div class="note" style="margin-top:8px">各党派每年持续发表政策争取民众支持：好政策提升满意度、民意与公信力；差政策让群众不满，拉低公信力。执政党公信力跌破 ' + G.POLITICS.credElectionThreshold + ' 时，群众将投票重新选择执政党。任主官职务后可发布辖区政策，当选党代会代表后可参加政策投票。</div>';
    if (pol.elections && pol.elections.length) {
      html += '<div class="hr"></div><div class="section-title">执政党选举记录</div><div class="list-rows">';
      pol.elections.slice(-5).reverse().forEach(function (el) {
        var beforeP = G.partyByKey(el.before), afterP = G.partyByKey(el.after);
        var sc = (el.scores || []).map(function (x) { return x.short + ' ' + x.score; }).join(' / ');
        html += '<div class="row"><div class="row-main"><div class="row-title">' + el.year + ' 年 · ' + esc(el.reason) + '</div><div class="row-sub">' + esc((beforeP ? beforeP.short : '') + ' → ' + (afterP ? afterP.short : '')) + ' · ' + esc(sc) + '</div></div></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    /* 公信力 / 民意 / 势力看板 */
    html += '<div class="card"><div class="card-head"><h3>党派公信力 · 民意 · 势力看板</h3><div class="card-tools"><span class="tag">夺权/博弈 ' + (pol.coups || 0) + ' 次</span></div></div>';
    var sorted = G.PARTIES.slice().sort(function (a, b) { return (pol.cred[b.k] || 0) - (pol.cred[a.k] || 0); });
    html += '<div class="party-bar">' + sorted.map(function (p) {
      var v = Math.max(0, pol.powers[p.k] || 0);
      return '<i style="width:' + U.clamp(v, 0, 100) + '%;background:' + p.color + '" title="' + esc(p.short) + '"></i>';
    }).join('') + '</div>';
    sorted.forEach(function (p) {
      var cred = Math.round(pol.cred[p.k] != null ? pol.cred[p.k] : (p.cred || 60));
      var app = Math.round(pol.approval[p.k] != null ? pol.approval[p.k] : 4);
      var pw = Math.round(pol.powers[p.k] != null ? pol.powers[p.k] : p.power);
      html += '<div class="pol-row">' +
        '<div class="pol-name"><span class="party-dot" style="display:inline-block;background:' + p.color + '"></span> ' + esc(p.n) +
        (pi.party === p.k ? ' <span class="tag green">你的党派</span>' : '') + (pol.ruling === p.k ? ' <span class="tag gold">执政党</span>' : '') + '</div>' +
        '<div class="pol-stats"><span>公信力 <b>' + cred + '</b></span><span>民意 <b>' + app + '%</b></span><span>势力 <b>' + pw + '%</b></span></div>' +
        '<div class="pol-meters"><div class="meter"><i style="width:' + U.clamp(cred, 0, 100) + '%;background:' + p.color + '"></i></div></div>' +
        '</div>';
    });
    html += '<div class="note" style="margin-top:8px">公信力反映群众对党派信誉的评价，民意反映支持率，势力反映组织与议会影响力。公信力跌破 ' + G.POLITICS.credElectionThreshold + ' 将触发提前改选。</div>';
    if (pol.history && pol.history.length) {
      html += '<div class="hr"></div><div class="section-title">党派动态</div><div class="list-rows">';
      pol.history.slice(-10).reverse().forEach(function (hh) {
        var pp = G.partyByKey(hh.party);
        html += '<div class="row"><div class="row-main"><div class="row-title">' + hh.year + ' 年 · ' + esc(pp ? pp.short : '') + (hh.text && hh.text.indexOf('夺权') >= 0 ? '攻势' : '动态') + '</div><div class="row-sub">' + esc(hh.text) + '</div></div></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    /* 最新政策动态 */
    html += '<div class="card"><div class="card-head"><h3>最新政策动态</h3><div class="card-tools"><span class="tag">各党派持续发布政策</span></div></div>';
    var policies = pol.policies || [];
    if (policies.length) {
      html += '<div class="list-rows">';
      policies.slice(-12).reverse().forEach(function (rec) {
        var pp = G.partyByKey(rec.party);
        var qtag = rec.bad ? '<span class="tag pink">群众不满</span>' : rec.good ? '<span class="tag green">广受好评</span>' : '<span class="tag">反响一般</span>';
        html += '<div class="row"><div class="row-main"><div class="row-title">' + rec.year + ' 年 · ' + esc(pp ? pp.short : '') + ' · 「' + esc(rec.title) + '」 ' + qtag + '</div>' +
          '<div class="row-sub">覆盖：' + esc(rec.region || '全国') + ' · 质量 ' + rec.quality + ' 分' + (rec.byPlayer ? ' · <b>你亲自发布</b>' : '') + ' · ' +
          (rec.good ? '群众好评，公信力/民意上升' : (rec.bad ? '群众不满，公信力/民意下降' : '社会反响平淡')) + '</div></div>' +
          '<div class="row-right"><span class="tag">' + esc(rec.area || '') + '</span></div></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="note">还没有政策记录。年满18岁后，各党派每年都会发布政策；你任主官职务（党委书记/行政首长）后可亲自在辖区发布政策。</div>';
    }
    html += '</div>';

    $('party-body').innerHTML = html;
  }

  /* ---------------- 主渲染（分块容错） ---------------- */
  function renderAll() {
    if (!G.state) return;
    var errs = [];
    var steps = [
      ['顶栏', renderTop], ['人生', renderLife], ['学业', renderEdu],
      ['事业', renderWork], ['财务', renderFinance], ['家庭', renderFamily], ['党派', renderParty], ['档案', renderProfile],
      ['属性', renderAttrs], ['目标', renderGoals], ['弹窗', renderModal]
    ];
    steps.forEach(function (p) {
      try { p[1](); } catch (e) { errs.push(p[0] + '：' + (e && e.message ? e.message : e)); }
    });
    var fatal = document.getElementById('fatal');
    if (errs.length) {
      if (fatal) {
        fatal.textContent = '渲染出错 → ' + errs.join(' ｜ ');
        fatal.style.display = 'block';
      }
      if (window.console && console.error) console.error('[浮生百年] 渲染错误', errs);
    } else {
      var hero = document.getElementById('life-hero');
      if (fatal && hero && !hero.innerHTML) {
        fatal.textContent = '内容未渲染出来，请按 Ctrl+Shift+R 强制刷新页面';
        fatal.style.display = 'block';
      }
    }
    /* v21：子流程结束（pending 清空）后回到主动行动弹窗原分类，刷新数量与可用项；
       子流程进行中（pending 仍在，含多步选择/考试后接信息弹窗）不打断；
       死亡/终局不回，手动关闭时 actionsReturn 已清除。 */
    if (actionsReturn && G.state) {
      if (G.state.dead) actionsReturn = null;
      else if (!G.state.pending) {
        var backCat = actionsReturn.cat;
        actionsReturn = null;
        openActions(backCat, { refresh: true });
      }
    }
  }
  G.render = renderAll;

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    document.addEventListener('click', function (ev) {
      var el = ev.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      var s = G.state;

      if (act === 'adv') {
        if (!s || s.dead) return;
        G.advance(el.getAttribute('data-k'));
        renderAll();
        return;
      }
      if (act === 'adv-event') {
        if (!s || s.dead || s.pending) return;
        var r = G.advanceToEvent(24);
        renderAll();
        if (r.stopped === 'limit') G.toast('已推进 ' + r.months + ' 个月，暂时没有重要事件');
        else if (r.stopped === 'event') G.toast('推进了 ' + r.months + ' 个月，遇到重要事件');
        return;
      }
      if (act === 'log-year') {
        var y = el.getAttribute('data-y');
        var cur = logOpenYears[y];
        if (cur == null) {
          /* 默认只有最近一年展开，点它即收起，点其他年即展开 */
          var firstYear = s && s.log.length ? String(s.log[0].y) : '';
          cur = (y === firstYear);
        }
        logOpenYears[y] = !cur;
        if (s) renderLogs();
        return;
      }
      if (act === 'pick') {
        G.resolvePending(parseInt(el.getAttribute('data-i'), 10));
        renderAll();
        return;
      }
      if (act === 'cancel-choice') {
        if (G.cancelPending) G.cancelPending();
        renderAll();
        return;
      }
      if (act === 'ans') {
        var qi = parseInt(el.getAttribute('data-q'), 10);
        var oi = parseInt(el.getAttribute('data-o'), 10);
        if (quizState) quizState.answers[qi] = oi;
        var sameQOptions = $('modal-layer').querySelectorAll('.quiz-opt[data-q="' + qi + '"]');
        sameQOptions.forEach(function (b) {
          b.classList.toggle('sel', parseInt(b.getAttribute('data-o'), 10) === oi);
        });
        return;
      }
      if (act === 'submit-quiz') {
        if (!quizState) return;
        if (quizState.answers.some(function (a) { return a === null; })) {
          G.toast('还有题目没有作答', 'bad');
          return;
        }
        var res = G.resolvePending(quizState.answers);
        quizState = null;
        renderAll();
        if (res) {
          G.toast(res.ok ? '通过（' + res.right + '/' + res.total + '）' : '未通过（' + res.right + '/' + res.total + '）', res.ok ? 'good' : 'bad');
        }
        return;
      }
      if (act === 'daily-pick') {
        G.resolvePending(parseInt(el.getAttribute('data-i'), 10));
        renderAll();
        return;
      }
      if (act === 'daily-skip') {
        G.resolvePending(-1);
        renderAll();
        return;
      }
      if (act === 'close-info') {
        G.resolvePending(null);
        renderAll();
        return;
      }
      if (act === 'death-inherit') {
        var ns = G.openInheritChoice(s);
        if (ns) { renderAll(); G.toast('你继承了 ' + ns.name + ' 的人生，家族进入第 ' + ns.generation + ' 代', 'good'); }
        else if (s && s.pending) renderAll();
        return;
      }
      if (act === 'death-end') {
        G.clearSave();
        G.state = null;
        $('modal-layer').classList.add('hidden');
        $('app').classList.add('hidden');
        $('app').style.display = 'none';
        $('boot').classList.remove('hidden');
        $('boot').style.display = 'flex';
        return;
      }
      if (act === 'open-actions') { actionsReturn = null; openActions(); return; }
      if (act === 'ai-event') { if (G.aiEvent) G.aiEvent(); return; }
      if (act === 'action-cat') { openActions(el.getAttribute('data-k')); return; }
      if (act === 'close-sheet') {
        actionsReturn = null;
        if (s) s.pending = null;
        $('modal-layer').classList.add('hidden');
        return;
      }
      if (act === 'do-action') {
        var k = el.getAttribute('data-k');
        var arg = el.getAttribute('data-arg');
        /* v21：全部主动行动分类统一：从行动弹窗点选时，点完即完成的动作
           不自动关闭弹窗，留在当前分类刷新后可继续选下一项；打开考试/
           选择/相亲/招聘等子流程的动作照常跳转，子流程结束（完成或取消）
           后由 renderAll 回到行动弹窗原分类。其他页面（党派/事业等）的
           同名按钮保持原行为，不弹行动弹窗。 */
        var fromActions = el.getAttribute('data-from') === 'actions';
        var fromCat = el.getAttribute('data-cat');
        actionsReturn = null;
        if (s) s.pending = null;
        if (!fromActions) $('modal-layer').classList.add('hidden');
        var toastCount = 0, origToast = G.toast;
        var logHead = s && s.log ? s.log[0] : null;
        if (fromActions && origToast) {
          G.toast = function (msg, type) { toastCount++; return origToast(msg, type); };
        }
        try { G.doAction(k, arg); }
        finally { if (fromActions && origToast) G.toast = origToast; }
        if (fromActions && s && s.pending && !s.dead) actionsReturn = { cat: fromCat };
        renderAll();
        if (fromActions && s && !s.pending && !s.dead) {
          openActions(fromCat, { refresh: true });
          /* 动作本身没弹 toast 时补一条结果反馈（优先最新纪事） */
          if (!toastCount && G.toast) {
            var newLog = s.log && s.log[0] && s.log[0] !== logHead ? s.log[0].text : '';
            G.toast(newLog ? (newLog.length > 60 ? newLog.slice(0, 60) + '…' : newLog)
              : '可继续选择下一项', 'good');
          }
        }
        return;
      }
      if (act === 'rename') {
        var n = prompt('请输入新的姓名', s.name);
        if (n && n.trim()) {
          s.name = n.trim();
          s.given = s.name.slice(s.surname.length) || s.name;
          renderAll();
        }
        return;
      }
      /* setup */
      if (act === 'set-gender') {
        setup.gender = el.getAttribute('data-k');
        el.parentNode.querySelectorAll('[data-act="set-gender"]').forEach(function (b) { b.classList.remove('active'); });
        el.classList.add('active');
        return;
      }
      if (act === 'set-cls') {
        setup.clsKey = el.getAttribute('data-k');
        el.parentNode.querySelectorAll('[data-act="set-cls"]').forEach(function (b) { b.style.borderColor = ''; });
        el.style.borderColor = '#c9a878';
        return;
      }
      if (act === 'set-struct') {
        setup.structKey = el.getAttribute('data-k');
        el.parentNode.querySelectorAll('[data-act="set-struct"]').forEach(function (b) { b.style.borderColor = ''; });
        el.style.borderColor = '#c9a878';
        return;
      }
      if (act === 'rand-place') {
        var r = G.randomOrigin();
        $('sel-prov').value = r.province;
        fillCities();
        $('sel-city').value = r.city;
        fillCounties();
        $('sel-county').value = r.county;
        return;
      }
      if (act === 'rand-name') {
        $('setup-name').value = G.randomName(setup.gender);
        updateSetupAvatar();
        return;
      }
      /* 相亲市场 */
      if (act === 'market-meet') { G.marketMeet(parseInt(el.getAttribute('data-i'), 10)); renderAll(); return; }
      if (act === 'market-propose') { G.marketPropose(parseInt(el.getAttribute('data-i'), 10)); renderAll(); return; }
      if (act === 'market-refresh') { G.marketRefresh(); renderAll(); return; }
      if (act === 'market-close') { G.marketClose(); renderAll(); return; }
      /* 公司招聘 */
      if (act === 'recruit-view') { G.bizRecruitView(parseInt(el.getAttribute('data-i'), 10)); renderAll(); return; }
      if (act === 'recruit-hire') { G.bizRecruitHire(parseInt(el.getAttribute('data-i'), 10)); renderAll(); return; }
      if (act === 'recruit-auto') { G.bizAutoRecruit(); renderAll(); return; }
      if (act === 'recruit-refresh') { G.bizRecruitRefresh(); renderAll(); return; }
      if (act === 'recruit-close') { if (s) s.pending = null; renderAll(); return; }
      if (act === 'biz-fire') { G.bizFire(el.getAttribute('data-id')); renderAll(); return; }
      /* 财务操作 */
      if (act === 'fin') {
        if (!s || s.dead) return;
        var fk = el.getAttribute('data-k');
        var fa = el.getAttribute('data-arg') || '';
        if (fk === 'loan') {
          var parts = fa.split(':');
          G.takeLoan(parts[0], +parts[1], +parts[2]);
        } else if (fk === 'repay') {
          G.repayLoan(fa);
        } else if (fk === 'stock-buy') {
          var pb = fa.split(':');
          if (pb[0] === 'all') { G.STOCKS.forEach(function (st) { G.fin.buyStock(s, st.code, +pb[1]); }); G.toast('已各买入 1 手（现金不足的会自动跳过）'); }
          else G.buyStock(pb[0], +pb[1]);
        } else if (fk === 'stock-sell') {
          var ps = fa.split(':');
          if (ps[0] === 'all') { Object.keys(s.finance.stocks).forEach(function (cd) { G.fin.sellStock(s, cd, +ps[1]); }); G.toast('已各卖出 1 手（持仓不足的会自动跳过）'); }
          else G.sellStock(ps[0], +ps[1]);
        } else if (fk === 'house-buy') {
          var ph = fa.split(':');
          G.buyHouse(+ph[0], ph[1]);
        } else if (fk === 'house-sell') {
          G.sellHouse(parseInt(fa, 10));
        } else if (fk === 'house-rent') {
          G.toggleRent(parseInt(fa, 10));
        } else if (fk === 'car-buy') {
          var pc = fa.split(':');
          G.buyCar(pc[0], pc[1]);
        } else if (fk === 'car-sell') {
          G.sellCar(parseInt(fa, 10));
        } else if (fk === 'consume') {
          G.consume(fa);
        }
        renderAll();
        return;
      }
      if (act === 'attr-plus' || act === 'attr-minus') {
        if (!setup || !setup.attrBonus) return;
        var ak = el.getAttribute('data-k');
        if (act === 'attr-plus') {
          if (attrUsed() < 30) setup.attrBonus[ak] = (setup.attrBonus[ak] || 0) + 1;
        } else {
          setup.attrBonus[ak] = Math.max(0, (setup.attrBonus[ak] || 0) - 1);
        }
        renderSetupAttrs();
        return;
      }
      if (act === 'start-game') { startGame(); return; }
      if (act === 'quick-start') { quickStart(); return; }
      if (act === 'cancel-setup') {
        $('modal-layer').classList.add('hidden');
        $('boot').classList.remove('hidden');
        $('boot').style.display = 'flex';
        return;
      }
    });

    $('tabs').addEventListener('click', function (ev) {
      var b = ev.target.closest('.tab');
      if (!b) return;
      tab = b.getAttribute('data-tab');
      document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t === b); });
      document.querySelectorAll('.panel').forEach(function (p) {
        p.classList.toggle('hidden', p.getAttribute('data-panel') !== tab);
      });
    });

    document.querySelectorAll('[data-logfilter]').forEach(function (b) {
      b.addEventListener('click', function () {
        logFilter = b.getAttribute('data-logfilter');
        document.querySelectorAll('[data-logfilter]').forEach(function (x) { x.classList.toggle('active', x === b); });
        if (G.state) renderLogs();
      });
    });

    var searchEl = $('log-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        logQuery = searchEl.value || '';
        if (G.state) renderLogs();
      });
    }

    /* 首页按钮：用 pointerdown+click 双保险并防重复触发，
       修复第一次点击没反应的问题（原先 boot 层未隐藏 display，遮罩拦截） */
    var bootBusy = false;
    function bootNew() {
      if (bootBusy) return;
      bootBusy = true;
      setTimeout(function () { bootBusy = false; }, 600);
      $('boot').classList.add('hidden');
      $('boot').style.display = 'none';
      openSetup();
    }
    $('btn-boot-new').addEventListener('click', bootNew);
    $('btn-boot-continue').addEventListener('click', function () {
      if (G.load()) {
        $('boot').classList.add('hidden');
        $('boot').style.display = 'none';
        $('app').classList.remove('hidden');
        $('app').style.display = 'flex';
        tab = 'life';
        renderAll();
        G.toast('已读取存档', 'good');
      } else {
        G.toast('没有找到存档', 'bad');
      }
    });
    $('btn-save').addEventListener('click', function () { G.save(); });
    $('btn-load').addEventListener('click', function () {
      if (G.load()) { renderAll(); G.toast('已读取存档', 'good'); }
      else G.toast('没有找到存档', 'bad');
    });
    $('btn-restart').addEventListener('click', function () {
      if (!confirm('重新开始会丢失当前进度，确定吗？')) return;
      G.clearSave();
      G.state = null;
      $('app').classList.add('hidden');
      $('app').style.display = 'none';
      $('boot').classList.remove('hidden');
      $('boot').style.display = 'flex';
    });
  }

  var U = G.util;

  UI.init = function () {
    bind();
    if (G.hasSave()) {
      $('btn-boot-continue').style.display = '';
    } else {
      $('btn-boot-continue').style.display = 'none';
    }
  };
})();
