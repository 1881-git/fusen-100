/* ==========================================================
   v6 扩展层：单位专属事件 / 弹窗减负 / 军旅代价 / 挑战模式 /
   种子分享 / 子女成年线 / 家族树 / 关系网 NPC / 分享卡导出 /
   成就入口 / 时代浪潮 / 证书专精 / 上市提示 / 学历长尾
   以钩子方式挂在引擎之上，不改考试难度。
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});
  var U = G.util;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function log(s, tag, text, major) { if (G.log) G.log(s, tag, text, major); }

  /* ---------------- v6 状态 ---------------- */
  function ensureV6(s) {
    if (!s) return null;
    if (!s.v6 || typeof s.v6 !== 'object') s.v6 = {};
    var v = s.v6;
    var defs = {
      seed: '', challenge: '', lastYear: s.date ? s.date.y : 0, queue: [], npcs: [], npcSeq: 1,
      eraSeen: {}, unitEvents: 0, govLogs: 0, popups: 0, autoPopups: 0, autoRoutine: true,
      milSepYears: 0, milInjuries: 0, milFamilyJoined: false, challengeDone: false,
      npcHelpYear: 0, npcMaintainYear: 0, deathDone: false, certDividend: 0, lastPendingTitle: ''
    };
    for (var k in defs) if (typeof v[k] === 'undefined') v[k] = defs[k];
    if (!Array.isArray(v.queue)) v.queue = [];
    if (!Array.isArray(v.npcs)) v.npcs = [];
    if (!v.eraSeen || typeof v.eraSeen !== 'object') v.eraSeen = {};
    return v;
  }
  G.ensureV6 = ensureV6;

  /* ---------------- 种子分享 ---------------- */
  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    str = String(str || 'FUSHENG');
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  G.seedHash = hashSeed;
  G.normalizeSeed = function (code) {
    return String(code || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 24);
  };
  G.genSeedCode = function () {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = 'FS-';
    for (var i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  };
  var seeded = false;
  var rngA = 1;
  G.setSeededRandom = function (code, stateA) {
    rngA = (typeof stateA === 'number' && isFinite(stateA)) ? (stateA | 0) : (hashSeed(G.normalizeSeed(code)) || 1);
    Math.random = function () {
      rngA |= 0; rngA = rngA + 0x6D2B79F5 | 0;
      var t = Math.imul(rngA ^ rngA >>> 15, 1 | rngA);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    seeded = true;
    return code;
  };
  G.isSeeded = function () { return seeded; };
  /* 存档时同步随机流状态;读档时恢复,同种子+同操作尽量复现 */
  G._syncRngState = function (s) {
    if (seeded && s) { var v = ensureV6(s); v.rngState = rngA; }
  };
  G._restoreRngState = function (s) {
    var v = s && s.v6;
    if (v && v.seed && typeof v.rngState === 'number') G.setSeededRandom(v.seed, v.rngState);
  };

  /* ---------------- 挑战模式 ---------------- */
  var CHALLENGES = [
    { id: '', n: '自由人生', d: '不设目标，随心而活', goal: '' },
    { id: 'baishou', n: '白手起家', d: '贫困家庭开局，净资产达到 600 万', goal: '净资产 ≥ 600万',
      setup: { clsKey: 'poor' },
      progress: function (s) { return '净资产峰值 ¥' + U.money(G.ensureV4(s).peakNetWorth) + ' / 600万'; },
      test: function (s) { return G.ensureV4(s).peakNetWorth >= 6000000; } },
    { id: 'xianxiang', n: '县乡逆袭', d: '打工家庭开局，从县乡公务员做到县处级正职以上', goal: '县乡入职并晋升县处级正职以上',
      setup: { clsKey: 'worker' },
      progress: function (s) { return s.job && s.job.special === 'civil' ? '现职 ' + s.job.rankName : '尚未进入公务员体系'; },
      test: function (s) {
        return !!s.v6.civilFromCounty && (((s.job && s.job.special === 'civil' && (s.job.posI || 0) >= 3)) ||
          (s.retireJob && /厅长|副市长|市长|部长|省长/.test(s.retireJob.rankName || '')));
      } },
    { id: 'jinhun', n: '金婚人生', d: '与同一位配偶走过 50 年婚姻', goal: '婚姻满 50 年',
      progress: function (s) { return '最长婚姻 ' + Math.max(G.marriageYears(s), G.ensureV4(s).maxMarriageYears) + ' / 50 年'; },
      test: function (s) { return Math.max(G.marriageYears(s), G.ensureV4(s).maxMarriageYears) >= 50; } },
    { id: 'baisui', n: '百岁老人', d: '活到 100 岁', goal: '享年 ≥ 100 岁',
      progress: function (s) { return '当前 ' + s.age + ' / 100 岁'; },
      test: function (s) { return s.age >= 100; } },
    { id: 'qinglian', n: '清廉一生', d: '公务员退休且廉政风险低于 20、从未受纪检处分', goal: '公务员退休 · 风险<20 · 零处分',
      progress: function (s) { return '廉政风险 ' + Math.round(s.st.corr) + ' · 纪检处分 ' + (G.ensureV4(s).discipline || 0) + ' 次'; },
      test: function (s) {
        return !!(s.flags.retired && s.retireJob && s.retireJob.cat === 'gov' && s.st.corr < 20 && !(G.ensureV4(s).discipline > 0));
      } },
    { id: 'junlv', n: '军旅荣光', d: '服役满 12 年且最高军衔达到中校', goal: '服役 ≥12 年 · 中校以上',
      progress: function (s) { var v = G.ensureV4(s); return '服役 ' + (v.milYears || 0) + ' 年 · 最高 ' + (v.milHighest || '—'); },
      test: function (s) {
        var v = G.ensureV4(s);
        return (v.milYears || 0) >= 12 && /中校|上校|大校|少将|中将|上将/.test(v.milHighest || '');
      } },
    { id: 'shangshi', n: '上市敲钟', d: '创办的公司成功上市', goal: '公司 IPO 上市',
      progress: function (s) { return s.biz ? (s.biz.listed ? '已上市' : '年营收 ¥' + U.money(s.biz.rev * 12) + ' / 600万') : '尚未创业'; },
      test: function (s) { return !!(s.biz && s.biz.listed) || (s.honors || []).some(function (h) { return /上市/.test(h.name); }); } },
    { id: 'pingfan', n: '平凡幸福', d: '不靠大富大贵：幸福≥80 且人生评分≥70', goal: '幸福 ≥80 · 评分 ≥70',
      progress: function (s) { var sc = G.lifeScore(s); return '幸福 ' + sc.happiness + ' · 评分 ' + sc.score; },
      test: function (s) { var sc = G.lifeScore(s); return sc.happiness >= 80 && sc.score >= 70; } }
  ];
  G.CHALLENGES = CHALLENGES;
  G.challengeOf = function (id) {
    return CHALLENGES.filter(function (c) { return c.id === id; })[0] || CHALLENGES[0];
  };
  var CH_KEY = 'fusheng100_challenges_v1';
  G.loadChallenges = function () {
    try {
      var v = JSON.parse(localStorage.getItem(CH_KEY) || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; /* v13 类型校验 */
    } catch (e) { return {}; }
  };
  function saveChallenges(map) {
    try { localStorage.setItem(CH_KEY, JSON.stringify(map)); } catch (e) { }
  }
  G.challengeProgress = function (s) {
    s = s || G.state;
    if (!s) return null;
    var v = ensureV6(s);
    var c = G.challengeOf(v.challenge);
    if (!c.id) return null;
    var done = false;
    try { done = !!c.test(s); } catch (e) { done = false; }
    return { id: c.id, n: c.n, goal: c.goal, progress: c.progress ? c.progress(s) : '', done: done || v.challengeDone };
  };
  function checkChallenge(s) {
    var v = ensureV6(s);
    if (!v.challenge || v.challengeDone) return false;
    var c = G.challengeOf(v.challenge);
    var ok = false;
    try { ok = !!c.test(s); } catch (e) { ok = false; }
    if (!ok) return false;
    v.challengeDone = true;
    var stored = G.loadChallenges();
    if (!stored[c.id]) {
      stored[c.id] = { year: s.date.y, age: s.age, name: s.name, seed: v.seed || '' };
      saveChallenges(stored);
    }
    s.honors.push({ name: '挑战完成：' + c.n, year: s.date.y, age: s.age });
    log(s, 'event', '【挑战完成】「' + c.n + '」——' + c.goal + '，目标达成！已记录进挑战图鉴。', true);
    if (G.toast) G.toast('挑战完成：' + c.n, 'good');
    return true;
  }
  G.checkChallenge = checkChallenge;

  /* ---------------- 弹窗队列（数据化，可存档） ---------------- */
  function queueChoice(s, item) {
    var v = ensureV6(s);
    if (v.queue.length >= 3) return false;
    v.queue.push(item);
    return true;
  }
  G.queueChoice = queueChoice;
  function applyAct(s, act, opt) {
    if (!act) return;
    var v = ensureV6(s);
    if (act === 'mil_home') {
      if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel + 9, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 8, 0, 100);
    } else if (act === 'mil_stay') {
      s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
      if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel - 4, 0, 100);
    } else if (act === 'mil_family_visit') {
      if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel + 6, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 5, 0, 100);
    } else if (act === 'kid_urge') {
      var c1 = (s.children || [])[opt && opt.kidIdx || 0];
      if (c1) { c1.bond = U.clamp(c1.bond - 6, 0, 100); if (c1.adult) c1.adult.marryBoost = true; }
    } else if (act === 'kid_support_biz') {
      var c2 = (s.children || [])[opt && opt.kidIdx || 0];
      if (c2) {
        /* 每位子女资助间隔24个月,收入增幅递减,不能连点刷子女月入 */
        var mk2 = s.date.y * 12 + s.date.m;
        if (typeof c2.lastSupportMonth === 'number' && mk2 - c2.lastSupportMonth < 24) {
          if (G.toast) G.toast(c2.name + '上次资助刚过去不久，事业需要时间消化（还需 ' + (24 - (mk2 - c2.lastSupportMonth)) + ' 个月）。', 'bad');
          return false;
        }
        c2.lastSupportMonth = mk2;
        c2.supportCount = (c2.supportCount || 0) + 1;
        var incMul = [1.3, 1.15, 1.05][c2.supportCount - 1] || 1;
        var scoreGain = [10, 6, 3][c2.supportCount - 1] || 0;
        c2.bond = U.clamp(c2.bond + (c2.supportCount <= 2 ? 8 : 4), 0, 100);
        if (c2.adult) { c2.adult.score = U.clamp((c2.adult.score || 50) + scoreGain, 0, 100); c2.adult.income = Math.round((c2.adult.income || 6000) * incMul); }
      }
    } else if (act === 'kid_free') {
      var c3 = (s.children || [])[opt && opt.kidIdx || 0];
      if (c3) c3.bond = U.clamp(c3.bond + 10, 0, 100);
    } else if (act === 'era_invest') {
      if (U.chance(0.55)) {
        var gain = U.int(60000, 260000);
        s.st.money += gain;
        log(s, 'event', '你抓住时代风口提前布局，获得了约 ' + U.money(gain) + ' 元的回报。', true);
      } else {
        s.st.money -= 30000;
        log(s, 'event', '这次布局没踩准节奏，亏了约 3 万元，就当交学费了。');
      }
    } else if (act === 'kpi_excellent') {
      s.st.rep = U.clamp(s.st.rep + 4, -50, 100);
      s.st.stress = U.clamp(s.st.stress + 8, 0, 100);
      v.kpiBonus = (v.kpiBonus || 0) + 1;
    } else if (act === 'kpi_steady') {
      s.st.rep = U.clamp(s.st.rep + 1, -50, 100);
      s.st.stress = U.clamp(s.st.stress - 3, 0, 100);
    } else if (act === 'kpi_lieflat') {
      s.st.rep = U.clamp(s.st.rep - 3, -50, 100);
      s.st.stress = U.clamp(s.st.stress - 10, 0, 100);
      s.st.hp = U.clamp(s.st.hp + 2, 0, 100);
    }
  }
  function presentQueue(s) {
    var v = ensureV6(s);
    if (!s || s.dead || s.pending || !v.queue.length) return false;
    var item = v.queue.shift();
    v.popups++;
    s.pending = {
      kind: 'choice', eyebrow: item.eyebrow || '抉 择', title: item.title, desc: item.desc || '',
      logTag: item.logTag || 'event',
      options: item.options,
      onPick: function (i, opt) {
        if (opt && opt.cost) {
          if (s.st.money < opt.cost) {
            /* 现金不足:付费效果不生效(不白嫖),只记日志说明改走免费方案 */
            if (G.toast) G.toast('现金不足，付费方案未执行，已按免费方案处理。', 'bad');
            log(s, item.logTag || 'event', '因现金不足，你未能执行「' + opt.t + '」，只能作罢。');
            return;
          }
          /* 资助类先查冷却再扣款,冷却中不扣钱 */
          if (opt.act === 'kid_support_biz') {
            var kc = (s.children || [])[opt.kidIdx || 0];
            var mk3 = s.date.y * 12 + s.date.m;
            if (kc && typeof kc.lastSupportMonth === 'number' && mk3 - kc.lastSupportMonth < 24) {
              if (G.toast) G.toast(kc.name + '上次资助刚过去不久，还需 ' + (24 - (mk3 - kc.lastSupportMonth)) + ' 个月。', 'bad');
              return;
            }
          }
          s.st.money -= opt.cost;
        }
        applyAct(s, opt && opt.act, opt);
        if (item.afterLog) log(s, item.logTag || 'event', item.afterLog);
      }
    };
    return true;
  }

  /* ---------------- C2 弹窗减负：日常小事自动结算+汇总 ---------------- */
  var ROUTINE_TITLES = ['老友聚会', '社区活动', '子女回家', '体检报告', '旅游邀约'];
  var ROUTINE_CIVIL = ['年度考核谈话', '借调机会', '群众来访', '今年的工作姿态']; /* v10 公务员重复抉择自动结算 */
  function isRoutinePending(p) {
    if (!p || p.kind !== 'choice') return false;
    if (p.eyebrow === '退 休 生 活') return true; /* v10 退休日常全自动汇总 */
    if (p.eyebrow === '子 女 大 事' && /兴趣启蒙|青春期的冲突|家长会|升学|叛逆/.test(p.title)) return true;
    if ((p.eyebrow || '').indexOf('单 位 工 作') === 0 && ROUTINE_CIVIL.indexOf(p.title) >= 0) return true;
    if (p.eyebrow === '年 度 考 核') return true;
    if (p.eyebrow === '军 旅 · 两 地 分 居') return true; /* v10 探亲安排自动汇总 */
    return false;
  }
  function autoSettleRoutine(s) {
    var v = ensureV6(s);
    var guard = 0;
    while (s.pending && v.autoRoutine && isRoutinePending(s.pending) && guard++ < 6) {
      var p = s.pending;
      var best = 0, bestScore = -1e9;
      (p.options || []).forEach(function (o, i) {
        var sc = 0;
        if (o.fx) sc += (o.fx.hp || 0) * 2 - (o.fx.stress || 0) + (o.fx.rep || 0) * 2 + (o.fx.money || 0) / 5000;
        if (o.bond) sc += o.bond;
        if (o.cost) sc -= o.cost / 8000;
        if (sc > bestScore) { bestScore = sc; best = i; }
      });
      var title = p.title;
      v.autoPopups++;
      origResolve(best);
      log(s, 'event', '【日常汇总】' + title + '已按你的习惯自动安排，无需逐项操心。（可在档案页关闭自动结算）');
    }
  }

  /* ---------------- A7 单位专属事件池 ---------------- */
  function unitType(s) {
    var org = (s.job && (s.job.org || s.job.company)) || '';
    if (/法院|检察/.test(org)) return 'court';
    if (/税务/.test(org)) return 'tax';
    if (/教育/.test(org)) return 'edu';
    if (/公安|司法|应急|交通/.test(org)) return 'police';
    if (/乡镇|街道/.test(org)) return 'town';
    if (/财政/.test(org)) return 'finance';
    if (/卫生|健康|医保/.test(org)) return 'health';
    if (/部$|国务院|全国/.test(org)) return 'ministry';
    return 'general';
  }
  G.unitType = unitType;
  var UNIT_CN = { court: '司法机关', tax: '税务系统', edu: '教育系统', police: '政法/执法系统', town: '乡镇基层', finance: '财政系统', health: '卫健系统', ministry: '中央部委', general: '机关单位' };
  var UNIT_LOGS = {
    court: ['你参与了庭审记录与案卷整理，程序意识又强了一分。', '院里组织案例研讨，你的发言得到了审判长的肯定。', '你跟着法官下乡巡回审判，在田间地头化解了一起纠纷。', '结案率考核中，你负责的案件全部在审限内办结。'],
    tax: ['金税系统升级，你加班完成了辖区企业的申报辅导。', '你参与了重点税源企业的走访调研，摸清了行业底数。', '办税大厅迎来申报高峰，你顶班导税，纳税人评价不错。', '你发现一处申报口径问题，及时提醒企业更正，避免了风险。'],
    edu: ['你去辖区学校督导检查，课间操和食堂都看了个遍。', '教师招聘面试，你担任考官，一坐就是一整天。', '你推动了一项课后服务试点，家长反馈良好。', '开学季校车安全检查，你带队逐校排查隐患。'],
    police: ['你参加了夜间治安巡逻，辖区这一年发案率明显下降。', '你参与处置一起突发事件，现场处置果断，受到通报表扬。', '反诈宣传进社区，你讲的案例让大爷大妈直点头。', '你牵头梳理了辖区矛盾纠纷清单，化解了多起积案。'],
    town: ['防汛值班，你在镇里连守了三个通宵。', '你走遍了辖区所有村子，民情日记记了厚厚一本。', '人居环境整治，你带头拆违清障，村容村貌焕然一新。', '你帮村里引进了一个合作社项目，村民收入有了着落。'],
    finance: ['预算编制季，你连着加班两周，报表分毫不差。', '你参与了财政资金绩效评价，砍掉了低效项目。', '你去基层调研转移支付使用情况，写了长长的报告。', '国库集中支付改革，你负责的模块顺利上线。'],
    health: ['你带队检查医疗机构，院感防控逐项过筛。', '基层医疗能力提升项目，你跑遍了辖区乡镇卫生院。', '你参与了医保基金监管专项行动，追回违规基金。', '突发公共卫生事件演练，你担任联络员，调度有序。'],
    ministry: ['你起草的一份政策文件进入征求意见阶段。', '你随领导赴地方调研，座谈会上记了满满一本。', '部里组织青年干部论坛，你的发言被简报收录。', '你牵头跨司局协调一项改革事项，终于达成一致。'],
    general: ['你参与了单位的年度重点工作推进，进度过半。', '你撰写的调研报告被领导批示，要求相关处室研究落实。', '单位组织业务培训，你既是学员也是分享嘉宾。', '你牵头优化了一项办事流程，群众等待时间明显缩短。']
  };
  function unitEventPool(type) {
    var common = [
      { title: '年度考核谈话', desc: '分管领导找你谈话，问你对下一步工作的想法。', options: [
        { t: '主动请缨挑重担', d: '声誉+3，压力上升', fx: { rep: 3, stress: 8 }, res: '领导对你的态度很满意，把重点工作交给了你。' },
        { t: '稳扎稳打表决心', d: '声誉+1', fx: { rep: 1, stress: 2 }, res: '谈话顺利结束，领导点了点头。' },
        { t: '提出家庭困难想轻松些', d: '压力下降，声誉受损', fx: { rep: -3, stress: -8 }, res: '领导表示理解，但重要岗位名单里没了你的名字。' } ] },
      { title: '借调机会', desc: '上级机关想借调你去帮忙半年，回来可能有晋升机会，但原单位工作要交接。', options: [
        { t: '欣然前往', d: '开阔眼界，声誉+4', fx: { rep: 4, eq: 1, stress: 6 }, res: '借调期间你表现亮眼，结识了不少上级机关的同事。' },
        { t: '婉拒，守好本职', d: '安稳', fx: { stress: -3 }, res: '你留在原单位把手头工作做得扎扎实实。' } ] },
      { title: '群众来访', desc: '一位群众情绪激动地来反映问题，围观的人越来越多。', options: [
        { t: '耐心倾听，当场协调', d: '情商与声誉提升', fx: { rep: 4, eq: 1, stress: 5 }, res: '你把问题逐条记下并当场联系责任部门，群众情绪平复下来。' },
        { t: '按程序登记转办', d: '合规但不出彩', fx: { stress: 2 }, res: '你按流程登记转办，群众嘟囔着离开了。' } ] }
    ];
    var spec = {
      court: [{ title: '疑难案件合议', desc: '一起案件法律适用争议很大，合议庭意见不一，你的意见很关键。', options: [
        { t: '坚持依法裁判', d: '品德与声誉提升', fx: { rep: 4, mor: 2, stress: 6 }, res: '判决经得起检验，二审维持原判。' },
        { t: '推动调解结案', d: '案结事了', fx: { rep: 3, eq: 1 }, res: '双方握手言和，送来一面锦旗。' } ] }],
      tax: [{ title: '企业涉税争议', desc: '一家重点企业对税务处理有异议，老板亲自上门沟通。', options: [
        { t: '依法依规，耐心解释', d: '声誉提升', fx: { rep: 3, stress: 4 }, res: '企业理解了政策口径，补缴了税款。' },
        { t: '帮企业梳理优惠政策', d: '服务型执法', fx: { rep: 4, eq: 1 }, res: '企业享受到应享的优惠，对税务部门印象大改。' } ] }],
      edu: [{ title: '学位紧张', desc: '辖区小学学位告急，家长们排队咨询，情绪焦虑。', options: [
        { t: '挖潜扩容，增设班级', d: '声誉提升，压力大', fx: { rep: 4, stress: 9 }, res: '新增学位缓解了入学难，家长群里一片感谢。' },
        { t: '严格按政策划片', d: '合规但挨骂', fx: { rep: -2, stress: 5 }, res: '政策执行无可挑剔，但舆情压力不小。' } ] }],
      police: [{ title: '突发警情', desc: '辖区发生一起突发事件，指挥中心要求你带队第一时间到场。', options: [
        { t: '冲锋在前处置', d: '立功机会，健康有风险', fx: { rep: 5, hp: -3, stress: 10 }, res: '处置果断，事态很快平息，你受到嘉奖。' },
        { t: '稳妥布控等待增援', d: '安全优先', fx: { rep: 2, stress: 5 }, res: '增援到达后合力处置，虽慢但稳。' } ] }],
      town: [{ title: '村里修路', desc: '村道破损严重，村民联名反映，镇里资金却很紧张。', options: [
        { t: '跑县里争取项目资金', d: '声誉提升', fx: { rep: 5, eq: 1, stress: 8 }, res: '项目批下来了，路修通那天村民放了鞭炮。' },
        { t: '发动村民投工投劳先修补', d: '花小钱办大事', fx: { rep: 3, stress: 5 }, res: '路面先平整了，村民出行方便了许多。' } ] }],
      finance: [{ title: '预算削减', desc: '今年财政紧平衡，各部门预算都要压减，会议上争论激烈。', options: [
        { t: '保民生压一般性支出', d: '专业声誉提升', fx: { rep: 4, int: 1, stress: 7 }, res: '你的压减方案兼顾了民生与平衡，获得通过。' },
        { t: '一刀切按比例压减', d: '简单粗暴', fx: { rep: -2, stress: 3 }, res: '方案通过了，但几个部门怨声载道。' } ] }],
      health: [{ title: '基层缺医', desc: '乡镇卫生院招不到医生，村医年龄越来越大。', options: [
        { t: '推动定向培养与待遇提升', d: '声誉提升', fx: { rep: 4, stress: 7 }, res: '新政策吸引了几名年轻医生下基层。' },
        { t: '组织巡回医疗队', d: '解燃眉之急', fx: { rep: 3, stress: 5 }, res: '巡回医疗走遍偏远村，村民在家门口看上了病。' } ] }],
      ministry: [{ title: '政策文件起草', desc: '一份重要文件交到你手里起草，时限紧、要求高。', options: [
        { t: '通宵打磨，精益求精', d: '声誉与智力提升，健康受损', fx: { rep: 5, int: 1, hp: -3, stress: 10 }, res: '文件获得领导高度肯定，你的名字被记住了。' },
        { t: '按常规节奏推进', d: '稳妥', fx: { rep: 1, stress: 3 }, res: '文件按时上报，中规中矩。' } ] }],
      general: [{ title: '重点工作攻坚', desc: '单位年度重点工作进度滞后，领导点名让你牵头攻坚。', options: [
        { t: '立下军令状', d: '声誉提升，压力大', fx: { rep: 4, stress: 9 }, res: '你加班加点，硬是把进度赶了回来。' },
        { t: '请求增派人手再推进', d: '稳妥', fx: { rep: 1, stress: 4 }, res: '人手补齐后工作稳步推进。' } ] }]
    };
    return common.concat(spec[type] || spec.general);
  }
  function civilYearly(s) {
    if (!s.job || s.job.special !== 'civil' || s.flags.retired) return;
    var v = ensureV6(s);
    var type = unitType(s);
    /* v15 年度考核等次统一由 engine 结算,此处只做单位日常日志,避免双口径 */
    /* 单位日常日志增密 */
    if (U.chance(0.75)) {
      log(s, 'gov', '【' + UNIT_CN[type] + '】' + U.pick(UNIT_LOGS[type] || UNIT_LOGS.general));
      v.govLogs++;
    }
    /* 专属抉择：约每两年一次 */
    if (U.chance(0.28) && v.queue.length < 2) { /* v10 单位专属抉择降频 */
      var ev = U.pick(unitEventPool(type));
      if (queueChoice(s, {
        eyebrow: '单 位 工 作 · ' + UNIT_CN[type], title: ev.title, desc: ev.desc, logTag: 'gov', options: ev.options
      })) v.unitEvents++;
    }
    /* 考核抉择每三年一次 */
    if (s.age % 5 === 0 && v.queue.length < 2) { /* v10 考核姿态五年一次且自动结算 */
      queueChoice(s, {
        eyebrow: '年 度 考 核', title: '今年的工作姿态', logTag: 'gov',
        desc: '新的一年工作展开。你打算以什么姿态面对今年的考核？',
        options: [
          { t: '冲优秀，挑重担', d: '声誉+4，压力上升', act: 'kpi_excellent', res: '你主动承担了最难的工作。' },
          { t: '稳扎稳打', d: '声誉+1，压力微降', act: 'kpi_steady', res: '你按部就班，把分内事做到位。' },
          { t: '躺平保健康', d: '压力大减，声誉受损', act: 'kpi_lieflat', res: '你把节奏放慢，身体舒服了，考核名次靠后。' }
        ]
      });
    }
    if (s.job.orgLevel <= 2) v.civilFromCounty = true; /* v7 县乡轨道orgLevel=2,原===1永不触发 */
  }

  /* ---------------- B6 军旅代价深化 ---------------- */
  function militaryYearly(s) {
    if (!s.job || s.job.cat !== 'military' || s.flags.retired || s.dead || (s.flags && s.flags.martyr)) return;
    if (G.isCadet && G.isCadet(s)) return; /* 军校学员在校不参加部队任务伤亡/两地分居结算 */
    var v = ensureV6(s);
    var branch = s.job.branch || '';
    var far = /海军|火箭军|空军/.test(s.job.service || '') || /边防|高原|海岛/.test(branch);
    /* 两地分居 */
    if (s.marriage && !v.milFamilyJoined) {
      v.milSepYears++;
      var drop = far ? U.rand(2, 4) : U.rand(1, 2.5);
      s.marriage.rel = U.clamp(s.marriage.rel - drop, 0, 100);
      if (v.milSepYears % 2 === 0 && v.queue.length < 2) {
        queueChoice(s, {
          eyebrow: '军 旅 · 两 地 分 居', title: '探亲假怎么安排', logTag: 'family',
          desc: '驻地离家' + (far ? '很远' : '不近') + '，你和' + s.marriage.name + '已两地分居 ' + v.milSepYears + ' 年，感情 ' + Math.round(s.marriage.rel) + '/100。今年的探亲假，你打算怎么安排？',
          options: [
            { t: '回家探亲一趟', d: '花费 ¥6,000 · 感情+9', cost: 6000, act: 'mil_home', res: '你风尘仆仆赶回家，家人准备了一桌子菜，孩子扑进你怀里。' },
            { t: '接家属来队团聚', d: '花费 ¥3,000 · 感情+6', cost: 3000, act: 'mil_family_visit', res: '家属来队住了几天，看了你的营房和训练场，更理解你的工作了。' },
            { t: '留队值班，把机会让给战友', d: '声誉+3，感情-4', act: 'mil_stay', res: '你主动留队值班，战友们很感激，电话那头却沉默了很久。' }
          ]
        });
      } else if (U.chance(0.3)) {
        log(s, 'family', '驻地离家远，你和' + s.marriage.name + '靠视频维系感情，孩子又长高了一截，你只能在屏幕里看。');
      }
      if (s.marriage.rel < 35 && U.chance(0.4)) {
        log(s, 'family', s.marriage.name + '在电话里哭了：聚少离多的日子，实在太熬人。感情出现裂痕。', true);
        s.st.stress = U.clamp(s.st.stress + 8, 0, 100);
      }
    }
    /* 任务伤亡/伤残风险（概率克制） */
    var track = s.job.milTrack || 'cmd';
    var riskP = track === 'cmd' ? 0.030 : track === 'tech' ? 0.012 : track === 'logistics' ? 0.020 : 0.010;
    if (far) riskP += 0.012;
    if (s.job.id === 'soldier') riskP += 0.008;
    if (U.chance(riskP)) {
      var severe = U.chance(0.22);
      v.milInjuries++;
      if (severe && U.chance(0.06)) {
        if (!s.flags.martyr) {
          s.flags.martyr = true; /* 烈士只牺牲一次，之后走引擎死亡流程，不保底复活、不转业 */
          s.honors.push({ name: '烈士（任务牺牲）', year: s.date.y, age: s.age });
          log(s, 'work', '【任务】在一次高风险任务中，你为掩护战友身负重伤，抢救无效，光荣牺牲。', true);
        }
        s.st.hp = 0;
        return;
      }
      var hpLoss = severe ? U.int(14, 26) : U.int(5, 12);
      s.st.hp = U.clamp(s.st.hp - hpLoss, 0, 100);
      var comp = severe ? U.int(80000, 200000) : U.int(15000, 50000);
      s.st.money += comp;
      var honorName = severe ? '二等功（任务负伤）' : '嘉奖（任务负伤）';
      s.honors.push({ name: honorName, year: s.date.y, age: s.age });
      var v4 = G.ensureV4(s); v4.milHonors = (v4.milHonors || 0) + 1;
      log(s, 'work', '【任务】执行任务时你' + (severe ? '身负重伤' : '受了伤') + '，住院治疗后康复。组织记' + honorName + '，发放抚恤补助约 ' + U.money(comp) + ' 元。健康下降 ' + hpLoss + ' 点。', true);
      if (severe) { v.milDisability = true; s.attrs.con = U.clamp(s.attrs.con - 4, 1, 100); }
      if (s.st.hp <= 0) { s.st.hp = 1; }
    }
    if (v.milDisability && U.chance(0.5)) {
      s.st.hp = U.clamp(s.st.hp - 1, 1, 100);
      if (U.chance(0.25)) log(s, 'health', '旧伤在阴雨天隐隐作痛，那是军旅岁月留下的印记。');
    }
  }

  /* ---------------- 时代浪潮 ---------------- */
  var ERAS = [
    { y: 2008, n: '金融危机与四万亿', d: '全球金融危机袭来，出口订单骤减，国家推出大规模刺激计划，基建与房地产开始升温。',
      fx: function (s) { if (s.biz) s.biz.rev = Math.max(3000, s.biz.rev * 0.9); s.st.stress = U.clamp(s.st.stress + 5, 0, 100); } },
    { y: 2010, n: '移动互联网元年', d: '智能手机普及，移动互联网浪潮席卷而来，电商、社交、短视频的风口正在形成。',
      fx: function (s) { if (s.biz && /ecom|software|mcn|tech/.test(s.biz.typeKey)) s.biz.rev *= 1.18; if (s.job && /programmer|algorithm/.test(s.job.id || '')) s.st.rep = U.clamp(s.st.rep + 3, -50, 100); }, invest: true },
    { y: 2014, n: '大众创业万众创新', d: '双创政策出台，创业扶持、孵化器、风险投资一拥而上，年轻人纷纷下海。',
      fx: function (s) { if (s.biz) { s.biz.growthBoost = (s.biz.growthBoost || 0) + 0.03; s.biz.cash += 50000; } }, invest: true },
    { y: 2015, n: '股市异常波动', d: '股市冲高后剧烈震荡，无数散户被套，理性投资成为血泪教训。',
      fx: function (s) { var f = s.finance; if (f && f.mkt) for (var c in f.mkt) f.mkt[c] = Math.max(1, f.mkt[c] * U.rand(0.62, 0.8)); } },
    { y: 2016, n: '房地产去库存', d: '房价快速上涨，有房没房，成了这代人财富分水岭的开始。',
      fx: function (s) { (s.finance.houses || []).forEach(function (h) { h.value = Math.round(h.value * 1.16); }); } },
    { y: 2019, n: '科创板开板', d: '科创板开市，硬科技企业迎来资本春天，芯片、半导体成为热词。',
      fx: function (s) { if (s.biz && /tech|software/.test(s.biz.typeKey)) { s.biz.val = Math.round(s.biz.val * 1.25); s.biz.growthBoost = (s.biz.growthBoost || 0) + 0.02; } }, invest: true },
    { y: 2020, n: '疫情三年', d: '新冠疫情冲击各行各业，餐饮旅游停摆，线上办公与直播带货逆势而上，医护人员成为最可爱的人。',
      fx: function (s) {
        s.st.stress = U.clamp(s.st.stress + 10, 0, 100);
        if (s.biz && /catering|homestay|tea|fitness/.test(s.biz.typeKey)) s.biz.rev *= 0.72;
        if (s.biz && /ecom|mcn|software/.test(s.biz.typeKey)) s.biz.rev *= 1.15;
        if (s.job && /doctor|nurse/.test(s.job.id || '')) s.st.rep = U.clamp(s.st.rep + 6, -50, 100);
      } },
    { y: 2021, n: '双减政策', d: '校外培训行业迎来强监管，教培机构大批转型，教育回归学校主阵地。',
      fx: function (s) { if (s.biz && s.biz.typeKey === 'training') s.biz.rev *= 0.55; if (s.job && /teacher/.test(s.job.id || '')) s.st.rep = U.clamp(s.st.rep + 2, -50, 100); } },
    { y: 2023, n: 'AI 大模型浪潮', d: '生成式 AI 爆发，智能助手走进千行百业，会用 AI 的人开始替代不会用的人。',
      fx: function (s) {
        if (s.biz && /software|tech|design|mcn/.test(s.biz.typeKey)) s.biz.rev *= 1.16;
        if (s.attrs.int >= 60) { s.attrs.int = U.clamp(s.attrs.int + 1, 1, 100); }
      }, invest: true },
    { y: 2026, n: '低空经济与新能源', d: '无人机、低空出行、新能源汽车产业链快速扩张，新职业不断涌现。',
      fx: function (s) { if (s.biz && /logistics|tech/.test(s.biz.typeKey)) s.biz.rev *= 1.12; }, invest: true },
    { y: 2030, n: '银发经济', d: '老龄化加速，养老、康复、适老化改造成为大市场，孝心经济兴起。',
      fx: function (s) { if (s.biz && /homestay|fitness|cafe/.test(s.biz.typeKey)) s.biz.rev *= 1.1; if (s.job && /doctor|nurse|social/.test(s.job.id || '')) s.st.rep = U.clamp(s.st.rep + 3, -50, 100); } },
    { y: 2035, n: '碳达峰攻坚', d: '双碳目标进入攻坚期，绿色产业获得政策倾斜，高耗能行业加速转型。',
      fx: function (s) { if (s.biz && /farm|logistics/.test(s.biz.typeKey)) s.biz.rev *= 1.08; if (s.biz && s.biz.typeKey === 'catering') s.biz.rev *= 0.96; } },
    { y: 2042, n: '机器人进家庭', d: '家用机器人与智能养老设备普及，独居老人的生活被科技重新定义。',
      fx: function (s) { if (s.age >= 60) { s.st.hp = U.clamp(s.st.hp + 3, 0, 100); s.st.stress = U.clamp(s.st.stress - 6, 0, 100); } if (s.biz && /tech|software/.test(s.biz.typeKey)) s.biz.rev *= 1.14; } },
    { y: 2050, n: '长寿医疗突破', d: '基因疗法与再生医学取得进展，百岁人生从稀罕事变成新常态。',
      fx: function (s) { s.st.hp = U.clamp(s.st.hp + 4, 0, 100); } }
  ];
  G.ERAS = ERAS;
  function eraYearly(s) {
    var v = ensureV6(s);
    ERAS.forEach(function (e) {
      if (s.date.y !== e.y || v.eraSeen[e.y] || s.age < 5) return;
      v.eraSeen[e.y] = true;
      log(s, 'event', '【时代浪潮 · ' + e.y + '】' + e.n + '：' + e.d, true);
      try { e.fx(s); } catch (err) { }
      if (e.invest && s.age >= 20 && s.st.money >= 60000 && v.queue.length < 2) {
        queueChoice(s, {
          eyebrow: '时 代 机 遇', title: e.n + '，要不要下注', logTag: 'event',
          desc: '风口就在眼前。拿出 5 万元提前布局，可能乘风而起，也可能打水漂。',
          options: [
            { t: '拿出 5 万布局', d: '成败看眼光与运气', cost: 50000, act: 'era_invest', res: '你把钱投进了新赛道，静待花开。' },
            { t: '观望，不凑热闹', d: '守住本金', res: '你决定不追风口，踏踏实实过日子。' }
          ]
        });
      }
    });
  }

  /* ---------------- 关系网 NPC ---------------- */
  var NPC_TYPES = [
    { k: 'classmate', n: '同窗好友', unlock: function (s) { return s.age >= 12; }, help: '老同学牵线，你获得了一个不错的机会。' },
    { k: 'mentor', n: '人生导师', unlock: function (s) { return s.age >= 16; }, help: '导师点拨了你几句，困扰多时的问题豁然开朗。' },
    { k: 'friend', n: '挚友', unlock: function (s) { return s.age >= 18; }, help: '挚友在你低谷时拉了你一把。' },
    { k: 'colleague', n: '得力同事', unlock: function (s) { return !!s.job && s.age >= 20; }, help: '同事在关键项目上帮你顶住了压力。' },
    { k: 'leader', n: '赏识你的领导', unlock: function (s) { return !!s.job && s.age >= 22; }, help: '领导在考核与晋升讨论中为你说了话。' },
    { k: 'partner', n: '合作伙伴', unlock: function (s) { return !!s.biz || s.age >= 30; }, help: '合作伙伴带来了新客户与新资源。' },
    { k: 'comrade', n: '战友', unlock: function (s) { return !!(s.job && s.job.cat === 'military'); }, help: '战友在训练与任务中与你互相照应。' },
    { k: 'neighbor', n: '热心邻居', unlock: function (s) { return !!s.marriage || (s.finance.houses || []).length > 0; }, help: '邻居帮忙照看家里，远亲不如近邻。' }
  ];
  G.NPC_TYPES = NPC_TYPES;
  function npcYearly(s) {
    var v = ensureV6(s);
    NPC_TYPES.forEach(function (t) {
      var has = v.npcs.some(function (n) { return n.k === t.k; });
      if (!has && t.unlock(s) && U.chance(0.55)) {
        var g = U.chance(0.5) ? '男' : '女';
        var name = G.randomName ? G.randomName(g) : ('朋友' + v.npcSeq);
        v.npcs.push({ id: v.npcSeq++, k: t.k, type: t.n, name: name, rel: U.int(42, 68), sinceYear: s.date.y });
        log(s, 'social', '你结识了' + t.n + '「' + name + '」，关系网里多了一个重要的人。');
      }
    });
    v.npcs.forEach(function (n) {
      n.rel = U.clamp(n.rel + U.rand(-1.8, 2.4), 0, 100);
      if (n.rel >= 78 && U.chance(0.16)) {
        var t = NPC_TYPES.filter(function (x) { return x.k === n.k; })[0];
        log(s, 'social', '【人脉】' + n.type + '「' + n.name + '」：' + (t ? t.help : '帮了你一把。'));
        if (n.k === 'leader') { s.st.rep = U.clamp(s.st.rep + 2, -50, 100); if (s.job) s.job.perf = U.clamp((s.job.perf || 70) + 4, 0, 100); }
        else if (n.k === 'partner' && s.biz) { s.biz.cash += U.int(20000, 90000); }
        else if (n.k === 'classmate' && !s.job && s.age >= 20 && s.age <= 50) { s.st.money += U.int(5000, 30000); }
        else if (n.k === 'friend' || n.k === 'neighbor') { s.st.stress = U.clamp(s.st.stress - 6, 0, 100); s.st.hp = U.clamp(s.st.hp + 1, 0, 100); }
        else if (n.k === 'mentor') { s.attrs.int = U.clamp(s.attrs.int + 0.6, 1, 100); s.attrs.eq = U.clamp(s.attrs.eq + 0.6, 1, 100); }
        else if (n.k === 'colleague') { s.st.stress = U.clamp(s.st.stress - 4, 0, 100); if (s.job) s.job.perf = U.clamp((s.job.perf || 70) + 3, 0, 100); }
        else if (n.k === 'comrade') { s.st.stress = U.clamp(s.st.stress - 5, 0, 100); s.st.rep = U.clamp(s.st.rep + 1, -50, 100); }
      }
      if (n.rel < 25 && U.chance(0.2)) {
        log(s, 'social', '你和' + n.type + '「' + n.name + '」渐行渐远，联系越来越少。');
        n.rel = 25;
      }
    });
    /* 领导关系对公务员晋升的隐性加成：体现在绩效与声誉 */
    var leader = v.npcs.filter(function (n) { return n.k === 'leader'; })[0];
    if (leader && leader.rel >= 70 && s.job && s.job.special === 'civil') {
      s.job.perf = U.clamp((s.job.perf || 70) + 3, 0, 100);
    }
  }

  /* ---------------- 子女成年人生线 ---------------- */
  var KID_CAREERS = {
    academic: ['高校教师', '科研人员', '公务员', '医生', '工程师'],
    tech: ['软件工程师', '产品经理', '数据分析师', '创业者'],
    art: ['设计师', '新媒体创作者', '音乐教师', '插画师'],
    sport: ['体育教练', '健身顾问', '消防员', '军人'],
    business: ['销售经理', '创业者', '电商运营', '金融从业者']
  };
  function childrenYearly(s) {
    var v = ensureV6(s);
    (s.children || []).forEach(function (c, idx) {
      c.age = s.date.y - c.birthYear;
      if (c.age < 18) return;
      if (!c.adult) {
        c.adult = { career: '', income: 0, married: false, spouse: '', kids: 0, city: s.loc.city, score: Math.round((c.talentScore || 50) * 0.7 + (c.bond || 60) * 0.3), stage: '求学' };
        log(s, 'family', c.name + '成年了。' + (c.futurePath ? '按之前商量的方向，走上了「' + c.futurePath + '」之路。' : '开始规划自己的人生。'), true);
        c.lifeLog = c.lifeLog || [];
        c.lifeLog.push(s.date.y + '年：成年' + (c.futurePath ? '，方向：' + c.futurePath : ''));
      }
      var a = c.adult;
      if (c.age >= 22 && !a.career && (c.futurePath || c.age >= 25)) { /* 22-24岁等父母择业抉择，选择生效后再落职业 */
        var pool = KID_CAREERS[c.talentKey] || KID_CAREERS.academic;
        if (c.futurePath === '公务员') a.career = '公务员';
        else if (c.futurePath === '自主创业') a.career = '创业者';
        else if (c.futurePath === '考研深造') a.career = U.pick(['高校教师', '科研人员', '工程师']);
        else a.career = U.pick(pool);
        a.income = Math.round(U.rand(4500, 9000) * (0.7 + (c.talentScore || 50) / 100));
        a.stage = '就业';
        log(s, 'family', c.name + '毕业参加工作，成为一名' + a.career + '，月收入约 ' + U.money(a.income) + ' 元。', true);
        c.lifeLog.push(s.date.y + '年：成为' + a.career);
      }
      if (a.career) {
        a.income = Math.round(a.income * U.rand(1.0, 1.09));
        a.score = U.clamp(a.score + U.rand(-2, 3.2), 0, 100);
        if (U.chance(0.07)) {
          log(s, 'family', c.name + '在工作中取得突破，升职加薪，月收入涨到约 ' + U.money(a.income) + ' 元。');
          a.score = U.clamp(a.score + 4, 0, 100);
        }
        if (U.chance(0.035)) {
          log(s, 'family', c.name + '工作上遇到挫折，打电话向你倾诉。你安慰了孩子很久。');
          c.bond = U.clamp(c.bond + 3, 0, 100);
          a.score = U.clamp(a.score - 3, 0, 100);
        }
      }
      if (!a.married && c.age >= 24 && c.age <= 38 && U.chance(a.marryBoost ? 0.30 : 0.16)) {
        a.married = true;
        a.spouse = G.randomName ? G.randomName(c.gender === '男' ? '女' : '男') : '伴侣';
        log(s, 'family', c.name + '结婚了，配偶是' + a.spouse + '。婚礼上你看着孩子成家，眼眶发热。', true);
        c.lifeLog.push(s.date.y + '年：与' + a.spouse + '结婚');
        s.st.stress = U.clamp(s.st.stress - 6, 0, 100);
      }
      if (a.married && a.kids < 2 && c.age >= 26 && c.age <= 40 && U.chance(0.14)) {
        a.kids++;
        var v4 = G.ensureV4(s);
        var totalGrand = G.syncGrandchildren ? G.syncGrandchildren(s) : (s.children || []).reduce(function (sum, x) { return sum + ((x.adult && x.adult.kids) || 0); }, 0);
        log(s, 'family', c.name + '有了孩子，你当上了' + (s.gender === '男' ? '爷爷/外公' : '奶奶/外婆') + '（第 ' + totalGrand + ' 个孙辈）。', true);
        c.lifeLog.push(s.date.y + '年：孩子出生');
      }
      if (c.age === 26 && !a.asked26 && v.queue.length < 2) {
        a.asked26 = true;
        queueChoice(s, {
          eyebrow: '子 女 成 年', title: c.name + '的人生岔路口', logTag: 'family',
          desc: c.name + '已经 26 岁，' + (a.career ? '做着' + a.career + '，月收入约 ' + U.money(a.income) + ' 元' : '还在摸索方向') + (a.married ? '，已成家' : '，尚未成家') + '。作为父母，你想怎么参与？',
          options: [
            { t: a.married ? '支持小两口买房安家' : '催婚并介绍对象', d: a.married ? '花费 ¥10万 · 亲子关系提升' : '亲子关系受损，但可能加速成家', cost: a.married ? 100000 : 0, act: a.married ? 'kid_support_biz' : 'kid_urge', kidIdx: idx, res: a.married ? '你拿出积蓄帮孩子安了家。' : '你张罗着给孩子介绍对象，孩子嘴上不情愿。' },
            { t: '资助孩子创业/进修', d: '花费 ¥10万 · 孩子事业加速', cost: 100000, act: 'kid_support_biz', kidIdx: idx, res: '你的资助成了孩子事业的启动资金。' },
            { t: '尊重孩子，不干预', d: '亲子关系大幅提升', act: 'kid_free', kidIdx: idx, res: '你告诉孩子：你的人生你做主，爸妈永远支持你。' }
          ]
        });
      }
      if (c.age >= 40 && a.career && !a.midlife && U.chance(0.2)) {
        a.midlife = true;
        log(s, 'family', c.name + '步入中年，事业' + (a.score >= 70 ? '蒸蒸日上，成了家里的顶梁柱' : '稳扎稳打，日子过得踏实') + '，还时常回来看你。');
        if (a.score >= 75 && U.chance(0.5)) {
          var filial = U.int(20000, 80000);
          s.st.money += filial;
          log(s, 'family', c.name + '孝顺，给你转了 ' + U.money(filial) + ' 元养老钱。');
        }
      }
    });
  }

  /* ---------------- 证书专精 / 上市进度 ---------------- */
  function certYearly(s) {
    if (!s.certs || !s.certs.length || s.age < 20) return;
    var v = ensureV6(s);
    var related = 0, unrelated = 0;
    s.certs.forEach(function (c) {
      var r = G.certRelevance ? G.certRelevance(s, c.name, true) : { level: 'adjacent' }; /* v10 已有证书不受集邮上限影响 */
      if (r.level === 'related') related++;
      else if (r.level === 'unrelated') unrelated++;
    });
    /* 相关证书产生职业红利（边际递减），无关证书只有维护成本 */
    var bonus = Math.round(Math.min(related, 3) * 14000 + Math.max(0, related - 3) * 4000); /* v10 专精奖励上调 */
    var cost = unrelated * 3500; /* v10 无关证书维护成本上调 */
    if (bonus > 0 && (s.job || s.biz)) {
      s.st.money += bonus;
      v.certDividend += bonus;
      if (U.chance(0.5)) log(s, 'work', '【证书专精】与职业相关的 ' + related + ' 张证书带来岗位津贴与业务机会，今年增收约 ' + U.money(bonus) + ' 元。');
    }
    if (cost > 0) {
      s.st.money -= cost;
      if (U.chance(0.4)) log(s, 'edu', '【证书维护】' + unrelated + ' 张与职业无关的证书需要继续教育年检，今年支出约 ' + U.money(cost) + ' 元——集邮有成本，专精才赚钱。');
    }
  }
  var BIZ_LISTABLE = { software: '可上市（科创板/创业板）', tech: '可上市（科创板/主板）', ecom: '可上市（创业板）', mcn: '可上市（创业板，波动大）', logistics: '可上市（主板）', training: '可上市（北交所，政策风险）', catering: '可上市（连锁做大后）', tea: '可上市（连锁做大后）', fitness: '难上市（小赛道）', design: '可上市（北交所）', farm: '可上市（农业板块）', homestay: '可上市（文旅板块）', cafe: '难上市（小赛道）' }; /* v10 */
  G.bizListableHint = function (typeKey) { return BIZ_LISTABLE[typeKey] || ''; };
  G.bizIpoProgress = function (s) {
    s = s || G.state;
    if (!s || !s.biz) return null;
    var b = s.biz;
    var ar = Math.round(b.rev * 12);
    var items = [
      { n: '年营收 ≥ 600万', ok: ar >= G.BIZ_IPO.minArr, cur: '¥' + U.money(ar) },
      { n: '成立 ≥ 12 个月', ok: b.months >= G.BIZ_IPO.minMonths, cur: b.months + ' 个月' },
      { n: '团队 ≥ 2 人', ok: (b.employees || []).length >= G.BIZ_IPO.minEmp, cur: (b.employees || []).length + ' 人' },
      { n: '累计盈利', ok: b.totalProfit > 0, cur: b.totalProfit > 0 ? '已盈利' : '尚未盈利' }
    ];
    var done = items.filter(function (x) { return x.ok; }).length;
    return { items: items, done: done, total: items.length, ready: done === items.length, hint: G.bizListableHint(b.typeKey) };
  };

  /* ---------------- 年度主钩子 ---------------- */
  function v6Yearly(s) {
    if (!s || s.dead) return;
    var v = ensureV6(s);
    try { eraYearly(s); } catch (e) { }
    try { civilYearly(s); } catch (e) { }
    try { militaryYearly(s); } catch (e) { }
    try { npcYearly(s); } catch (e) { }
    try { childrenYearly(s); } catch (e) { }
    try { certYearly(s); } catch (e) { }
    try { checkChallenge(s); } catch (e) { }
    if (s.st.hp <= 0 && !s.dead) {
      /* 军旅牺牲等 v6 致死：标记后由 advance 包装直接走引擎死亡流程 */
      v.pendingDeath = (s.flags && s.flags.martyr) ? '因公牺牲（烈士）' : '因公牺牲';
    }
  }
  G.v6Yearly = v6Yearly;

  /* ---------------- 家族树 / 关系网 / 挑战与成就入口 ---------------- */
  function personBox(name, sub, cls) {
    return '<div class="ft-person ' + (cls || '') + '"><div class="ft-name">' + esc(name) + '</div>' +
      (sub ? '<div class="ft-sub">' + esc(sub) + '</div>' : '') + '</div>';
  }
  G.familyTreeHtml = function (s) {
    s = s || G.state;
    if (!s) return '';
    var v4 = G.ensureV4(s);
    if (G.syncGrandchildren) G.syncGrandchildren(s);
    var parents = '';
    if (s.fam.father) parents += personBox(s.fam.father.name, '父亲 · ' + (s.fam.father.alive ? s.fam.father.job : '已故'));
    if (s.fam.mother) parents += personBox(s.fam.mother.name, '母亲 · ' + (s.fam.mother.alive ? s.fam.mother.job : '已故'));
    if (!parents) parents = personBox(s.fam.institution || '福利院', '抚养长大');
    var sibs = (s.fam.siblings || []).map(function (x) { return personBox(x.name, x.gender + ' · 兄弟姐妹'); }).join('');
    var self = personBox(s.name, s.gender + ' · ' + s.age + '岁 · 第' + (s.generation || 1) + '代', 'ft-self');
    var spouse = s.marriage ? personBox(s.marriage.name, '配偶 · 结婚' + G.marriageYears(s) + '年 · 感情' + Math.round(s.marriage.rel), 'ft-spouse')
      : (v4.lastSpouseName ? personBox(v4.longestSpouseName || v4.lastSpouseName, '最长相伴配偶 · 相伴' + (v4.maxMarriageYears || 0) + '年', 'ft-spouse') : personBox('未婚', ''));
    var kids = (s.children || []).map(function (c) {
      var sub = c.gender + ' · ' + c.age + '岁';
      if (c.adult && c.adult.career) sub += ' · ' + c.adult.career;
      if (c.adult && c.adult.married) sub += ' · 已婚';
      var grand = '';
      if (c.adult && c.adult.kids) {
        grand = '<div class="ft-kids">' + personBox('孙辈 ×' + c.adult.kids, c.name + '的孩子', 'ft-grand') + '</div>';
      }
      return '<div class="ft-branch">' + personBox(c.name, sub, 'ft-kid') + grand + '</div>';
    }).join('');
    if (!kids) kids = '<div class="ft-branch">' + personBox('暂无子女', '') + '</div>';
    return '<div class="card"><div class="card-head"><h3>家族树</h3><div class="card-tools"><span class="tag gold">第 ' + (s.generation || 1) + ' 代 · 孙辈 ' + (v4.grandchildren || 0) + ' 人</span></div></div>' +
      '<div class="ft-tree">' +
      '<div class="ft-row">' + parents + '</div><div class="ft-link"></div>' +
      '<div class="ft-row">' + sibs + self + spouse + '</div><div class="ft-link"></div>' +
      '<div class="ft-row ft-row-kids">' + kids + '</div>' +
      '</div><div class="note">父母 → 本人（与配偶）→ 子女 → 孙辈。子女成年后的人生线会显示职业与婚姻，孙辈随之生长。</div></div>';
  };
  G.relationsHtml = function (s) {
    s = s || G.state;
    if (!s) return '';
    var v = ensureV6(s);
    var body;
    if (!v.npcs.length) body = '<div class="empty">关系网还在形成中——上学、工作、创业、参军都会结识重要的人。</div>';
    else {
      body = '<div class="list-rows">' + v.npcs.map(function (n) {
        return '<div class="row"><div class="row-main"><div class="row-title">' + esc(n.name) +
          '<span class="tag gold">' + esc(n.type) + '</span><span class="tag">关系 ' + Math.round(n.rel) + '/100</span></div>' +
          '<div class="row-sub">' + n.sinceYear + ' 年结识 · ' + (n.rel >= 78 ? '交情深厚，关键时刻能帮上忙' : n.rel >= 55 ? '关系不错，常有往来' : n.rel >= 35 ? '关系平淡，需要维护' : '渐行渐远') + '</div>' +
          '<div class="meter"><i style="width:' + U.clamp(n.rel, 0, 100) + '%"></i></div></div></div>';
      }).join('') + '</div>';
    }
    return '<div class="card"><div class="card-head"><h3>关系网</h3><div class="card-tools"><span class="tag">' + v.npcs.length + ' 位重要人物</span></div></div>' + body +
      '<div class="note" style="margin-top:8px">关系会影响晋升、创业、婚姻与低谷时的援手。可在「主动行动」中维护关系或请人帮忙。</div></div>';
  };
  G.challengeHtml = function (s) {
    s = s || G.state;
    if (!s) return '';
    var v = ensureV6(s);
    var stored = G.loadChallenges();
    var cur = G.challengeProgress(s);
    var html = '<div class="card"><div class="card-head"><h3>挑战模式</h3><div class="card-tools"><span class="tag gold">已完成 ' +
      Object.keys(stored).length + ' / ' + (CHALLENGES.length - 1) + '</span></div></div>';
    if (cur) {
      html += '<div class="row"><div class="row-main"><div class="row-title">本局挑战：' + esc(cur.n) +
        (cur.done ? '<span class="tag green">已完成</span>' : '<span class="tag">进行中</span>') + '</div>' +
        '<div class="row-sub">目标：' + esc(cur.goal) + ' · 进度：' + esc(cur.progress) + '</div></div></div>';
    } else {
      html += '<div class="note">本局为自由人生。开新局时可在设置页选择挑战：白手起家、县乡逆袭、金婚人生、百岁老人、清廉一生、军旅荣光、上市敲钟、平凡幸福。</div>';
    }
    html += '<div class="ach-grid" style="margin-top:10px">' + CHALLENGES.slice(1).map(function (c) {
      var done = !!stored[c.id];
      return '<div class="ach' + (done ? ' unlocked' : ' locked') + '"><div class="ach-icon">' + esc(done ? '✓' : '挑') + '</div>' +
        '<div class="ach-main"><div class="ach-name">' + esc(c.n) + '</div><div class="ach-desc">' + esc(c.d) + '</div>' +
        '<div class="ach-when">' + (done ? esc(stored[c.id].name || '') + ' · ' + stored[c.id].year + '年完成' : '未完成') + '</div></div></div>';
    }).join('') + '</div></div>';
    return html;
  };
  G.achievementEntryHtml = function (s) {
    if (!G.achievementList) return '';
    var achs = G.achievementList();
    var unlocked = achs.filter(function (a) { return a.unlocked; }).length;
    var pct = achs.length ? Math.round(unlocked / achs.length * 100) : 0;
    var next = achs.filter(function (a) { return !a.unlocked; }).slice(0, 3);
    return '<div class="card"><div class="card-head"><h3>成就总览</h3><div class="card-tools"><span class="tag gold">' + unlocked + ' / ' + achs.length + ' · ' + pct + '%</span></div></div>' +
      '<div class="meter" style="height:10px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="note" style="margin-top:8px">成就跨局保存。' + (next.length ? '接下来可以冲：' + next.map(function (a) { return '「' + esc(a.n) + '」（' + esc(a.d) + '）'; }).join('、') + '。完整图鉴在本页下方。' : '全部成就已解锁，你是浮生百年全成就玩家！') + '</div></div>';
  };
  G.seedHtml = function (s) {
    s = s || G.state;
    if (!s) return '';
    var v = ensureV6(s);
    return '<div class="card"><div class="card-head"><h3>人生种子</h3></div>' +
      '<div class="kv-grid"><div class="kv"><span class="k">种子码</span><span class="v">' + esc(v.seed || '—') + '</span></div>' +
      '<div class="kv"><span class="k">挑战</span><span class="v">' + esc(G.challengeOf(v.challenge).n) + '</span></div>' +
      '<div class="kv"><span class="k">日常弹窗</span><span class="v">自动结算 ' + v.autoPopups + ' 次 · 重要抉择 ' + v.popups + ' 次</span></div></div>' +
      '<div class="note" style="margin-top:8px">把种子码分享给朋友，开新局时输入相同种子码，将复现相同的出生、家庭与属性开局（后续人生取决于各自选择）。</div>' +
      '<div class="fin-actions" style="margin-top:8px"><button class="btn btn-sm" data-act="v6-copy-seed">复制种子码</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="v6-toggle-auto">日常自动结算：' + (v.autoRoutine ? '开' : '关') + '</button></div></div>';
  };
  G.childrenAdultHtml = function (s) {
    s = s || G.state;
    if (!s || !(s.children || []).some(function (c) { return c.age >= 18; })) return '';
    var rows = s.children.filter(function (c) { return c.age >= 18; }).map(function (c) {
      var a = c.adult || {};
      return '<div class="row"><div class="row-main"><div class="row-title">' + esc(c.name) +
        '<span class="tag">' + c.age + ' 岁</span>' + (a.career ? '<span class="tag gold">' + esc(a.career) + '</span>' : '<span class="tag">求学/摸索中</span>') +
        (a.married ? '<span class="tag green">已婚 · ' + esc(a.spouse || '') + '</span>' : '') + '</div>' +
        '<div class="row-sub">' + (a.income ? '月收入约 ¥' + U.money(a.income) + ' · ' : '') + '人生状态 ' + Math.round(a.score || 50) + '/100 · 亲子关系 ' + Math.round(c.bond || 0) +
        (a.kids ? ' · 子女 ' + a.kids + ' 人' : '') + '</div>' +
        ((c.lifeLog || []).length ? '<div class="row-sub">' + esc(c.lifeLog.slice(-3).join('；')) + '</div>' : '') +
        '</div></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><h3>子女成年人生线</h3></div><div class="list-rows">' + rows + '</div>' +
      '<div class="note" style="margin-top:8px">子女成年后有自己的职业、婚姻与孩子。你可以在「主动行动」中资助子女，或在他们的人生岔路口给出建议。</div></div>';
  };

  /* ---------------- 分享卡一键导出 PNG ---------------- */
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    var chars = String(text || '').split(''), line = '', lines = 0;
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y); y += lineH; lines++;
        if (lines >= maxLines) return y;
        line = chars[i];
      } else line = test;
    }
    if (line && lines < maxLines) { ctx.fillText(line, x, y); y += lineH; }
    return y;
  }
  G.exportShareCard = function () {
    var s = G.state;
    if (!s) return false;
    try {
      var sm = (s.pending && s.pending.summary) || null;
      var sc = G.lifeScore(s);
      var v = ensureV6(s);
      var W = 750, H = 1050;
      var canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas 不可用');
      var grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#fdfaf3'); grad.addColorStop(1, '#e2d5bc');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(168, 127, 69, 0.507)'; ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, W - 56, H - 56);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8a6a42';
      ctx.font = '600 30px "Noto Serif SC","Songti SC",serif';
      ctx.fillText('浮 生 百 年 · 人 生 终 章', W / 2, 110);
      ctx.fillStyle = '#3b3128';
      ctx.font = '700 72px "Noto Serif SC","Songti SC",serif';
      ctx.fillText(sm ? sm.name : s.name, W / 2, 205);
      ctx.font = '28px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = '#66563f';
      var years = sm ? (sm.birthYear + ' — ' + sm.deathYear + ' · 享年 ' + sm.age + ' 岁') : (s.born.y + ' — · ' + s.age + ' 岁');
      ctx.fillText(years + (sm && sm.place ? ' · ' + sm.place : ''), W / 2, 255);
      ctx.fillStyle = '#7d5f3d';
      ctx.font = '700 44px "Noto Serif SC","Songti SC",serif';
      ctx.fillText((sm ? sm.title : sc.title) + ' · ' + (sm ? sm.score : sc.score) + ' 分', W / 2, 335);
      ctx.fillStyle = '#3b3128';
      ctx.font = '30px "Noto Serif SC","Songti SC",serif';
      var epi = sm ? sm.epitaph : G.epitaph(s, sc);
      var y = wrapText(ctx, '「' + epi + '」', W / 2, 410, W - 150, 46, 5);
      y += 26;
      var dims = (sm && sm.dims) || sc.dims;
      var labels = [['财富', dims.wealth], ['地位', dims.status], ['家庭', dims.family], ['健康', dims.health], ['声誉', dims.rep], ['幸福', dims.happiness]];
      ctx.textAlign = 'left';
      labels.forEach(function (d) {
        ctx.font = '26px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillStyle = '#5c5042';
        ctx.fillText(d[0], 110, y);
        ctx.fillStyle = 'rgba(138, 106, 66, 0.195)';
        ctx.fillRect(190, y - 20, 380, 14);
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(190, y - 20, 380 * U.clamp(d[1] || 0, 0, 100) / 100, 14);
        ctx.fillStyle = '#3b3128';
        ctx.fillText(String(d[1] || 0), 590, y);
        y += 48;
      });
      y += 18;
      ctx.textAlign = 'center';
      ctx.font = '27px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = '#3b3128';
      var nw = sm ? sm.netWorth : G.netWorth(s);
      ctx.fillText('净资产 ¥' + U.money(nw) + ' · 子女 ' + (s.children || []).length + ' 人 · 荣誉 ' + (s.honors || []).length + ' 项', W / 2, y);
      y += 48;
      ctx.fillStyle = '#66563f';
      ctx.font = '24px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText('种子码 ' + (v.seed || '—') + (v.challenge ? ' · 挑战「' + G.challengeOf(v.challenge).n + '」' + (v.challengeDone ? '已完成' : '') : ''), W / 2, y);
      y += 44;
      ctx.fillText('输入相同种子码，复现这一生的开局', W / 2, y);
      var done = function (blob) {
        if (!blob) throw new Error('生成图片失败');
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = '浮生百年-' + s.name + '-人生卡.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        if (G.toast) G.toast('分享卡已导出 PNG', 'good');
      };
      if (canvas.toBlob) canvas.toBlob(done, 'image/png');
      else {
        var a2 = document.createElement('a');
        a2.href = canvas.toDataURL('image/png');
        a2.download = '浮生百年-' + s.name + '-人生卡.png';
        document.body.appendChild(a2); a2.click(); a2.remove();
      }
      return true;
    } catch (e) {
      if (G.toast) G.toast('导出失败，请长按分享卡截图保存', 'bad');
      return false;
    }
  };

  /* ---------------- 钩子 ---------------- */
  var origNewGame = G.newGame;
  G.newGame = function (cfg) {
    cfg = cfg || {};
    var seed = G.normalizeSeed(cfg.seed || '');
    var challenge = cfg.challenge || '';
    var ch = G.challengeOf(challenge);
    if (seed) {
      /* 输入种子码即以种子为准复现开局:设置页预随机/默认的出生地、姓名、性别、
         基础属性、家庭阶层/结构不再覆盖种子(自主加点与挑战设定保留) */
      ['province', 'city', 'county', 'name', 'surname', 'gender', 'baseAttrs', 'birthYear'].forEach(function (k) { delete cfg[k]; });
      if (!ch.setup || !ch.setup.clsKey) delete cfg.clsKey;
      if (!ch.setup || !ch.setup.structKey) delete cfg.structKey;
    }
    if (ch.setup) {
      for (var k in ch.setup) if (!cfg[k]) cfg[k] = ch.setup[k];
    }
    if (seed) G.setSeededRandom(seed);
    else if (cfg.fromSetup) { seed = G.genSeedCode(); G.setSeededRandom(seed); }
    var s = origNewGame(cfg);
    var v = ensureV6(s);
    v.seed = seed || G.genSeedCode();
    v.challenge = challenge;
    v.lastYear = s.date.y;
    if (ch.id) log(s, 'event', '【挑战模式】「' + ch.n + '」：' + ch.d + '。目标：' + ch.goal + '。种子码 ' + v.seed + '。', true);
    else log(s, 'event', '【人生种子】' + v.seed + '（开新局输入相同种子码可复现相同开局）。');
    return s;
  };

  /* v13 取消玩家弹窗后，排队中的强制抉择仍要呈现 */
  var origCancelPending = G.cancelPending;
  if (origCancelPending) {
    G.cancelPending = function () {
      var s = G.state;
      var r = origCancelPending();
      if (r && s && !s.dead) { autoSettleRoutine(s); presentQueue(s); }
      return r;
    };
  }

  var origResolve = G.resolvePending;
  G.resolvePending = function (payload) {
    var s = G.state;
    var r = origResolve(payload);
    if (s && !s.dead) {
      autoSettleRoutine(s);
      presentQueue(s);
    }
    return r;
  };

  var origAdvance = G.advance;
  var advancing = false;
  G.advance = function (kind) {
    var s = G.state;
    if (!s) return origAdvance(kind);
    var v = ensureV6(s);
    var before = s.pending;
    var r = origAdvance(kind);
    if (s.pending && s.pending !== before) v.popups++;
    /* 年度钩子 */
    var guard = 0;
    while (v.lastYear < s.date.y && guard++ < 3 && !s.dead) {
      v.lastYear++;
      v6Yearly(s);
    }
    if (v.pendingDeath && !s.dead && !advancing) {
      /* 烈士/因公牺牲直接死亡结算：不保底复活、不重伤退役、不转业，荣誉只记一次 */
      var deathReason = v.pendingDeath;
      v.pendingDeath = null;
      s.st.hp = 0;
      if (G.die) G.die(s, deathReason);
    }
    if (!s.dead) {
      autoSettleRoutine(s);
      presentQueue(s);
    }
    if (s.dead && !v.deathDone) {
      v.deathDone = true;
      checkChallenge(s);
      if (s.pending && s.pending.summary) {
        s.pending.summary.seed = v.seed;
        s.pending.summary.challenge = v.challenge ? G.challengeOf(v.challenge).n : '';
        s.pending.summary.challengeDone = v.challengeDone;
      }
    }
    return r;
  };

  var origActions = G.actions;
  G.actions = function () {
    var list = origActions() || [];
    var s = G.state;
    if (!s || s.dead || s.pending) return list;
    var v = ensureV6(s);
    /* 上市进度提示注入创业行动 */
    list.forEach(function (a) {
      if (a.k === 'biz_ipo' && s.biz) {
        var p = G.bizIpoProgress(s);
        a.d = '上市进度 ' + p.done + '/' + p.total + '：' + p.items.map(function (x) { return (x.ok ? '✓' : '○') + x.n + '（' + x.cur + '）'; }).join(' · ') + ' · ' + p.hint;
      }
      if (a.k === 'startbiz') a.d += ' · 多数赛道做到头部可上市（年营收≥600万），咖啡/健身等小赛道较难';
      if (a.k === 'cert' && a.cert) {
        var rel = G.certRelevance(s, a.cert);
        a.d += rel.level === 'related' ? ' · 专精红利：每年岗位津贴' : rel.level === 'unrelated' ? ' · 无关证书：只有维护成本，不建议集邮' : ' · 跨专业：红利有限';
      }
    });
    if (v.npcs.length && s.age >= 14) {
      list.push({ k: 'v6_npc_maintain', n: '维护关系网', d: v.npcs.length + ' 位重要人物 · 花费 ¥2,000 · 全体关系+6' + (v.npcMaintainYear === s.date.y ? '（今年已维护）' : '') });
      list.push({ k: 'v6_npc_help', n: '请人脉帮忙', d: '领导/同事/伙伴/挚友关键时刻拉一把 · 每 3 年一次' });
    }
    if ((s.children || []).some(function (c) { return c.age >= 18; })) {
      list.push({ k: 'v6_kid_support', n: '资助成年子女', d: '出资支持子女事业/安家 · 亲子关系与子女成就提升' });
    }
    if (s.job && s.job.cat === 'military' && s.marriage && !v.milFamilyJoined && s.job.id === 'officer' && (s.job.rankI || 0) >= 2) {
      list.push({ k: 'v6_mil_family', n: '申请家属随军', d: '花费 ¥3万安家 · 结束两地分居，感情不再因驻地下降' });
    }
    return list;
  };

  var origDoAction = G.doAction;
  G.doAction = function (k, arg) {
    var s = G.state;
    if (!s || s.pending || s.dead) return origDoAction(k, arg);
    var v = ensureV6(s);
    if (k === 'v6_npc_maintain') {
      if (v.npcMaintainYear === s.date.y) { if (G.toast) G.toast('今年已经维护过关系了'); return; }
      if (s.st.money < 2000) { if (G.toast) G.toast('现金不足', 'bad'); return; }
      s.st.money -= 2000;
      v.npcMaintainYear = s.date.y;
      v.npcs.forEach(function (n) { n.rel = U.clamp(n.rel + 6, 0, 100); });
      log(s, 'social', '你请关系网里的朋友们聚了聚，送了些心意，感情都热络了不少。');
      return;
    }
    if (k === 'v6_npc_help') {
      if (s.date.y - v.npcHelpYear < 3) { if (G.toast) G.toast('人情不能常用，过几年再说'); return; }
      var best = v.npcs.slice().sort(function (a, b) { return b.rel - a.rel; })[0];
      if (!best || best.rel < 45) { if (G.toast) G.toast('关系还不够铁，先维护关系吧', 'bad'); return; }
      v.npcHelpYear = s.date.y;
      best.rel = U.clamp(best.rel - 8, 0, 100);
      var t = NPC_TYPES.filter(function (x) { return x.k === best.k; })[0];
      log(s, 'social', '【人脉求助】' + best.type + '「' + best.name + '」：' + (t ? t.help : '帮了你一把。'), true);
      if (best.k === 'leader') { s.st.rep = U.clamp(s.st.rep + 4, -50, 100); if (s.job) s.job.perf = U.clamp((s.job.perf || 70) + 8, 0, 100); }
      else if (best.k === 'partner' && s.biz) s.biz.cash += U.int(50000, 180000);
      else if (best.k === 'classmate') s.st.money += U.int(10000, 60000);
      else if (best.k === 'mentor') { s.attrs.int = U.clamp(s.attrs.int + 1.5, 1, 100); s.attrs.eq = U.clamp(s.attrs.eq + 1.5, 1, 100); }
      else { s.st.stress = U.clamp(s.st.stress - 12, 0, 100); s.st.hp = U.clamp(s.st.hp + 2, 0, 100); }
      return;
    }
    if (k === 'v6_kid_support') {
      var adults = (s.children || []).map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return x.c.age >= 18; });
      if (!adults.length) return;
      s.pending = {
        kind: 'choice', cancellable: true, cancelLabel: '取消资助', eyebrow: '资 助 子 女', title: '支持哪位子女', logTag: 'family',
        desc: '出资 10 万元支持子女事业或安家，亲子关系与子女成就都会提升。当前现金 ¥' + U.money(s.st.money) + '。',
        options: adults.map(function (x) {
          var mk4 = s.date.y * 12 + s.date.m;
          var cdLeft = typeof x.c.lastSupportMonth === 'number' ? Math.max(0, 24 - (mk4 - x.c.lastSupportMonth)) : 0;
          return { t: '资助' + x.c.name, d: (x.c.adult && x.c.adult.career ? x.c.adult.career : '摸索中') + ' · 花费 ¥10万' + (cdLeft ? ' · 冷却中还需 ' + cdLeft + ' 个月' : ' · 每24个月可资助一次,增幅递减'), kidIdx: x.i, cost: 100000, act: 'kid_support_biz', res: '你拿出积蓄支持' + x.c.name + '，孩子感激不已。' };
        }),
        onPick: function (i, opt) {
          if (s.st.money < opt.cost) { if (G.toast) G.toast('现金不足', 'bad'); return; }
          var kc2 = (s.children || [])[opt.kidIdx || 0];
          var mk5 = s.date.y * 12 + s.date.m;
          if (kc2 && typeof kc2.lastSupportMonth === 'number' && mk5 - kc2.lastSupportMonth < 24) {
            if (G.toast) G.toast(kc2.name + '上次资助刚过去不久，还需 ' + (24 - (mk5 - kc2.lastSupportMonth)) + ' 个月。', 'bad');
            return;
          }
          s.st.money -= opt.cost;
          applyAct(s, opt.act, opt);
        }
      };
      return;
    }
    if (k === 'v6_mil_family') {
      if (s.st.money < 30000) { if (G.toast) G.toast('安家费用不足（需 ¥3万）', 'bad'); return; }
      s.st.money -= 30000;
      v.milFamilyJoined = true;
      if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel + 10, 0, 100);
      log(s, 'family', '家属随军手续办下来了，' + (s.marriage ? s.marriage.name : '家人') + '搬到驻地家属院，两地分居的日子结束了。', true);
      return;
    }
    return origDoAction(k, arg);
  };

  /* 创业方向上市提示注入 */
  var origStartBusiness = G.startBusiness;
  if (origStartBusiness) {
    G.startBusiness = function (s, isGrad) {
      var r = origStartBusiness(s, isGrad);
      if (s && s.pending && s.pending.options) {
        s.pending.options.forEach(function (o) {
          if (o.bizType) o.d += ' · ' + G.bizListableHint(o.bizType.k);
        });
        s.pending.desc += '上市通道：软件/AI、科技硬件、电商、MCN、物流做到头部可上市；餐饮、奶茶、咖啡、健身等基本靠经营分红，难上市。';
      }
      return r;
    };
  }

  /* 渲染钩子：档案/家庭页追加 v6 卡片，死亡卡加导出按钮与种子 */
  function v6RenderHook() {
    var s = G.state;
    if (!s || typeof document === 'undefined') return;
    try {
      var profile = document.getElementById('profile-body');
      if (profile && profile.innerHTML && profile.innerHTML.indexOf('v6-injected') < 0) {
        profile.innerHTML = '<div class="v6-injected">' + G.achievementEntryHtml(s) + G.challengeHtml(s) + G.seedHtml(s) + '</div>' + profile.innerHTML +
          G.familyTreeHtml(s) + G.relationsHtml(s);
      }
      var family = document.getElementById('family-body');
      if (family && family.innerHTML && family.innerHTML.indexOf('v6-family-injected') < 0) {
        family.innerHTML += '<div class="v6-family-injected">' + G.childrenAdultHtml(s) + G.familyTreeHtml(s) + G.relationsHtml(s) + '</div>';
      }
      if (s.pending && s.pending.kind === 'death') {
        var foot = document.querySelector('#modal-layer .modal-foot');
        if (foot && foot.innerHTML.indexOf('v6-export') < 0) {
          foot.innerHTML = '<button class="btn btn-primary" data-act="v6-export">导出分享卡 PNG</button>' + foot.innerHTML;
        }
        var card = document.querySelector('#modal-layer .share-card');
        if (card && card.innerHTML.indexOf('v6-seed-line') < 0) {
          var v = ensureV6(s);
          card.innerHTML += '<div class="sc-foot v6-seed-line">种子码 ' + esc(v.seed || '—') +
            (v.challenge ? ' · 挑战「' + esc(G.challengeOf(v.challenge).n) + '」' + (v.challengeDone ? '已完成' : '未完成') : '') + '</div>';
        }
      }
    } catch (e) { }
  }
  var origRender = G.render;
  if (origRender) {
    G.render = function () {
      var r = origRender();
      v6RenderHook();
      return r;
    };
  }
  G.v6RenderHook = v6RenderHook;

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-act');
      var s = G.state;
      if (act === 'v6-export') { G.exportShareCard(); return; }
      if (act === 'v6-copy-seed' && s) {
        var code = ensureV6(s).seed || '';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code);
          if (G.toast) G.toast('种子码已复制：' + code, 'good');
        } catch (e) { if (G.toast) G.toast('种子码：' + code); }
        return;
      }
      if (act === 'v6-toggle-auto' && s) {
        var v = ensureV6(s);
        v.autoRoutine = !v.autoRoutine;
        if (G.toast) G.toast('日常自动结算已' + (v.autoRoutine ? '开启' : '关闭'));
        if (G.render) G.render();
        return;
      }
    });
  }

  /* 存档迁移：旧存档补 v6 */
  var origMigrate = G.migrate;
  if (origMigrate) {
    G.migrate = function (s) {
      var r = origMigrate(s);
      ensureV6(s);
      return r;
    };
  }
})();
