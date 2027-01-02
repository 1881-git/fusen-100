/* ==========================================================
   核心引擎：状态、时间推进、考试、晋升、婚恋市场、金融、创业、存档
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});

  /* ---------------- 工具 ---------------- */
  var U = G.util = {
    rand: function (a, b) { return a + Math.random() * (b - a); },
    int: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick: function (a) { return a[Math.floor(Math.random() * a.length)]; },
    chance: function (p) { return Math.random() < p; },
    finite: function (v, fallback) { var n = Number(v); return isFinite(n) ? n : (fallback == null ? 0 : fallback); },
    clamp: function (v, a, b) { v = Number(v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); },
    money: function (v) {
      var n = Math.round(U.finite(v, 0));
      if (Math.abs(n) >= 100000000) return (n / 100000000).toFixed(2) + '亿';
      if (Math.abs(n) >= 10000) return (n / 10000).toFixed(1) + '万';
      return n.toLocaleString('zh-CN');
    },
    pct: function (v) { return Math.round(v) + '%'; }
  };

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  var DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function dim(y, m) { return m === 2 && isLeap(y) ? 29 : DIM[m - 1]; }

  function addDay(date) {
    date.d++;
    if (date.d > dim(date.y, date.m)) {
      date.d = 1; date.m++;
      if (date.m > 12) { date.m = 1; date.y++; }
    }
  }

  G.fmtDate = function (d) { return d.y + '年' + d.m + '月' + d.d + '日'; };
  G.fmtShort = function (d) { return d.y + '.' + (d.m < 10 ? '0' + d.m : d.m); };
  G.zodiac = function (y) {
    var z = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
    return z[(y - 4) % 12] + '年';
  };

  /* 加权抽样 */
  function weighted(list, key) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += (key ? list[i][key]() : list[i].weight) || 0;
    var r = Math.random() * total;
    for (i = 0; i < list.length; i++) {
      var w = (key ? list[i][key]() : list[i].weight) || 0;
      if (r < w) return list[i];
      r -= w;
    }
    return list[list.length - 1];
  }

  /* ---------------- 日志 ---------------- */
  var LOG_CAP = 1500; /* 日志上限提高,童年大事不再被中年刷屏挤掉 */
  function addLog(s, tag, text, major) {
    if (!Array.isArray(s.log)) s.log = [];
    s.log.unshift({ y: s.date.y, m: s.date.m, d: s.date.d, age: s.age, tag: tag, text: text, major: !!major });
    while (s.log.length > LOG_CAP) {
      /* 超限先删最旧的非大事,大事(出生/升学/结婚/晋升等)优先保留 */
      var idx = -1;
      for (var i = s.log.length - 1; i >= 0; i--) { if (!s.log[i].major) { idx = i; break; } }
      s.log.splice(idx >= 0 ? idx : s.log.length - 1, 1);
    }
    if (major) {
      if (!Array.isArray(s.timeline)) s.timeline = [];
      s.timeline.push({ y: s.date.y, age: s.age, text: text, major: true });
      if (s.timeline.length > 600) s.timeline.shift();
    }
  }
  G.LOG_CAP = LOG_CAP;
  function monthKeyOf(s) { return (s && s.date ? s.date.y * 12 + s.date.m : 0); }
  G.monthKeyOf = monthKeyOf;
  G.log = addLog;


  /* ==========================================================
     v4：人生追踪 / 成就图鉴 / 幸福评分 / 墓志铭
     ========================================================== */
  function ensureV4(s) {
    if (!s.v4 || typeof s.v4 !== 'object') s.v4 = {};
    var v = s.v4;
    var defs = {
      marriages: 0, divorces: 0, widowed: 0, maxMarriageYears: 0, goldenWedding: false,
      peakNetWorth: 0, peakStock: 0, crashes: 0, regime: 'normal', regimeMonths: 0,
      retireActs: 0, memoir: 0, will: null, diseases: [], donated: 0, grandchildren: 0,
      achievements: [], lastCoupleMonth: -99, lastRetireMonth: -99, lastCheckupYear: 0,
      rehireYear: 0, forgivenCheat: 0, lastSpouseName: '', longestSpouseName: '', startWealth: 0, bizPeakRev: 0,
      scoreCache: null, coupleBoost: 0, civilAttempts: 0, civilPrep: 0, milYears: 0, milHighest: '', milHonors: 0, corrPeak: 0, discipline: 0, civilLanded: 0,
      maxPosI: -1, maxMilRankI: -1, breakPromoted: 0, milBreakPromoted: 0,
      retireKindLast: {}, retireKindCount: {}, spouseHistory: [],
      lastMarriageEndMonth: 0, lastMarriageEndType: '', lastCoupYear: 0,
      dailyYear: 0, dailyCountYear: 0, lastDailyDay: -9999,
      boostYear: 0, boostCountYear: 0
    };
    for (var k in defs) if (typeof v[k] === 'undefined') v[k] = defs[k];
    if (!Array.isArray(v.diseases)) v.diseases = [];
    if (!Array.isArray(v.achievements)) v.achievements = [];
    if (!v.retireKindLast || typeof v.retireKindLast !== 'object' || Array.isArray(v.retireKindLast)) v.retireKindLast = {};
    if (!v.retireKindCount || typeof v.retireKindCount !== 'object' || Array.isArray(v.retireKindCount)) v.retireKindCount = {};
    if (!Array.isArray(v.spouseHistory)) v.spouseHistory = [];
    return v;
  }
  G.ensureV4 = ensureV4;
  function marriageYears(s) {
    if (!s.marriage || !s.marriage.marryYear) return 0;
    return Math.max(0, s.date.y - s.marriage.marryYear);
  }
  G.marriageYears = marriageYears;
  /* 最长婚姻配偶单轨记录：墓志铭/高光不得把最长年数安到末任配偶头上 */
  function trackLongestMarriage(s) {
    if (!s || !s.marriage) return;
    var v = ensureV4(s), my = marriageYears(s);
    if (my > (v.maxMarriageYears || 0)) { v.maxMarriageYears = my; v.longestSpouseName = s.marriage.name || ''; }
    else if (my === (v.maxMarriageYears || 0) && my > 0 && !v.longestSpouseName) v.longestSpouseName = s.marriage.name || '';
  }
  G.trackLongestMarriage = trackLongestMarriage;
  function longestSpouseOf(s) {
    var v = ensureV4(s);
    if (s.marriage && marriageYears(s) >= (v.maxMarriageYears || 0)) return s.marriage.name;
    return v.longestSpouseName || (s.marriage ? s.marriage.name : v.lastSpouseName || '');
  }
  G.longestSpouseOf = longestSpouseOf;
  /* 孙辈单轨：唯一事实源 = 各子女 adult.kids 之和；v.grandchildren 只是同步缓存。
     旧存档缓存大于事实源时，把差额补记到最年长成年子女名下，不丢孙辈也不双计。 */
  function syncGrandchildren(s) {
    if (!s) return 0;
    var v = ensureV4(s);
    var kids = s.children || [];
    var total = kids.reduce(function (sum, c) { return sum + ((c.adult && c.adult.kids) || 0); }, 0);
    if (total >= (v.grandchildren || 0)) { v.grandchildren = total; return total; }
    var eligible = kids.filter(function (c) { return c.adult || c.age >= 24; })
      .sort(function (a, b) { return (b.age || 0) - (a.age || 0); })[0];
    if (eligible) {
      if (!eligible.adult) eligible.adult = { career: '', income: 0, married: true, spouse: '', kids: 0, city: s.loc ? s.loc.city : '', score: 60, stage: '就业' };
      eligible.adult.kids = (eligible.adult.kids || 0) + ((v.grandchildren || 0) - total);
      total = v.grandchildren;
    }
    return v.grandchildren || 0;
  }
  G.syncGrandchildren = syncGrandchildren;
  function stockValue(s) {
    var v = 0, f = s.finance || {};
    for (var code in (f.stocks || {})) {
      var h = f.stocks[code];
      if (h && h.shares > 0) v += (f.mkt[code] || 0) * h.shares;
    }
    return Math.round(v);
  }
  G.stockValue = stockValue;
  function trackPeak(s) {
    var v = ensureV4(s);
    var nw = G.netWorth ? G.netWorth(s) : (s.st ? s.st.money : 0);
    if (nw > v.peakNetWorth) v.peakNetWorth = nw;
    var sv = stockValue(s);
    if (sv > v.peakStock) v.peakStock = sv;
    if (s.biz && s.biz.rev > v.bizPeakRev) v.bizPeakRev = Math.round(s.biz.rev);
    trackLongestMarriage(s);
    return nw;
  }
  G.trackPeak = trackPeak;

  var ACH_KEY = 'fusheng100_achievements_v1';
  function loadAchievements() {
    try {
      var v = JSON.parse(localStorage.getItem(ACH_KEY) || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; /* v13 类型校验 */
    } catch (e) { return {}; }
  }
  function saveAchievements(map) {
    try { localStorage.setItem(ACH_KEY, JSON.stringify(map)); } catch (e) { }
  }
  G.loadAchievements = loadAchievements;
  function avgBond(s) {
    if (!s.children || !s.children.length) return 0;
    var t = 0; s.children.forEach(function (c) { t += (c.bond || 0); });
    return t / s.children.length;
  }
  G.ACHIEVEMENTS = [
    { id: 'silver', n: '银婚之约', d: '与同一位配偶走过 25 年婚姻', icon: '银', test: function (s) { return ensureV4(s).maxMarriageYears >= 25; } },
    { id: 'golden', n: '金婚', d: '与同一位配偶走过 50 年婚姻', icon: '金', test: function (s) { return ensureV4(s).maxMarriageYears >= 50 || ensureV4(s).goldenWedding; } },
    { id: 'centenarian', n: '百岁老人', d: '享年达到 100 岁', icon: '寿', test: function (s) { return s.age >= 100; } },
    { id: 'nonagenarian', n: '九十而寿', d: '活到 90 岁', icon: '耄', test: function (s) { return s.age >= 90; } },
    { id: 'ipo', n: '上市敲钟', d: '创办的公司成功上市', icon: '钟', test: function (s) { return !!(s.biz && s.biz.listed) || (s.honors || []).some(function (h) { return /上市/.test(h.name); }); } },
    { id: 'selfmade', n: '白手起家千万', d: '出身普通（家庭存款<20万）且净资产达到 1000 万', icon: '创', test: function (s) { var v = ensureV4(s); return v.startWealth < 200000 && v.peakNetWorth >= 10000000; } },
    { id: 'rich100m', n: '亿万富翁', d: '净资产峰值达到 8000 万元', icon: '亿', test: function (s) { return ensureV4(s).peakNetWorth >= 80000000; } },
    { id: 'ting', n: '厅局级', d: '担任厅局级副职及以上职务', icon: '厅', test: function (s) { return !!(s.job && s.job.special === 'civil' && (s.job.posI || -1) >= 4) || (s.jobHistory || []).some(function (h) { return /厅长|副市长|市长|副部长|部长|副省长|省长/.test(h.text); }); } },
    { id: 'legend', n: '传奇人生', d: '人生评分达到 83 分', icon: '传', test: function (s) { var v = ensureV4(s); return !!(v.scoreCache && v.scoreCache.score >= 83); } },
    { id: 'happy', n: '幸福圆满', d: '幸福维度达到 88 分', icon: '福', test: function (s) { return G.lifeScore(s).happiness >= 88; } },
    { id: 'kids3', n: '儿孙绕膝', d: '养育 3 名子女', icon: '家', test: function (s) { return (s.children || []).length >= 3; } },
    { id: 'bond', n: '亲子情深', d: '至少 2 名子女且平均亲子关系≥85', icon: '亲', test: function (s) { return (s.children || []).length >= 2 && avgBond(s) >= 85; } },
    { id: 'grandkids', n: '含饴弄孙', d: '迎来孙辈', icon: '孙', test: function (s) { return ensureV4(s).grandchildren >= 1; } },
    { id: 'phd', n: '博士', d: '取得博士学位', icon: '博', test: function (s) { return s.edu && s.edu.degree === '博士'; } },
    { id: 'gaokao700', n: '高考七百', d: '高考成绩达到 700 分', icon: '考', test: function (s) { return (s.flags && s.flags.gaokaoScore || 0) >= 700; } },
    { id: 'honors6', n: '荣誉满墙', d: '累计获得 6 项荣誉', icon: '誉', test: function (s) { return (s.honors || []).length >= 6; } },
    { id: 'rep90', n: '德高望重', d: '声誉达到 90', icon: '德', test: function (s) { return s.st && s.st.rep >= 90; } },
    { id: 'clean', n: '清廉一生', d: '公务员退休且廉政风险<20、零纪检处分', icon: '廉', test: function (s) { return !!(s.flags && s.flags.retired && s.retireJob && s.retireJob.cat === 'gov' && s.st.corr < 20 && !(ensureV4(s).discipline > 0)); } },
    { id: 'donate', n: '遗爱人间', d: '遗嘱捐赠比例≥30% 或累计捐赠≥100万', icon: '善', test: function (s) { var v = ensureV4(s); return v.donated >= 1000000 || (v.will && v.will.donate >= 30); } },
    { id: 'retirelife', n: '乐享晚年', d: '退休生活行动累计 8 次', icon: '乐', test: function (s) { return ensureV4(s).retireActs >= 8; } },
    { id: 'memoir', n: '写完回忆录', d: '完成回忆录（3 个阶段）', icon: '录', test: function (s) { return ensureV4(s).memoir >= 3; } },
    { id: 'will', n: '身后事安排妥当', d: '立好遗嘱并写完回忆录', icon: '嘱', test: function (s) { var v = ensureV4(s); return !!v.will && v.memoir >= 3; } },
    { id: 'stockwin', n: '股市赢家', d: '股票持仓市值峰值达到 80 万', icon: '股', test: function (s) { return ensureV4(s).peakStock >= 800000; } },
    { id: 'houses2', n: '有房一族', d: '拥有自己的房产', icon: '房', test: function (s) { return !!(s.finance && s.finance.houses && s.finance.houses.length >= 1); } },
    { id: 'generation2', n: '家族传承', d: '以子女身份开启第二代人生', icon: '承', test: function (s) { return (s.generation || 1) >= 2; } },
    { id: 'cert5', n: '专业精进', d: '取得 5 张职业资格证书', icon: '证', test: function (s) { return (s.certs || []).length >= 5; } },
    { id: 'biz10y', n: '十年老店', d: '一家公司经营满 10 年', icon: '店', test: function (s) { return !!(s.biz && s.biz.months >= 120); } },
    { id: 'shengbu', n: '省部级', d: '担任省部级副职及以上职务', icon: '省', test: function (s) { return ensureV4(s).maxPosI >= 6; } },
    { id: 'national', n: '国家级领导人', d: '担任国家级副职及以上职务', icon: '国', test: function (s) { return ensureV4(s).maxPosI >= 8; } },
    { id: 'premier', n: '治国理政', d: '担任国家级正职（国务院总理）', icon: '鼎', test: function (s) { return ensureV4(s).maxPosI >= 9; } },
    { id: 'general', n: '将军', d: '晋升少将及以上军衔', icon: '将', test: function (s) { return ensureV4(s).maxMilRankI >= 7; } },
    { id: 'fullgeneral', n: '共和国上将', d: '晋升上将（军委副主席）', icon: '帅', test: function (s) { return ensureV4(s).maxMilRankI >= 9; } },
    { id: 'couple40', n: '执子之手', d: '与同一位配偶走过 40 年婚姻', icon: '手', test: function (s) { return ensureV4(s).maxMarriageYears >= 40; } }
  ];
  G.checkAchievements = function (s, quiet) {
    if (!s || s.age < 16) return [];
    var v = ensureV4(s);
    trackPeak(s);
    var stored = loadAchievements();
    var newly = [];
    G.ACHIEVEMENTS.forEach(function (a) {
      var ok = false;
      try { ok = !!a.test(s); } catch (e) { ok = false; }
      if (!ok) return;
      if (v.achievements.indexOf(a.id) < 0) v.achievements.push(a.id);
      if (!stored[a.id]) {
        stored[a.id] = { year: s.date.y, age: s.age, name: s.name };
        newly.push(a);
        if (!quiet) {
          addLog(s, 'event', '【成就解锁】' + a.n + '——' + a.d + '。已收录进档案页「成就图鉴」。', true);
          if (G.toast) G.toast('成就解锁：' + a.n, 'good');
        }
      }
    });
    if (newly.length) saveAchievements(stored);
    return newly;
  };
  G.achievementList = function () {
    var stored = loadAchievements();
    return G.ACHIEVEMENTS.map(function (a) {
      return { id: a.id, n: a.n, d: a.d, icon: a.icon, unlocked: !!stored[a.id], when: stored[a.id] || null };
    });
  };

  /* 五维 + 幸福：普通/顾家路线靠家庭与幸福也能拿高分，财富不再一票定生死 */
  G.lifeScore = function (s) {
    var v = ensureV4(s);
    var nw = G.netWorth ? G.netWorth(s) : s.st.money;
    var wealth = nw <= 0 ? Math.max(0, 8 + nw / 200000) : U.clamp(17.5 * Math.log(nw / 1000) / Math.LN10, 0, 100);
    var status = (G.eduRank ? G.eduRank(s) : 0) * 7 +
      Math.min(25, (s.stat && s.stat.promotions || 0) * 3) +
      Math.min(18, Math.sqrt((s.honors || []).length) * 3.6);
    var fjS = s.retireJob || s.lastJob;
    var civilPosI = Math.max(s.job && s.job.special === 'civil' ? (s.job.posI || 0) : 0, fjS && fjS.special === 'civil' ? (fjS.posI || 0) : 0); /* v10 */
    var civilRankI = Math.max(s.job && s.job.special === 'civil' ? (s.job.rankI || 0) : 0, fjS && fjS.special === 'civil' ? (fjS.rankI || 0) : 0);
    status += civilPosI * 4 + civilRankI * 1.5; /* v7 退休不清除职级地位分 */
    if (fjS && /厅长|副市长|市长|部长|省长/.test(fjS.rankName || '')) status += 22;
    if (s.biz) status += (s.biz.stage || 0) * 7 + (s.biz.listed ? 16 : 0);
    if (s.partyInfo && (s.partyInfo.partyPos || -1) >= 0) status += Math.min(s.partyInfo.partyPos, 9) * 2;
    /* 路线专属权重：公务员看职级+廉政，军人看军衔+军功，创业看上市 */
    var milRankI = Math.max(s.job && s.job.cat === 'military' ? (s.job.rankI || 0) : 0, fjS && fjS.cat === 'military' ? (fjS.rankI || 0) : 0);
    if (milRankI || (v.milHonors || 0)) status += milRankI * 3.2 + Math.min(8, (v.milHonors || 0) * 1.6);
    if (v.milHighest) status += 4;
    if ((s.job && s.job.special === 'civil') || (fjS && fjS.cat === 'gov')) status -= Math.max(0, (s.st.corr || 0) - 15) * 0.35;
    status = U.clamp(status, 0, 100);
    var my = Math.max(marriageYears(s), v.maxMarriageYears || 0);
    var family = v.marriages === 0 && s.age >= 30 ? Math.min(68, 46 + Math.min(8, (s.age - 30) * 0.2) + U.clamp(((s.st.rep || 0) - 50) * 0.15, 0, 8) + Math.min(6, (v.retireActs || 0) * 0.75)) : 13; /* v10 单身贵族路径:社会联结计入家庭维 */
    if (s.marriage) family += (s.marriage.rel || 50) * 0.42 + Math.min(24, my * 0.5);
    else if (v.widowed > 0 && my >= 15) family += 30 + Math.min(14, my * 0.3);
    else if (v.marriages > 0) family += 10;
    family += Math.min(18, (s.children || []).length * 6);
    if (s.children && s.children.length) family += avgBond(s) * 0.14;
    family += Math.min(6, (v.grandchildren || 0) * 2);
    family -= Math.min(12, (v.divorces || 0) * 4);
    family = U.clamp(family, 0, 100);
    var health = U.clamp((s.age - 52) * 2.1, 0, 72) + (s.st.hp || 0) * 0.28 -
      Math.min(10, (v.diseases || []).filter(function (d) { return d.sev >= 3; }).length * 3);
    health = U.clamp(health, 0, 100);
    var rep = U.clamp((s.st.rep || 0) * 0.92 - Math.max(0, (s.st.corr || 0) - 10) * 0.25, 0, 95); /* v7 声誉维度可达上限 */
    var happy = 35 + /* v10 幸福基础对冲财富尾部校准,保持整体上调基调 */ (s.st.hp || 50) * 0.13 - (s.st.stress || 0) * 0.19;
    if (s.marriage) happy += ((s.marriage.rel || 50) - 50) * 0.30 + Math.min(8, my * 0.2);
    else if (v.widowed > 0 && my >= 20) happy += 7;
    else if (v.marriages === 0) happy += 10 + ((s.st.stress || 0) < 50 ? 2 : 0); /* v10 未婚自在 */
    if (s.children && s.children.length) happy += (avgBond(s) - 58) * 0.2 + Math.min(6, s.children.length * 2);
    happy += Math.min(11, Math.max(0, wealth) * 0.13);
    happy += (s.st.rep || 0) * 0.05;
    happy += Math.min(8, (v.retireActs || 0) * 0.9);
    happy -= Math.min(9, (v.divorces || 0) * 3);
    happy -= Math.min(8, (v.diseases || []).filter(function (d) { return d.sev >= 2; }).length * 2);
    if (v.will && v.will.donate >= 20) happy += 4;
    if (v.memoir >= 3) happy += 3;
    happy = U.clamp(Math.round(happy), 3, 92);
    var score = Math.round(wealth * 0.18 + status * 0.17 + family * 0.20 + health * 0.13 + rep * 0.12 + happy * 0.20);
    var dimArr = [wealth, status, family, health, rep, happy];
    var excellent = dimArr.filter(function (d) { return d >= 80; }).length;
    if (excellent >= 3) score += (excellent - 2) * 2; /* v7 多维卓越加成,传奇可达但稀有 */
    score = U.clamp(score, 0, 100);
    var title;
    if (score >= 83) title = '传奇人生'; /* v9 称号门槛整体下移一档 */
    else if (wealth >= 82 && happy < 48) title = '富贵孤独';
    else if (happy >= 88 && family >= 80 && score >= 72) title = '幸福圆满';
    else if (rep >= 84 && score >= 68) title = '德高望重';
    else if (score >= 78) title = '功成名就';
    else if (v.marriages === 0 && s.age >= 50 && happy >= 68 && score >= 62) title = '单身贵族'; /* v10 */
    else if (score >= 70) title = '小有成就';
    else if (score >= 60) title = '安稳一生';
    else if (v.marriages === 0 && happy >= 72 && score >= 55) title = '自在人生'; /* v10 */
    else if (score >= 47) title = '平凡岁月';
    else title = '风雨飘摇';
    return {
      score: score, title: title, happiness: happy, netWorth: nw,
      dims: {
        wealth: Math.round(wealth), status: Math.round(status), family: Math.round(family),
        health: Math.round(health), rep: Math.round(rep), happiness: happy
      }
    };
  };

  /* 墓志铭：出身 × 路线 × 家庭 × 高光/遗憾 模板组合，按姓名哈希选句式 */
  G.epitaph = function (s, sc) {
    var v = ensureV4(s);
    sc = sc || G.lifeScore(s);
    var hash = 0, str = s.name + s.age + (s.born ? s.born.y : 0);
    for (var i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    var place = s.loc ? (s.loc.county || s.loc.city || '') : '';
    var origin = (s.fam && s.fam.structKey === 'orphan') ? '从福利院走出来'
      : (s.fam && /贫困|打工/.test(s.fam.clsName || '')) ? '生于清贫之家'
      : place ? ('生于' + place) : '生于寻常人家';
    var route;
    var milTxt = v.milYears >= 2 ? ('曾服役' + v.milYears + '年' + (v.milHighest ? '，最高军衔' + v.milHighest : '')) : '';
    if (v.maxPosI >= 9) route = '历经宦海沉浮，最终位极人臣，担任国务院总理治国理政';
    else if (v.maxPosI >= 8) route = '一步步走进中南海，成为党和国家领导人';
    else if (v.maxMilRankI >= 9) route = '戎马一生，晋升上将，位列军委副主席';
    else if (s.biz && s.biz.listed) route = '白手创办' + s.biz.typeName + '并成功上市';
    else if (s.biz) route = '经营' + s.biz.typeName + '大半生';
    else if ((s.job && s.job.special === 'civil') || ((s.retireJob || s.lastJob) && (s.retireJob || s.lastJob).cat === 'gov'))
      route = (milTxt ? milTxt + '，转业后' : '') + '在体制内一步步走到' + ((s.job && s.job.rankName) || ((s.retireJob || s.lastJob) && (s.retireJob || s.lastJob).rankName) || '退休'); /* v10 */
    else if (s.job && s.job.cat === 'military') route = milTxt + '，以' + s.job.rankName + '退役';
    else if (milTxt && (s.retireJob || s.lastJob)) route = milTxt + '，退役后以' + (s.retireJob || s.lastJob).rankName + '退休';
    else if (s.job) route = '以' + (s.job.rankName || s.job.name) + '为业';
    else if (s.retireJob) route = '以' + s.retireJob.rankName + '退休';
    else if (s.lastJob) route = '曾任' + s.lastJob.rankName; /* v10 */
    else if (G.eduRank && G.eduRank(s) >= 5) route = '读书改变了命运';
    else route = '靠双手过日子';
    var famTxt;
    var my = Math.max(marriageYears(s), v.maxMarriageYears || 0);
    var spouseName = longestSpouseOf(s);
    if (my >= 50 && spouseName) famTxt = '与' + spouseName + '金婚相守' + my + '年';
    else if (my >= 25 && spouseName) famTxt = '与' + spouseName + '相伴' + my + '年';
    else if (s.marriage) famTxt = '与' + s.marriage.name + '相伴到老';
    else if (v.widowed > 0 && spouseName) famTxt = '送别' + spouseName + '后独自走完余生';
    else if (v.marriages >= 3) famTxt = '经历了' + v.marriages + '段婚姻';
    else if (v.marriages === 0) famTxt = '一生未婚，自在随心';
    else famTxt = '把日子过成了自己的样子';
    var kids = (s.children || []).length;
    if (kids) famTxt += '，养育' + kids + '名子女' + (v.grandchildren ? '，含饴弄孙' : '');
    var tail;
    var tailPool = [];
    if (v.will && v.will.donate >= 20) tailPool.push('身后将一部分家产捐给了社会，遗爱人间', '把大半家产留给了公益事业', '散尽家财，只留清名', '临终前把积蓄捐给了家乡的学校', '钱财散尽，福泽留给了陌生人');
    if (v.memoir >= 3) tailPool.push('晚年写下回忆录，把这一生留给了后人', '把一生写成了厚厚一本回忆录', '回忆录里没有豪言壮语，只有柴米油盐的真');
    var PRON = s.gender === '女' ? '她' : '他'; /* v7 代词与性别一致 */
    if (v.maxPosI >= 9) tailPool.push('国事操劳一生，史书自有评说', '站在权力之巅，仍惦记着寻常百姓的饭碗');
    if (v.maxMilRankI >= 9) tailPool.push('将星闪耀，是共和国的脊梁', '一生戎装，护国安宁');
    if (milTxt) tailPool.push('军装虽脱，军人的骨气带了一辈子', '战友们年年来看' + PRON + '，军旅是' + PRON + '最硬的底色', '号声远去，站姿一辈子没塌');
    if ((s.children || []).some(function (c) { return c.adult && c.adult.score >= 75; })) tailPool.push('子女成才，是' + PRON + '这辈子最大的作品', '看着孩子们一个个有了出息，' + PRON + '走得很安心');
    if (s.v6 && s.v6.challengeDone) tailPool.push('立下的目标，一个一个都实现了', '这一生，是自己选的路，也走到了底');
    if (s.v6 && (s.v6.npcs || []).some(function (n) { return n.rel >= 80; })) tailPool.push('朋友遍天下，葬礼上来了很多人', '人缘极好，街坊邻里都念' + PRON + '的好');
    if (tailPool.length) tail = tailPool[hash % tailPool.length];
    else if (false) tail = '';
    else if (sc.dims.wealth >= 82 && sc.happiness < 48) tail = '家财万贯，却难买一夜安眠';
    else if (sc.happiness >= 80) tail = ['没什么惊天动地，却把幸福过满了', '日子过得踏实，心里装满了人间烟火', '不求轰轰烈烈，只求岁岁安稳', '笑声比眼泪多，这辈子值了', '粗茶淡饭里，藏着最深的福气', '把平凡的日子，过成了诗'][hash % 6];
    else if ((s.honors || []).length >= 5) tail = '荣誉墙上，挂满了这一生的勋章';
    else if (s.age >= 95) tail = '跨越近一个世纪，见证了时代变迁';
    else if (v.divorces >= 2) tail = '情路多舛，终究与自己和解';
    else if (s.flags && s.flags.bizFail) tail = '创业折戟，却从未向命运低头';
    else tail = ['平平淡淡，才是这一生最真的注脚', '来过，爱过，努力过', '人生如寄，且行且珍惜', '山水一程，三生有幸', '愿来世还做寻常人'][hash % 5];
    var forms = [
      origin + '，' + route + '；' + famTxt + '。' + tail + '。',
      '这一生，' + route + '，' + famTxt + '——' + tail + '。',
      origin + '的' + s.name + '，' + famTxt + '；' + route + '，' + tail + '。',
      route + '，' + famTxt + '。回望' + s.age + '年，' + tail + '。'
    ];
    return forms[hash % forms.length];
  };

  /* ---------------- 属性效果 ---------------- */
  function applyFx(s, fx) {
    if (!fx) return;
    var a = s.attrs, st = s.st;
    if (fx.int) a.int = U.clamp(a.int + fx.int, 1, 100);
    if (fx.con) a.con = U.clamp(a.con + fx.con, 1, 100);
    if (fx.cha) a.cha = U.clamp(a.cha + fx.cha, 1, 100);
    if (fx.eq) a.eq = U.clamp(a.eq + fx.eq, 1, 100);
    if (fx.mor) a.mor = U.clamp(a.mor + fx.mor, 0, 100);
    if (fx.luck) a.luck = U.clamp(a.luck + fx.luck, 0, 100);
    if (fx.hp) st.hp = U.clamp(st.hp + fx.hp, 0, 100);
    if (fx.stress) st.stress = U.clamp(st.stress + fx.stress, 0, 100);
    if (fx.money) st.money = U.finite(st.money, 0) + U.finite(fx.money, 0); /* v13 金额兜底,防NaN毒化全账 */
    if (fx.rep) st.rep = U.clamp(st.rep + fx.rep, -50, 100);
    if (fx.corr) st.corr = U.clamp(st.corr + fx.corr, 0, 100);
    if (fx.credit) s.edu.credits = Math.max(0, s.edu.credits + fx.credit);
    if (fx.rel && s.marriage) s.marriage.rel = U.clamp(s.marriage.rel + fx.rel, 0, 100);
    if (fx.honor) {
      if (!Array.isArray(s.honors)) s.honors = [];
      if (!s.honors.some(function (h) { return h && h.name === fx.honor; })) s.honors.push({ name: fx.honor, year: s.date.y, age: s.age });
    }
    if (fx.flag) for (var k in fx.flag) s.flags[k] = fx.flag[k];
    if (fx.log) addLog(s, 'event', fx.log);
  }
  G.applyFx = applyFx;

  /* 数值变化文案：选项/事件结算后写进日志，让玩家看见收益与代价 */
  var FX_CN = { int: '智力', con: '体质', cha: '魅力', eq: '情商', mor: '品德', luck: '运气',
    hp: '健康', stress: '压力', rep: '声誉', corr: '廉政风险', credit: '学分', rel: '感情' };
  function fxText(fx) {
    if (!fx) return '';
    var parts = [];
    for (var k in FX_CN) {
      if (fx[k]) {
        var v = Math.round(fx[k] * 10) / 10;
        parts.push(FX_CN[k] + (v > 0 ? '+' : '') + v);
      }
    }
    if (fx.money) parts.push('现金' + (fx.money > 0 ? '+' : '-') + '¥' + U.money(Math.abs(fx.money)));
    return parts.length ? '【变化】' + parts.join('、') + '。' : '';
  }
  G.fxText = fxText;

  /* 地名拼接去重：直辖市省市同名只写一次（如北京市东城区，而非北京市北京市东城区） */
  G.placeName = function (prov, city, county) {
    var parts = [];
    [prov, city, county].forEach(function (x) {
      if (x && parts.indexOf(x) < 0) parts.push(x);
    });
    return parts.join('');
  };
  G.locName = function (s) {
    if (!s || !s.loc) return '';
    return G.placeName(s.loc.prov || s.loc.province, s.loc.city, s.loc.county);
  };

  /* ---------------- 初始金融账户 ---------------- */
  function newFinance() {
    var f = { loans: [], stocks: {}, mkt: {}, mktChg: {}, houses: [], cars: [], loanSeq: 1, houseSeq: 1, carSeq: 1, consumed: {}, consumeLast: {} };
    G.STOCKS.forEach(function (st) { f.mkt[st.code] = st.price; f.mktChg[st.code] = 0; });
    return f;
  }

  function newSocial() {
    return { pension: 0, medical: 0, unemployment: 0, fund: 0, months: 0, totalTax: 0, lastPay: null };
  }

  /* ---------------- 新建人生 ---------------- */
  G.BIRTH_YEARS = [1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010];

  G.randomOrigin = function () {
    var prov = U.pick(G.REGIONS);
    var city = U.pick(prov.cities);
    var county = U.pick(city.counties);
    return { province: prov.name, city: city.name, county: county };
  };

  G.newGame = function (cfg) {
    cfg = cfg || {};
    var clsKey = cfg.clsKey;
    var cls;
    if (clsKey) cls = G.FAMILY_CLASSES.filter(function (c) { return c.key === clsKey; })[0];
    if (!cls) cls = weighted(G.FAMILY_CLASSES);

    var structKey = cfg.structKey;
    var struct;
    if (structKey) struct = G.FAMILY_STRUCTS.filter(function (c) { return c.key === structKey; })[0];
    if (!struct) struct = weighted(G.FAMILY_STRUCTS);

    var org = cfg.province ? {
      province: cfg.province, city: cfg.city,
      county: cfg.county || (G.getCounties(cfg.province, cfg.city)[0] || cfg.city)
    } : G.randomOrigin();

    var tier = G.cityTier(org.province, org.city);
    var gender = cfg.gender || (U.chance(0.51) ? '男' : '女');
    var surname = cfg.surname || U.pick(G.SURNAMES);
    var name = cfg.name || G.randomName(gender, surname);
    if (!cfg.surname && cfg.name) surname = cfg.name.charAt(0);

    var by = cfg.birthYear || U.pick(G.BIRTH_YEARS);
    var bm = U.int(1, 12);
    var bd = U.int(1, dim(by, bm));

    var wealth = U.rand(cls.wealth[0], cls.wealth[1]) * 10000 * struct.moneyMul;
    var income = U.rand(cls.income[0], cls.income[1]) * 10000 * struct.moneyMul;

    var attrs = {};
    if (cfg.baseAttrs && typeof cfg.baseAttrs === 'object') {
      /* 开局已随机生成基础属性，直接采用（与设置页显示一致） */
      ['int', 'con', 'cha', 'eq', 'mor', 'luck'].forEach(function (k) {
        attrs[k] = U.clamp(Math.round(cfg.baseAttrs[k] != null ? cfg.baseAttrs[k] : 20), 1, 100);
      });
    } else {
      attrs = { int: 20, con: 20, cha: 18, eq: 18, mor: 22, luck: 20 };
      ['int', 'con', 'cha', 'eq', 'mor', 'luck'].forEach(function (k) {
        attrs[k] += (cls.base[k] || 0) + (struct.fx[k] || 0) + U.rand(-3, 3);
        attrs[k] = U.clamp(Math.round(attrs[k]), 1, 100);
      });
    }
    /* 随机生成基础属性后，再提供 30 点自主加点（可分配到任意属性） */
    if (cfg.attrBonus && typeof cfg.attrBonus === 'object') {
      var usedBonus = 0, bonusMap = {};
      ['int', 'con', 'cha', 'eq', 'mor', 'luck'].forEach(function (k) {
        var b = Math.max(0, Math.min(30, Math.round(cfg.attrBonus[k] || 0)));
        bonusMap[k] = b; usedBonus += b;
      });
      var over = Math.max(0, usedBonus - 30);
      ['luck', 'mor', 'cha', 'con', 'eq', 'int'].forEach(function (k) {
        if (over <= 0) return;
        var take = Math.min(bonusMap[k], over);
        bonusMap[k] -= take; over -= take;
      });
      ['int', 'con', 'cha', 'eq', 'mor', 'luck'].forEach(function (k) {
        attrs[k] = U.clamp(attrs[k] + bonusMap[k], 1, 100);
      });
    }

    var partyPowers = {};
    G.PARTIES.forEach(function (p) { partyPowers[p.k] = p.power; });

    var s = {
      v: 2,
      name: name, surname: surname, given: name.slice(surname.length), gender: gender,
      born: { y: by, m: bm, d: bd },
      date: { y: by, m: bm, d: bd },
      age: 0,
      phase: 'infant',
      loc: { prov: org.province, city: org.city, county: org.county, tier: tier },
      fam: {
        clsKey: cls.key, clsName: cls.name, structKey: struct.key, structName: struct.name,
        wealth: wealth, income: income, estateLeft: wealth,
        father: { name: G.randomName('男', surname), job: G.pickParentJob(cls, 'father'), alive: true, hp: U.int(70, 95) },
        mother: { name: G.randomName('女', U.pick(G.SURNAMES)), job: G.pickParentJob(cls, 'mother'), alive: true, hp: U.int(70, 95) },
        siblings: []
      },
      attrs: attrs,
      st: { hp: 100, stress: 5, money: 0, rep: 0, corr: 0, credit: 0, gpa: 0, energy: 100 },
      edu: {
        stage: 'none', level: '无', school: '', tier: 0, track: '', trackName: '',
        major: '', majorCat: '', uni: '', uniTier: 0, degree: '无',
        credits: 0, failCount: 0, semIndex: 0, totalSem: 0, semesterLog: [],
        enrollYear: 0, gradYear: 0, thesis: false, schoolHistory: [], diplomas: []
      },
      certs: [],
      job: null,
      jobHistory: [],
      assets: { house: 0, car: 0, saving: 0 },
      finance: newFinance(),
      social: newSocial(),
      biz: null,
      unemployment: null,
      selfStudy: null,
      partner: null,
      marriage: null,
      children: [],
      partyInfo: { party: '群众', joinedYear: 0, branch: null, role: '', branchScore: 0, support: 0, activities: 0, lastActivityYear: 0, lastLobbyYear: 0 },
      politics: { powers: partyPowers, coups: 0, history: [] },
      affair: null,
      generation: cfg.generation || 1,
      ancestors: [],
      honors: [],
      log: [],
      timeline: [],
      pending: null,
      dead: false,
      flags: {},
      eventSeen: {},
      stat: { days: 0, yearsWorked: 0, jobsChanged: 0, promotions: 0, exams: 0, examPass: 0 }
    };
    ensurePartyData(s);
    ensureV4(s).startWealth = Math.round(wealth);

    if (struct.key === 'single') {
      var gone = U.chance(0.5) ? 'father' : 'mother';
      s.fam[gone].alive = false;
      s.fam[gone].job = '已故';
      s.fam.missing = gone;
    }
    if (struct.key === 'orphan') {
      s.fam.father = null; s.fam.mother = null;
      s.fam.institution = org.county + '社会福利院';
      s.fam.wealth = 0; s.fam.income = 0; s.fam.estateLeft = 0;
    }
    if (struct.key === 'both' && U.chance(0.35)) {
      var n = U.chance(0.7) ? 1 : 2;
      for (var i = 0; i < n; i++) {
        var g = U.chance(0.5) ? '男' : '女';
        var usedNames = [s.name, s.fam.father.name, s.fam.mother.name].concat(s.fam.siblings.map(function (x) { return x.name; }));
        var sibName = G.randomName(g, surname), sibTry = 0;
        while (usedNames.indexOf(sibName) >= 0 && sibTry++ < 40) sibName = G.randomName(g, surname);
        s.fam.siblings.push({ name: sibName, gender: g, age: U.int(0, 8) });
      }
    }

    addLog(s, 'family', '你在' + G.placeName(org.province, org.city, org.county) + '出生，' +
      (struct.key === 'orphan' ? '被送到' + s.fam.institution + '。' : '出生在' + cls.name + '（' + struct.name + '）。'), true);
    addLog(s, 'family', '父亲' + (s.fam.father ? s.fam.father.name + '，' + s.fam.father.job : '不详') +
      '；母亲' + (s.fam.mother ? s.fam.mother.name + '，' + s.fam.mother.job : '不详') + '。');

    var L0 = ensureLife(s);
    L0.guide.seen = true;
    if (cfg && cfg.quick) L0.guide.quick = true;
    addLog(s, 'event', '【新手引导】首局目标路径：推进时间长大 → 6岁选兴趣/9岁友谊/12岁青春期/15岁志愿 → 中考高考大学（社团·室友·GPA·实习）→ 工作/考公/入伍/创业并定年度目标 → 恋爱结婚 → 传承规划。游戏每推进一次自动存档（独立自动槽，不覆盖手动档），关页不丢局。', true);
    G.state = s;
    return s;
  };

  /* ---------------- 存档迁移（保证旧存档可读） ---------------- */
  G.migrate = function (s) {
    if (!s) return s;
    sanitizeSave(s); /* 嵌套损坏/NaN/类型错先清洗,不崩不软锁 */
    s.v = 2;
    if (!s.flags) s.flags = {};
    if (!s.eventSeen) s.eventSeen = {};
    if (!s.partner) s.partner = null;
    if (!s.biz) s.biz = null;
    if (!s.social) s.social = newSocial();
    ['pension', 'medical', 'unemployment', 'fund', 'months', 'totalTax'].forEach(function (k) { if (typeof s.social[k] !== 'number') s.social[k] = 0; });
    if (typeof s.social.lastPay === 'undefined') s.social.lastPay = null;
    if (s.fam && typeof s.fam.estateLeft !== 'number') s.fam.estateLeft = Math.max(0, s.fam.wealth || 0);
    if (s.biz) {
      if (!s.biz.employees) s.biz.employees = [];
      if (!s.biz.seq) s.biz.seq = 1;
      if (typeof s.biz.listed === 'undefined') s.biz.listed = false;
      if (!s.biz.board) s.biz.board = '';
      if (!s.biz.lastOps) s.biz.lastOps = {};
      if (typeof s.biz.brand !== 'number') s.biz.brand = 0;
      if (typeof s.biz.tech !== 'number') s.biz.tech = 0;
      if (typeof s.biz.marginBonus !== 'number') s.biz.marginBonus = 0;
      if (typeof s.biz.growthBoost !== 'number') s.biz.growthBoost = 0;
    }
    if (!s.honors) s.honors = [];
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.children)) s.children = [];
    if (!Array.isArray(s.timeline)) s.timeline = [];
    if (!s.partyInfo) s.partyInfo = { party: '群众', joinedYear: 0, branch: null, role: '', branchScore: 0, support: 0, activities: 0, lastActivityYear: 0, lastLobbyYear: 0 };
    if (!s.partyInfo.party) s.partyInfo.party = '群众';
    if (typeof s.partyInfo.branchScore !== 'number') s.partyInfo.branchScore = 0;
    if (typeof s.partyInfo.support !== 'number') s.partyInfo.support = Math.min(40, Math.round((s.partyInfo.branchScore || 0) / 2));
    if (typeof s.partyInfo.lastLobbyYear !== 'number') s.partyInfo.lastLobbyYear = 0;
    if (!s.politics) {
      var pw = {};
      G.PARTIES.forEach(function (p) { pw[p.k] = p.power; });
      s.politics = { powers: pw, coups: 0, history: [] };
    }
    if (!s.politics.powers) { s.politics.powers = {}; G.PARTIES.forEach(function (p) { s.politics.powers[p.k] = p.power; }); }
    if (typeof s.affair === 'undefined') s.affair = null;
    if (!s.generation) s.generation = 1;
    if (!s.ancestors) s.ancestors = [];
    if (s.children) s.children.forEach(function (c) {
      if (typeof c.talentScore !== 'number') c.talentScore = c.talent || 60;
      if (!c.talentKey) c.talentKey = U.pick(G.CHILD_TALENTS).k;
      if (typeof c.talentLv !== 'number') c.talentLv = 0;
      if (typeof c.bond !== 'number') c.bond = 65;
      if (!c.milestones) c.milestones = {};
    });
    if (s.job && s.job.cat === 'military' && !s.job.milTrack) s.job.milTrack = 'cmd';
    if (!s.jobHistory) s.jobHistory = [];
    if (!s.stat) s.stat = { days: 0, yearsWorked: 0, jobsChanged: 0, promotions: 0, exams: 0, examPass: 0 };
    if (!s.attrs) s.attrs = { int: 20, con: 20, cha: 18, eq: 18, mor: 22, luck: 20 };
    if (!s.finance) s.finance = newFinance();
    var f = s.finance;
    if (!f.loans) f.loans = [];
    if (!f.stocks) f.stocks = {};
    if (!f.mkt) f.mkt = {};
    if (!f.mktChg) f.mktChg = {};
    if (!f.houses) f.houses = [];
    if (!f.cars) f.cars = [];
    if (!f.loanSeq) f.loanSeq = 1;
    if (!f.houseSeq) f.houseSeq = 1;
    if (!f.carSeq) f.carSeq = 1;
    if (!f.consumed || typeof f.consumed !== 'object' || Array.isArray(f.consumed)) f.consumed = {};
    if (!f.consumeLast || typeof f.consumeLast !== 'object' || Array.isArray(f.consumeLast)) f.consumeLast = {};
    G.STOCKS.forEach(function (st) {
      if (typeof f.mkt[st.code] !== 'number') f.mkt[st.code] = st.price;
      if (typeof f.mktChg[st.code] !== 'number') f.mktChg[st.code] = 0;
    });
    /* 旧存档买房标记 → 生成房产按揭 */
    if (s.flags && s.flags.house && !f.houses.length) {
      f.houses.push({ id: 'H' + (f.houseSeq++), name: s.loc.city + '住房', city: s.loc.city, tier: s.loc.tier || 3, area: 100, buyPrice: 1000000, value: 1000000, buyYear: (s.date ? s.date.y : 2020), rented: false, loanId: null });
      f.loans.push({ id: 'L' + (f.loanSeq++), type: 'house', name: '旧存档住房按揭', rate: 0.049, principal: 700000, balance: 600000, monthly: 7000, monthsLeft: 300, totalMonths: 360, year: (s.date ? s.date.y : 2020) });
    }
    /* 旧版公务员职业对象 → 新版职级职务结构 */
    if (s.job && s.job.special === 'civil' && typeof s.job.lv !== 'number') {
      var old = s.job.rankI || 0;
      s.job.orgLevel = s.job.orgLevel || 2;
      s.job.tier = s.loc ? s.loc.tier : 3;
      s.job.orgType = s.job.orgType || 'gov';
      s.job.orgTypeName = s.job.orgTypeName || '政府机关';
      s.job.concurrent = s.job.concurrent || [];
      s.job.posI = -1; s.job.posMonths = 0;
      s.job.rankI = U.clamp(Math.round(old * 0.75), 0, 11);
      s.job.rankTitle = G.CIVIL_RANKS[s.job.rankI].n;
      s.job.lv = U.clamp(G.CIVIL_RANKS[s.job.rankI].lvMax, G.CIVIL_RANKS[s.job.rankI].lvMin, G.CIVIL_RANKS[s.job.rankI].lvMax);
      s.job.posTitle = '';
      refreshCivilJob(s.job, s.loc ? s.loc.tier : 3);
    }
    /* v14 旧存档公务员职务/单位/级别/兼任自动校正（不清档、不改其他状态） */
    if (s.job && s.job.special === 'civil' && typeof s.job.lv === 'number') {
      if (typeof s.job.tier !== 'number') s.job.tier = s.loc ? s.loc.tier : 3;
      refreshCivilJob(s.job);
    }
    if (s.job && typeof s.job.track === 'undefined') {
      var def = G.CAREERS[s.job.id];
      s.job.track = def && def.tracks ? U.pick(def.tracks) : (G.CAREER_TRACKS && G.CAREER_TRACKS[s.job.id] ? U.pick(G.CAREER_TRACKS[s.job.id]) : '');
    }
    if (s.job && typeof s.job.insured === 'undefined') {
      var jdef = G.CAREERS[s.job.id];
      s.job.insured = s.job.special === 'biz' ? false : !!(jdef && jdef.cat !== 'free');
    }
    if (s.job && s.job.special === 'officer' && s.job.ladder && !s.job.ladder[0].post) s.job.ladder = G.MILITARY.officer;
    if (typeof s.marriage === 'object' && s.marriage && !s.marriage.province) { s.marriage.province = s.loc.prov; s.marriage.bridePrice = s.marriage.bridePrice || 0; }
    if (s.edu && s.edu.degree === '专科') s.edu.degree = '大专';
    if (s.edu) {
      if (!s.edu.diplomas) s.edu.diplomas = [];
      if (!s.edu.diplomas.length && G.eduRank(s) >= 4 && s.edu.gradYear) {
        s.edu.diplomas.push({
          name: (s.edu.degree || '大专') + '毕业证书', level: s.edu.degree || '大专', year: s.edu.gradYear,
          age: s.date ? Math.max(18, s.date.y - (s.born ? s.born.y : s.date.y - 22)) : 22,
          school: s.edu.uni || s.edu.school || '', major: s.edu.major || '', type: '全日制', note: '旧存档补录'
        });
      }
    }
    if (!('selfStudy' in s)) s.selfStudy = null;
    if (!('unemployment' in s)) {
      if (s.edu && G.eduRank(s) >= 4 && s.edu.thesis && s.edu.gradYear) {
        s.unemployment = { gradYear: s.edu.gradYear, applied: false, yearsLeft: 3, paidYears: 0, total: 0, lastPaidYear: 0, stopped: false, everEmployed: false };
      } else s.unemployment = null;
    }
    ensurePartyData(s);
    ensureV4(s);
    ensureLife(s); /* 批次3新系统状态补默认，旧存档兼容 */
    if (s.marriage && typeof s.marriage.age !== 'number') s.marriage.age = s.age || 30;
    /* v17 旧存档学业卡死校正：如26岁仍高中/中专在校，读入自动毕业进职场，
       在校巨额负现金核销、压力封顶，不清档；未超硬上限但毕业出路丢失则重开选择 */
    /* 旧存档校正:军校学员误入普通大学阶段时恢复军籍状态,不再扣学费 */
    if (s.job && s.job.cat === 'military' && s.job.cadetUntilYear && s.date && s.date.y < s.job.cadetUntilYear) {
      s.phase = 'work'; if (s.edu) { s.edu.stage = 'none'; s.edu.isUpgrade = false; }
    }
    if (G.checkEduStageGuard) G.checkEduStageGuard(s, { fromSave: true });
    return s;
  };

  /* ---------------- 学历/证书查询 ---------------- */
  G.EDU_RANK = { '无': 0, '小学': 1, '初中': 2, '高中': 3, '中专': 3, '技校': 3, '大专': 4, '专科': 4, '本科': 5, '硕士': 6, '博士': 7 };
  G.eduRank = function (s) { return G.EDU_RANK[s.edu.degree] || 0; };

  G.hasCert = function (s, name) {
    return s.certs.some(function (c) { return c.name === name; });
  };

  G.isHMT = function (s) { return !!(s && s.loc && /台湾|香港|澳门/.test(s.loc.prov || '')); }; /* v7 港澳台出生简化路径 */
  G.isMilitary = function (s) { return !!(s && s.job && s.job.cat === 'military'); };
  G.isCadet = function (s) { return !!(G.isMilitary(s) && s.job.cadetUntilYear && s.date && s.date.y < s.job.cadetUntilYear); };
  G.isStudent = function (s) {
    if (G.isMilitary(s)) return false; /* 现役军人/军校学员保留军籍,不是普通在校生 */
    return ['primary', 'junior', 'high', 'college', 'grad', 'vocational', 'tech', 'preschool', 'infant'].indexOf(s.phase) >= 0;
  };

  /* ---------------- 阶段 ---------------- */
  G.phaseName = function (s) {
    if (s.dead) return '已故';
    if (G.isCadet && G.isCadet(s)) return '军校学员';
    if (G.isMilitary && G.isMilitary(s)) return '现役军人';
    /* v17 中专/技校与高中共用 phase='high'，显示必须按 edu.stage 区分，
       不再出现「学历中专、阶段高中」 */
    if (s.phase === 'high' && s.edu) {
      if (s.edu.stage === 'vocational') return '中专';
      if (s.edu.stage === 'tech') return '技校';
      return '高中';
    }
    if (s.phase === 'grad' && s.edu && s.edu.stage === 'phd') return '博士研究生';
    var map = {
      infant: '婴幼儿', preschool: '幼儿园', primary: '小学', junior: '初中',
      high: '高中', college: '大学', grad: '研究生', vocational: '中专', tech: '技校', work: '职场',
      retired: '退休', dropout: '辍学打工'
    };
    return map[s.phase] || '人生';
  };

  /* ==========================================================
     v17 学业阶段年龄守卫：任何阶段都不能无限卡死
     根因：中专毕业选「参军」后入伍子流程可取消，取消后 phase 仍为
     high 且 gaokaoDone 已置位，毕业事件永不重触发；复读亦无上限。
     规则：小学≤13岁、初中≤16岁、高中/中专/技校正常18岁毕业、
     复读最多2次最晚20岁、21岁强制毕业；大学延期最多2次；
     硕士/博士延期最多2次并设年龄硬上限。超限强制毕业/结业进职场。
     ========================================================== */
  G.EDU_STAGE_LIMITS = {
    preschool: { maxAge: 7 }, primary: { maxAge: 14, maxYears: 8 },
    junior: { maxAge: 17, forceAge: 19, maxYears: 4 },
    high: { maxAge: 20, forceAge: 21, maxRepeat: 2 },
    college: { maxAge: 29, maxExtend: 2 },
    grad: { maxAge: 45, maxExtend: 2 }, phd: { maxAge: 50, maxExtend: 2 }
  };
  G.repeatCountOf = function (s) { return (s && s.flags && s.flags.repeatCount) || 0; };
  G.canRepeatGaokao = function (s) {
    return G.repeatCountOf(s) < G.EDU_STAGE_LIMITS.high.maxRepeat && s.age < G.EDU_STAGE_LIMITS.high.maxAge;
  };
  function basicDegreeOf(s) {
    if (s.edu.stage === 'vocational') return '中专';
    if (s.edu.stage === 'tech') return '技校';
    if (s.phase === 'junior') return '初中';
    if (s.phase === 'primary') return '小学';
    return '高中';
  }
  /* 强制毕业/结业进职场：旧卡死存档校正时在校巨额负现金由家庭承担核销、压力封顶 */
  function forceFinishEdu(s, reason) {
    var deg = (s.phase === 'college' || s.phase === 'grad') ? (s.edu.degree || '本科') : basicDegreeOf(s);
    var wasMoney = s.st.money;
    s.edu.degree = deg; s.edu.level = deg; s.edu.stage = 'none';
    s.edu.gradYear = s.date.y; s.phase = 'work';
    s.flags.gaokaoDone = true; s.flags.decided16 = true; s.flags.eduForceGraduated = true;
    if (s.age >= 18) s.flags.unemployedMonths = Math.max(s.flags.unemployedMonths || 0, 6);
    if (wasMoney < 0) s.st.money = 0;
    if (s.st.stress > 60) s.st.stress = 60;
    addLog(s, 'edu', '【学业阶段校正】' + reason + '你已按' + deg + '学历毕业/结业，进入职场阶段，可在「主动行动」按学历匹配找工作' +
      (wasMoney < 0 ? '；在校期间生活教育费用本应由家庭承担，个人账户负现金 ¥' + U.money(wasMoney) + ' 已核销清零' : '') + '。', true);
    return true;
  }
  G.forceFinishEdu = forceFinishEdu;
  /* 阶段守卫：推进时间与读档迁移时调用；有待处理弹窗时不覆盖弹窗 */
  G.checkEduStageGuard = function (s, opt) {
    if (!s || s.dead || s.pending || s.job || s.biz) return false;
    if (!G.isStudent(s)) return false;
    var dur = s.edu.stageStart ? s.date.y - s.edu.stageStart : 0;
    if (s.phase === 'infant' && s.age >= 4) { s.phase = 'preschool'; s.edu.level = '幼儿园'; return true; }
    if (s.phase === 'preschool' && s.age >= G.EDU_STAGE_LIMITS.preschool.maxAge) {
      s.phase = 'primary'; s.edu.stage = 'primary'; s.edu.level = '小学'; s.edu.degree = '小学';
      s.edu.stageStart = s.date.y - Math.max(0, s.age - 6); s.edu.tier = s.edu.tier || 2;
      if (!s.edu.school) s.edu.school = G.makeSchoolName('primary', s.loc.county, s.edu.tier);
      addLog(s, 'edu', '你进入小学读书。', true); return true;
    }
    if (s.phase === 'primary' && (s.age >= G.EDU_STAGE_LIMITS.primary.maxAge || dur >= G.EDU_STAGE_LIMITS.primary.maxYears)) {
      if (s.age >= 17) return forceFinishEdu(s, '小学阶段已超龄，');
      s.edu.stage = 'junior'; s.edu.level = '初中'; s.edu.degree = '初中';
      s.edu.school = G.makeSchoolName('junior', s.loc.county, s.edu.tier || 2);
      s.edu.stageStart = s.date.y - Math.max(0, Math.min(2, s.age - 12)); s.phase = 'junior';
      s.flags.zhongkaoStarted = false;
      addLog(s, 'edu', '小学毕业，你就读' + s.edu.school + '。', true); return true;
    }
    if (s.phase === 'junior') {
      if (s.age >= G.EDU_STAGE_LIMITS.junior.forceAge) return forceFinishEdu(s, '初中阶段已超龄，');
      if ((dur >= 3 && s.date.m >= 6) || s.age >= G.EDU_STAGE_LIMITS.junior.maxAge) {
        /* 中考只在6月7日触发一次的旧逻辑会漏触发：超期未考立即补考 */
        s.flags.zhongkaoStarted = true; startZhongkao(s); return true;
      }
      return false;
    }
    if (s.phase === 'high' || s.phase === 'vocational' || s.phase === 'tech') {
      if (s.phase !== 'high') s.phase = 'high';
      if (s.edu.stage === 'vocational') { s.edu.level = '中专'; if (G.eduRank(s) < 3) s.edu.degree = '中专'; }
      if (s.edu.stage === 'tech') { s.edu.level = '技校'; if (G.eduRank(s) < 3) s.edu.degree = '技校'; }
      if (s.age >= G.EDU_STAGE_LIMITS.high.forceAge) return forceFinishEdu(s, G.phaseName(s) + '阶段已超龄（' + s.age + '岁），');
      if (!s.flags.gaokaoDone && ((dur >= 3 && s.date.m >= 6) || s.age >= G.EDU_STAGE_LIMITS.high.maxAge)) {
        s.flags.gaokaoDone = true;
        if (s.edu.stage === 'vocational' || s.edu.stage === 'tech') vocationalGrad(s);
        else {
          if (s.edu.track !== '文科' && s.edu.track !== '理科') { s.edu.track = '理科'; s.edu.trackName = '理科'; }
          s.flags.gaokaoStarted = true; startGaokao(s);
        }
        return true;
      }
      if (s.flags.gaokaoDone && s.age >= 18) {
        /* 已毕业却仍在校且无弹窗 = 毕业出路被取消/覆盖丢失，立即重开出路选择 */
        if (s.edu.stage === 'vocational' || s.edu.stage === 'tech') { vocationalGrad(s); return true; }
        if (s.flags.gaokaoScore) { chooseUniversity(s, s.flags.gaokaoScore); return true; }
        return forceFinishEdu(s, '高中已毕业，');
      }
      return false;
    }
    if (s.phase === 'college' && s.age >= G.EDU_STAGE_LIMITS.college.maxAge && !s.edu.isUpgrade) {
      return forceFinishEdu(s, '大学阶段已超龄（' + s.age + '岁），');
    }
    /* 专升本在读豁免超龄守卫：29岁以上入学也允许读满2年拿到本科，不辞职后被踢回 */
    if (s.phase === 'college' && s.edu.isUpgrade) return false;
    if (s.phase === 'grad') {
      var cap = s.edu.stage === 'phd' ? G.EDU_STAGE_LIMITS.phd.maxAge : G.EDU_STAGE_LIMITS.grad.maxAge;
      if (s.age >= cap) return forceFinishEdu(s, '研究生阶段已超龄（' + s.age + '岁），');
    }
    return false;
  };

  /* ---------------- 考试（弹窗） ---------------- */
  /* 批次5 考试难度真实化：取消全局放水（旧版及格线统一下调1/3、升学虚拟加题），
     通过线即真实正确率门槛；智力与备考积累以能力折算小幅加成（封顶±），
     答对1题过线/随机猜过关不再可能，全对仍大概率通过。 */
  G.EXAM_EASE = 0;
  G.easedPass = function (p) { return p || 0; };
  G.examRatio = function (ratio) { return U.clamp(ratio, 0, 1); };
  /* 能力折算：智力高于55加分、低于扣分，备考积累另加；总加成封顶+0.12 */
  G.examAbilityBonus = function (s, prepBonus) {
    var b = ((s.attrs && s.attrs.int) || 55) - 55;
    return U.clamp(b / 450, -0.05, 0.08) + U.clamp(prepBonus || 0, 0, 0.06);
  };

  /* opt: {title, eyebrow, desc, cat, count, pass, questions, reward, onDone} */
  function beginQuiz(s, opt) {
    var qs = opt.questions || G.questions(opt.cat, opt.count || 3);
    var rawPass = typeof opt.pass === 'number' ? opt.pass : 0.6;
    s.pending = {
      kind: 'quiz',
      title: opt.title || '考试',
      eyebrow: opt.eyebrow || '考 试',
      desc: opt.desc || '',
      questions: qs,
      pass: rawPass > 0 ? rawPass : 0,
      abilityBonus: opt.abilityBonus || 0,
      reward: opt.reward || '',
      onDone: opt.onDone,
      cancellable: !!opt.cancellable,
      cancelLabel: opt.cancelLabel || '放弃考试',
      onCancel: opt.onCancel || null
    };
    return s.pending;
  }
  G.beginQuiz = beginQuiz;

  G.gradeQuiz = function (s, answers) {
    var p = s.pending;
    if (!p || p.kind !== 'quiz') return null;
    var right = 0;
    p.questions.forEach(function (q, i) { if (answers[i] === q.a) right++; });
    var ratio = right / p.questions.length;
    var effRatio = U.clamp(ratio + (p.abilityBonus || 0), 0, 1); /* 智力/备考折算 */
    var ok = effRatio >= p.pass;
    s.stat.exams++;
    if (ok) s.stat.examPass++;
    var res = { right: right, total: p.questions.length, ratio: ratio, effRatio: effRatio, ok: ok };
    var cb = p.onDone;
    s.pending = null;
    if (cb) cb(res);
    return res;
  };

  /* ---------------- 选择（弹窗） ---------------- */
  function beginChoice(s, opt) {
    s.pending = {
      kind: 'choice',
      title: opt.title,
      eyebrow: opt.eyebrow || '抉 择',
      desc: opt.desc || '',
      options: opt.options,
      onPick: opt.onPick,
      cancellable: !!opt.cancellable,
      cancelLabel: opt.cancelLabel || '取消',
      onCancel: opt.onCancel || null,
      logTag: opt.logTag || null
    };
    return s.pending;
  }
  G.beginChoice = beginChoice;

  /* v13 玩家主动打开的选择弹窗可取消：只关弹窗，不结算选项、不改状态 */
  G.cancelPending = function () {
    var s = G.state, p = s && s.pending;
    if (!p || !p.cancellable) return false;
    s.pending = null;
    if (typeof p.onCancel === 'function') p.onCancel();
    return true;
  };

  /* 随机事件额外属性成长：每次随机事件都可能提升各项属性 */
  var ATTR_CN = { int: '智力', con: '体质', cha: '魅力', eq: '情商', mor: '品德', luck: '运气' };
  function randomEventAttrBoost(s) {
    var v = ensureV4(s);
    if (v.boostYear !== s.date.y) { v.boostYear = s.date.y; v.boostCountYear = 0; }
    if (v.boostCountYear >= 4) return ''; /* 每年至多4次,按天推进刷事件不再多拿属性 */
    v.boostCountYear++;
    var keys = ['int', 'con', 'cha', 'eq', 'mor', 'luck'];
    var k = U.pick(keys);
    var g = Math.round(U.rand(0.6, 1.6) * 10) / 10;
    s.attrs[k] = U.clamp((s.attrs[k] || 0) + g, 1, 100);
    return '【随机成长】' + ATTR_CN[k] + ' +' + g + '。';
  }

  /* 选项花费:显式 cost + fx.money 负值,统一口径供付费门/UI禁用/autoPlay共用 */
  function paidOptionNeed(opt) {
    if (!opt) return 0;
    return Math.max(0, U.finite(opt.cost, 0)) + Math.max(0, -U.finite(opt.fx && opt.fx.money, 0));
  }
  G.paidOptionNeed = paidOptionNeed;
  /* 选项是否应禁用及原因:不合资格(disabled)或现金不足且有替代/可取消时禁用并说明;
     无替代且不可取消的付费项不禁用(走负债提示),避免弹窗无出路。 */
  function optionBlock(s, p, opt, options) {
    if (!opt) return { blocked: false, need: 0, reason: '' };
    if (opt.disabled) return { blocked: true, need: paidOptionNeed(opt), reason: opt.disabledReason || '条件不符合' };
    var need = paidOptionNeed(opt);
    if (!need || s.st.money >= need) return { blocked: false, need: need, reason: '' };
    var hasAlt = (options || []).some(function (o) {
      return o !== opt && !o.disabled && paidOptionNeed(o) <= s.st.money;
    });
    if ((p && p.cancellable) || hasAlt) {
      return { blocked: true, need: need, reason: '现金不足（需 ¥' + U.money(need) + '，现有 ¥' + U.money(Math.max(0, s.st.money)) + '，还差 ¥' + U.money(need - Math.max(0, s.st.money)) + '），请选择花费更低的方案' };
    }
    return { blocked: false, need: need, reason: '现金不足，差额将计入负债' };
  }
  G.optionBlock = optionBlock;
  /* 付费选项现金校验:有免费/低价替代或可取消时拦截并保留弹窗;
     无替代且不可取消时按负债处理并明确提示,绝不白嫖生效。 */
  function paidOptionGate(s, p, opt, options) {
    if (!opt) return true;
    var blk = optionBlock(s, p, opt, options);
    if (!blk.need || s.st.money >= blk.need) return true;
    if (blk.blocked) {
      if (G.toast) G.toast(blk.reason + '。', 'bad');
      return false;
    }
    addLog(s, 'family', '【负债提示】现金不足以支付 ¥' + U.money(blk.need) + '，差额将计入负债（现金变为负数），请尽快通过收入或贷款偿还。', true);
    if (G.toast) G.toast('现金不足，差额已计入负债', 'bad');
    return true;
  }
  G.paidOptionGate = paidOptionGate;

  G.resolvePending = function (payload) {
    var s = G.state, p = s.pending;
    if (!p) return;
    if (p.kind === 'quiz') {
      return G.gradeQuiz(s, payload);
    }
    if (p.kind === 'choice') {
      var idx = typeof payload === 'number' ? payload : (payload && typeof payload.index === 'number' ? payload.index : -1);
      var opt = p.options && p.options[idx];
      if (!opt) return; /* v13 无效下标不结算、不关弹窗 */
      if (!paidOptionGate(s, p, opt, p.options)) return { ok: false, insufficient: true }; /* 现金不足保留弹窗改选 */
      s.pending = null;
      if (opt && opt.fx) applyFx(s, opt.fx);
      if (opt && opt.transfer && s.job && s.job.special === 'civil') G.civilLateralTransfer(s);
      var evBoost = '';
      if (p.logTag === 'event' && U.chance(0.72)) evBoost = randomEventAttrBoost(s);
      var fxNote = opt ? fxText(opt.fx) : '';
      if (opt && opt.res) addLog(s, p.logTag || 'event', opt.res + (fxNote ? ' ' + fxNote : '') + (evBoost ? ' ' + evBoost : ''));
      else if (fxNote || evBoost) addLog(s, 'event', (fxNote + ' ' + evBoost).trim());
      if (opt && typeof opt.onPick === 'function') opt.onPick();
      if (p.onPick) p.onPick(idx, opt);
      return;
    }
    if (p.kind === 'daily') {
      var i = p.idx;
      var ev = p.events[i];
      var op = ev && ev.opts[typeof payload === 'number' ? payload : 0];
      if (op && !paidOptionGate(s, p, op, ev.opts)) return { ok: false, insufficient: true };
      if (op) {
        if (op.fx) applyFx(s, op.fx);
        var dBoost = randomEventAttrBoost(s);
        addLog(s, ev.cat || 'event', '【' + ev.title + '】' + (op.res || op.t) + (fxText(op.fx) ? ' ' + fxText(op.fx) : '') + ' ' + dBoost);
      }
      p.idx++;
      if (p.idx >= p.events.length) {
        s.pending = null;
      } else {
        renderDailyNext(s, p);
      }
      return;
    }
    if (p.kind === 'info') {
      s.pending = null;
      if (p.onClose) p.onClose();
      return;
    }
  };
  function renderDailyNext() { /* 每日事件由 UI 渲染 pending，无需额外动作 */ }

  /* ---------------- 童年培养 ---------------- */
    /* ================= v5：廉政纪检 / 退团 / 军校毕业 / 军衔天花板 ================= */
  G.retireAgeOf = function (s) {
    if (s.job && s.job.cat === 'military') {
      /* v8 将官退休年龄上调：少将60/中将63/上将68 */
      if (s.job.id === 'officer') return [45, 45, 48, 50, 52, 55, 58, 60, 63, 68][s.job.rankI] || 55;
      return s.job.rankI >= 6 ? 55 : s.job.rankI >= 4 ? 50 : 45;
    }
    /* v8 顶端通道：省部副63/省部正65/国家副65/正国70，男女同龄 */
    if (s.job && s.job.special === 'civil') {
      var posI = s.job.posI || -1;
      if (posI >= 9) return 70;
      if (posI >= 7) return 65;
      if (posI >= 6) return 63;
    }
    if (s.gender === '女') {
      /* v15 处级以上女干部(含四级调研员以上职级)60岁退休,其余55岁 */
      if (s.job && s.job.special === 'civil' && ((s.job.posI || -1) >= 3 || (s.job.rankI || 0) >= 6)) return 60;
      return 55;
    }
    return 60;
  };
  /* 军队三轨：义务兵 / 军士（士官）/ 军官 */
  G.milIdentity = function (j) {
    if (!j || j.cat !== 'military') return '';
    if (j.id === 'officer') return '军官';
    return j.rankI <= 1 ? '义务兵' : (j.rankI <= 3 ? '初级军士' : (j.rankI <= 5 ? '中级军士' : '高级军士'));
  };
  /* 总服役月数：totalMonths 累计不清零；旧存档 totalMonths 偏小时按军衔累计年限+本衔月数估算 */
  G.milServiceMonths = function (s, j) {
    j = j || (s && s.job);
    if (!j || j.cat !== 'military') return 0;
    var est = j.months || 0;
    for (var i = 0; i < j.rankI && j.ladder && j.ladder[i]; i++) est += (j.ladder[i].y || 2) * 12;
    var byYear = j.enlistYear && s && s.date ? Math.max(0, (s.date.y - j.enlistYear) * 12 + (s.date.m || 1)) : 0;
    return Math.max(j.totalMonths || 0, est, Math.min(byYear, est + 24));
  };
  G.milCeilAge = function (j) {
    if (!j) return 99;
    if (j.id === 'officer') { var p = G.MIL_OFFICER_POSTS[j.rankI]; return p ? p.ceil : 99; }
    return [20, 21, 24, 27, 31, 35, 40, 45, 50][j.rankI] || 50;
  };
  /* 现役可考、军内可用且转业兑现的证书；其余地方证书退役后再考 */
  G.MIL_CERT_OK = ['计算机等级证书', '电工证', '初级会计职称', '法律职业资格证', '普通话水平证书', '新闻记者证', '社会工作者职业资格'];
  G.certBenefit = function (name) { var d = G.CERTS[name]; return d && d.benefit ? d.benefit : ''; };
  /* v10 曾任职务快照:调任/辞职/开除/退休后终局显示不回退成「无业」 */
  G.snapshotJob = function (s) {
    if (!s || !s.job) return s && s.lastJob;
    s.lastJob = { name: s.job.name, org: s.job.org || s.job.company || '', rankName: s.job.rankName,
      cat: s.job.cat, posI: typeof s.job.posI === 'number' ? s.job.posI : -1, rankI: s.job.rankI || 0, special: s.job.special || '',
      orgType: s.job.orgType || '', orgLevel: s.job.orgLevel || 0, posTitle: s.job.posTitle || '',
      rankTitle: s.job.rankTitle || '', lv: s.job.lv || 0, salary: s.job.salary || 0,
      concurrent: (s.job.concurrent || []).slice() };
    return s.lastJob;
  };
  G.finalJobOf = function (s) { return s.retireJob || s.lastJob || null; };
  function civilIntegrityYear(s) {
    var job = s.job;
    if (!job || job.special !== 'civil' || s.flags.retired) return;
    var v = ensureV4(s);
    var power = Math.max(0, (job.posI || 0)) + Math.max(0, (job.rankI || 0) - 4);
    /* 风险被动积累：权力越大、品德越低越容易被围猎；清廉自律可回落 */
    if (power >= 3) s.st.corr = U.clamp(s.st.corr + power * 0.55 - (s.attrs.mor > 70 ? 1.6 : s.attrs.mor > 55 ? 0.7 : 0), 0, 100);
    else s.st.corr = U.clamp(s.st.corr - 0.8, 0, 100);
    v.corrPeak = Math.max(v.corrPeak || 0, Math.round(s.st.corr));
    /* 纪检巡视：风险超阈值按概率触发，后果分档 */
    if (s.st.corr >= 35 && !s.pending) {
      var pInsp = U.clamp((s.st.corr - 28) / 110, 0.04, 0.55);
      if (U.chance(pInsp)) {
        v.discipline++;
        if (s.st.corr >= 75) {
          var loss = Math.round(Math.max(0, s.st.money) * 0.6);
          s.st.money -= loss; s.st.rep = U.clamp(s.st.rep - 35, -50, 100);
          addLog(s, 'corruption', '【纪检】巡视组发现严重违纪违法问题，你被开除党籍和公职，违法所得被追缴 ' + U.money(loss) + ' 元。五年内不得报考公务员。', true);
          G.snapshotJob(s);
          s.job = null; s.phase = 'work'; s.flags.expelled = true;
          s.flags.civilBanUntilYear = s.date.y + 5;
          if (s.partyInfo) { s.partyInfo.party = '群众'; s.partyInfo.branch = null; s.partyInfo.application = null; s.partyInfo.partyPos = -1; s.partyInfo.delegateLevel = -1; s.partyInfo.support = 0; s.partyInfo.role = ''; s.partyInfo.delegate = false; }
          s.st.corr = 20;
          return;
        } else if (s.st.corr >= 65) {
          /* v15 处分分档:撤职(职务降一层,职级保留) */
          if ((job.posI || 0) > 0) job.posI--; else if (job.rankI > 0) job.rankI--;
          job.lv = Math.min(27, (job.lv || 20) + 2);
          job.concurrent = []; job.salaryFloor = 0; job.posMonths = 0;
          job.lastDiscipline = '撤职'; job.lastDisciplineYear = s.date.y;
          refreshCivilJob(job);
          s.st.rep = U.clamp(s.st.rep - 18, -50, 100);
          s.st.corr = U.clamp(s.st.corr - 30, 0, 100);
          addLog(s, 'corruption', '【纪检】你因严重违纪受到撤职处分，现任' + job.rankName + '，月薪 ' + U.money(job.salary) + ' 元，声誉大跌。处分影响期内不得晋升。', true);
          return;
        } else if (s.st.corr >= 55) {
          /* v15 处分分档:降级(级别工资降两级,职级保留) */
          job.lv = Math.min(27, (job.lv || 20) + 2);
          job.concurrent = []; job.salaryFloor = 0;
          job.lastDiscipline = '降级'; job.lastDisciplineYear = s.date.y;
          refreshCivilJob(job);
          s.st.rep = U.clamp(s.st.rep - 14, -50, 100);
          s.st.corr = U.clamp(s.st.corr - 26, 0, 100);
          addLog(s, 'corruption', '【纪检】你因违纪受到降级处分，级别降为' + G.civilLvName(job.lv) + '，月薪 ' + U.money(job.salary) + ' 元。处分影响期内不得晋升。', true);
          return;
        } else if (s.st.corr >= 45) {
          job.lastDiscipline = '记过'; job.lastDisciplineYear = s.date.y;
          s.st.rep = U.clamp(s.st.rep - 10, -50, 100);
          s.st.corr = U.clamp(s.st.corr - 20, 0, 100);
          addLog(s, 'corruption', '【纪检】你因违纪受到记过处分，年度考核不得评为优秀，处分影响期内不得晋升职务职级。廉政风险当前 ' + Math.round(s.st.corr) + '/100。', true);
          return;
        } else {
          job.lastDiscipline = '警告'; job.lastDisciplineYear = s.date.y;
          s.st.rep = U.clamp(s.st.rep - 8, -50, 100);
          s.st.corr = U.clamp(s.st.corr - 16, 0, 100);
          addLog(s, 'corruption', '【纪检】巡视反馈指出你存在廉政风险隐患，组织对你进行诫勉谈话并给予警告。廉政风险当前 ' + Math.round(s.st.corr) + '/100。', true);
          return;
        }
      }
    }
    /* 诱惑事件：职务越高越密 */
    if (!s.pending && (job.posI || 0) >= 2 && U.chance(0.16 + power * 0.035)) {
      var amt = U.int(3, 18) * 10000 * (1 + Math.max(0, job.posI - 2));
      s.pending = {
        kind: 'choice', eyebrow: '廉 政 考 验', title: '有人送上门来',
        desc: '一位老板通过中间人找到你，希望在项目审批上「关照一下」，并奉上 ' + U.money(amt) + ' 元「辛苦费」。你当前廉政风险 ' + Math.round(s.st.corr) + '/100，风险越高，纪检巡视越容易盯上你，后果从警告、降职到双开不等。',
        options: [
          { t: '收下，行个方便', d: '现金 +' + U.money(amt) + '，廉政风险大幅上升', mode: 'take' },
          { t: '严词拒绝', d: '廉政风险下降，声誉上升', mode: 'refuse' },
          { t: '向纪委报告', d: '廉政风险大降，声誉上升，但可能得罪人', mode: 'report' }
        ],
        onPick: function (i, opt) {
          if (opt.mode === 'take') {
            s.st.money += amt;
            s.st.corr = U.clamp(s.st.corr + 16 + power * 2, 0, 100);
            addLog(s, 'corruption', '你收下了 ' + U.money(amt) + ' 元，帮对方打了招呼。廉政风险升至 ' + Math.round(s.st.corr) + '/100。', true);
          } else if (opt.mode === 'refuse') {
            s.st.corr = U.clamp(s.st.corr - 7, 0, 100);
            s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
            addLog(s, 'corruption', '你严词拒绝了送礼请托，守住了底线。廉政风险降至 ' + Math.round(s.st.corr) + '/100。', true);
          } else {
            s.st.corr = U.clamp(s.st.corr - 12, 0, 100);
            s.st.rep = U.clamp(s.st.rep + 5, -50, 100);
            if (U.chance(0.3)) s.st.stress = U.clamp(s.st.stress + 6, 0, 100);
            addLog(s, 'corruption', '你向纪委报告了围猎行为，组织上对你提出表扬。廉政风险降至 ' + Math.round(s.st.corr) + '/100。', true);
          }
          ensureV4(s).corrPeak = Math.max(ensureV4(s).corrPeak || 0, Math.round(s.st.corr));
        }
      };
    }
  }
  G.civilIntegrityYear = civilIntegrityYear;
  /* 义务兵期满抉择：上等兵满12个月（服役满2年）当月触发，先于自动晋下士；
     退役/考军校/转士官三分支都必须经玩家选择，不再被月度自动晋升抢先吞掉。 */
  function offerConscriptChoice(s) {
    if (!s.job || s.job.cat !== 'military' || s.job.id !== 'soldier' || s.job.rankI !== 1 ||
        (s.job.months || 0) < 12 || s.pending || s.dead || s.flags.retired || G.isCadet(s)) return false;
    if (s.job.conscriptAskedYear === s.date.y && s.job.conscriptChoiceMade) return false;
    s.job.conscriptAskedYear = s.date.y;
    var canAcademy = s.age <= 23 && G.eduRank(s) >= 3;
    var conscriptOpts = [
      { t: '转为军士（下士），走士官路线', d: '下士→中士→上士→四级军士长→三级/二级/一级军士长，满12年可转业安置', mode: 'nco' }
    ];
    if (canAcademy) conscriptOpts.push({ t: '报考军校提干转军官', d: '保留军籍军龄，毕业本科授少尉回部队', mode: 'academy' });
    conscriptOpts.push({ t: '退役自主就业', d: '领取退役补助，回地方就业创业', mode: 'leave' });
    s.pending = {
      kind: 'choice', eyebrow: '义 务 兵 期 满', title: '两年义务兵服役期满',
      desc: '你已服满2年义务兵。没有转军官的，默认转入士官（军士）路线继续服役晋升；也可以报考军校提干，或退役自主就业。',
      options: conscriptOpts,
      onPick: function (i, opt) {
        if (s.job) s.job.conscriptChoiceMade = true;
        if (opt.mode === 'academy') { milAcademy(s); if (!s.pending) addLog(s, 'work', '军校报考未成，你先转为下士走士官路线，保留军籍继续服役。', true); if (s.job && s.job.id === 'soldier' && s.job.rankI === 1 && !G.isCadet(s)) doPromote(s, s.job, s.job.ladder[2]); return; }
        if (opt.mode === 'leave') {
          var yrs = finishMilService(s, s.job);
          var amt = 60000 + yrs * 15000;
          s.st.money += amt; s.job = null; s.phase = 'work'; s.flags.transferred = true; startVeteranLife(s);
          addLog(s, 'work', '你义务兵服役期满退役，领取退役补助 ' + U.money(amt) + ' 元，自主就业。', true);
          s.jobHistory.push({ year: s.date.y, text: '义务兵退役自主就业' });
          return;
        }
        doPromote(s, s.job, s.job.ladder[2]);
        addLog(s, 'work', '你转为军士，走士官路线：下士→中士→上士→四级军士长→三级/二级/一级军士长，服役满12年可转业安置。', true);
      }
    };
    return true;
  }
  G.offerConscriptChoice = offerConscriptChoice;
  function v5Yearly(s) {
    /* A6 28岁自动退团 */
    if (s.age >= 28 && isYouthMember(s)) {
      s.partyInfo.party = '群众'; s.partyInfo.youth = false; s.partyInfo.youthKey = null;
      addLog(s, 'edu', '你年满28周岁，按规定自动退出青年团组织，政治面貌转为群众。' + (s.partyInfo.application ? '你的入党申请进度不受退团影响，继续考察。' : '年满18岁、条件符合即可申请入党，退团后同样可以申请。'), true);
    }
    /* B4 军校毕业授衔 */
    if (s.job && s.job.cat === 'military' && s.job.cadetUntilYear && s.date.y >= s.job.cadetUntilYear) {
      var j = s.job;
      var nj = makeJob(s, 'officer', 0);
      nj.service = j.service; nj.branch = j.branch; nj.track = j.track; nj.milTrack = j.milTrack || 'cmd';
      nj.company = j.company; nj.enlistYear = j.enlistYear; nj.milSource = '军校提干'; nj.unitType = j.unitType || G.milUnitOf(j.branch);
      nj.totalMonths = j.totalMonths || nj.totalMonths; /* 军龄连续计算,不因读军校清零 */
      nj.salary = nj.basePay; nj.salaryBase = nj.salary;
      nj.rankName = nj.ladder[0].n + '（排职）';
      s.job = nj; s.phase = 'work';
      s.stat.promotions++;
      var cadetYears = j.cadetYears || 4;
      if (G.eduRank(s) < 5) {
        s.edu.degree = '本科'; s.edu.level = '本科'; s.edu.stage = 'none'; s.edu.isUpgrade = false;
        s.edu.gradYear = s.date.y; s.edu.thesis = true;
        s.edu.uni = '军队院校'; s.edu.major = s.edu.major || '军事指挥';
        if (G.awardDiploma) G.awardDiploma(s, '本科毕业证书（军队院校）', { level: '本科', type: '军队院校', school: '军队院校', major: s.edu.major, note: '军校毕业，保留军籍' });
      }
      addLog(s, 'work', '军校' + cadetYears + '年毕业，你取得本科学历，被授予少尉军衔，回' + nj.service + '·' + nj.branch + '任排职军官，军籍军龄连续计算。', true);
      s.jobHistory.push({ year: s.date.y, text: '军校毕业授少尉（本科）' });
    }
    /* 义务兵期满：与月度晋升共用同一弹窗入口（见 offerConscriptChoice），年度结算只做兜底 */
    if (offerConscriptChoice(s)) return;
    /* B7+v7 到龄未晋升分流:军官与士兵都覆盖,每年到龄都问,延期成功率看考核军功 */
    if (s.job && s.job.cat === 'military' && !s.pending && !s.flags.retired && !G.isCadet(s)) {
      var ceil = G.milCeilAge(s.job); /* 任职最高年龄：排30/连35/营40/团45/师50/军55/战区63 */
      var minRank = s.job.id === 'officer' ? 2 : 3;
      if (s.age >= ceil && s.age < G.retireAgeOf(s) && s.job.rankI >= minRank && s.job.ceilingAskedYear !== s.date.y) {
        s.job.ceilingAskedYear = s.date.y;
        var rankN = s.job.ladder[s.job.rankI].n;
        var stayP = U.clamp(0.25 + ((s.job.perf || 60) - 55) / 120 + Math.min(0.2, (ensureV4(s).milHonors || 0) * 0.03), 0.15, 0.7);
        var canTransfer = s.job.id === 'officer' ? s.job.rankI >= 2 : s.job.rankI >= 4;
        s.pending = {
          kind: 'choice', cancellable: true, cancelLabel: '继续服役（明年再议）', eyebrow: '军 衔 天 花 板', title: '到龄未晋升',
          desc: '你已' + s.age + '岁，军衔' + rankN + '达到本衔级任职年龄上限。按规定应转业/退役安置；也可以申请延期服役冲一冲晋升（获批率约' + Math.round(stayP * 100) + '%，看考核与军功），拖久了地方好位置也被占完。',
          options: [
            { t: '转业/退役安置', d: canTransfer ? '趁现在安置，差额补贴保底' : '军士需晋升上士（服役约满12年）后方可转业安置', mode: 'transfer',
              disabled: !canTransfer, disabledReason: canTransfer ? '' : '尚未达到转业安置条件：军士需上士及以上（当前' + rankN + '），可申请延期服役冲晋升，或继续服役明年再议' },
            { t: '申请延期服役', d: '再冲一年晋升，成败看考核军功', mode: 'stay' }
          ],
          onPick: function (i, opt) {
            if (!s.job || s.job.cat !== 'military') { addLog(s, 'work', '你已办理退休/退役手续，军衔天花板抉择自动作废。'); return; }
            if (opt.mode === 'transfer') transferCivil(s);
            else {
              if (U.chance(stayP)) { s.st.rep = U.clamp(s.st.rep + 2, -50, 100); addLog(s, 'work', '延期服役获批，你留下来继续冲击晋升。', true); }
              else { addLog(s, 'work', '延期申请未获批准，组织安排你转业/退役。', true); transferCivil(s); }
            }
          }
        };
        return;
      }
    }
    /* B6 简化：驻地两地分居 */
    if (s.job && s.job.cat === 'military' && s.marriage && U.chance(0.5)) {
      s.marriage.rel = U.clamp(s.marriage.rel - 1.5, 0, 100);
      if (U.chance(0.25)) addLog(s, 'family', '驻地离家远，你和' + s.marriage.name + '长期两地分居，只能靠视频维系感情。');
    }
    if (G.partyApplicationYearly) G.partyApplicationYearly(s);
    civilIntegrityYear(s);
  }
  G.v5Yearly = v5Yearly;

function growYear(s) {
    var cls = G.FAMILY_CLASSES.filter(function (c) { return c.key === s.fam.clsKey; })[0];
    var struct = G.FAMILY_STRUCTS.filter(function (c) { return c.key === s.fam.structKey; })[0];
    if (!cls || !struct) return;
    var care = struct.careMul;
    var fx = {};
    for (var k in cls.raise.fx) fx[k] = cls.raise.fx[k] * care * 2.4 * U.rand(0.85, 1.15);
    var schoolBonus = s.edu.tier ? (4 - s.edu.tier) * 0.35 : 0;
    fx.int = (fx.int || 0) + schoolBonus;
    /* 运气也有成长途径：童年每年有机会积累一点好运 */
    if (U.chance(0.35)) fx.luck = (fx.luck || 0) + Math.round(U.rand(0.1, 0.4) * 10) / 10;
    applyFx(s, fx);

    /* 家庭叙事：按年龄过滤（幼儿不出现作业/考试），且同一条不重复刷屏；
       「家里换了台新电视」这类一次性生活事件一生只出现一次 */
    var raisePool = cls.raise.texts.filter(function (t) {
      if (s.age < 6 && /作业|考了|补习班|学费|资料费|放学|签字/.test(t)) return false;
      return true;
    });
    if (!raisePool.length) raisePool = cls.raise.texts.slice();
    var raiseSeen = s.flags.raiseSeen || (s.flags.raiseSeen = []);
    var raiseFresh = raisePool.filter(function (t) { return raiseSeen.indexOf(t) < 0; });
    if (!raiseFresh.length) {
      /* 池子轮完一遍后重置，但一次性事件永久保留在已见列表里 */
      s.flags.raiseSeen = raiseSeen = raiseSeen.filter(function (t) { return /新电视/.test(t); });
      raiseFresh = raisePool.filter(function (t) { return raiseSeen.indexOf(t) < 0; });
      if (!raiseFresh.length) raiseFresh = raisePool;
    }
    var txt = U.pick(raiseFresh);
    raiseSeen.push(txt);
    addLog(s, 'family', txt + (fxText(fx) ? ' ' + fxText(fx) : ''));

    if (U.chance(0.72)) {
      var pool = G.CHILD_EVENTS;
      if (struct.key === 'orphan') pool = G.ORPHAN_EVENTS.concat(G.CHILD_EVENTS);
      else if (struct.key === 'single') pool = G.SINGLE_EVENTS.concat(G.CHILD_EVENTS);
      /* 按年龄过滤；once 事件（如爷爷去世）一生只触发一次；避免与上一年原样重复 */
      pool = pool.filter(function (e) {
        if (e.minAge != null && s.age < e.minAge) return false;
        if (e.maxAge != null && s.age > e.maxAge) return false;
        if (e.once && s.flags['childOnce_' + (e.id || e.t)]) return false;
        return true;
      });
      var freshPool = pool.filter(function (e) { return e.t !== s.flags.lastChildEvent; });
      if (freshPool.length) pool = freshPool;
      if (pool.length) {
        var ev = U.pick(pool);
        if (ev.once) s.flags['childOnce_' + (ev.id || ev.t)] = true;
        s.flags.lastChildEvent = ev.t;
        applyFx(s, ev.fx);
        if (ev.honor && s.honors) s.honors.push({ name: ev.honor, year: s.date.y, age: s.age });
        addLog(s, ev.tag || 'event', ev.t + (fxText(ev.fx) ? ' ' + fxText(ev.fx) : ''));
      }
    }
    s.st.money = Math.max(0, s.st.money);
    var spend = G.eduSpendPerYear(cls, struct, s.loc.tier);
    s.fam.eduSpend = spend;
    /* 未成年支出走家庭账户：给出年度明细，个人现金不被生活费扣成负数 */
    var famYearCost = spend + G.livingCost(s.loc.tier) * 12;
    addLog(s, 'family', '【家庭收支】' + s.age + '岁这一年，家里为你支出生活与教育约 ¥' + U.money(famYearCost) +
      '（教育投入 ¥' + U.money(spend) + ' + 生活开支 ¥' + U.money(G.livingCost(s.loc.tier) * 12) + '），由家庭账户承担。');
  }

  /* ---------------- 中考 / 高考（真实考题，按答题计分） ---------------- */
  function startZhongkao(s) {
    var qs = G.examQuestions ? G.examQuestions('zhongkao', null, 10) : G.questions('general', 10);
    beginQuiz(s, {
      title: '中考（初中学业水平考试）', eyebrow: '中 考', questions: qs, count: 10, pass: 0,
      desc: '共 10 题，从语文、数学、英语、物理、化学、历史、道德与法治中各科均衡抽取。按答对比例结合个人能力、学校与家庭教育资源折算中考总分（满分 700 分）：重点高中线570、普通高中线460。',
      onDone: function (r) { zhongkaoFinal(s, r); }
    });
  }

  function zhongkaoFinal(s, r) {
    var famB = ({ business: 14, politics: 10, law: 10, military: 6, middle: 5, startup: 3, worker: -2, poor: -10 })[s.fam.clsKey] || 0;
    var bonus = (s.attrs.int - 30) * 0.5 + (s.attrs.con - 30) * 0.2 + (s.attrs.luck - 30) * 0.25 + (4 - (s.edu.tier || 3)) * 8 + famB + U.rand(-10, 10);
    var score = Math.round(U.clamp(115 + Math.pow(r.ratio, 1.45) * 480 + bonus * 0.8, 110, 700)); /* 批次5 真实折算:普通答题约普高线,全对+能力才进重点 */
    s.flags.zhongkaoScore = score;
    s.flags.zhongkaoRight = r.right;
    s.flags.zhongkaoTotal = r.total;
    addLog(s, 'edu', '中考答题答对 ' + r.right + '/' + r.total + '，折算总分 ' + score + ' 分（满分 700）。');
    doZhongkao(s, score);
  }
  G.zhongkaoScoreNow = function (s) { return s.flags.zhongkaoScore || 0; };

  function doZhongkao(s, score) {
    var line = score >= 570 ? '重点高中' : score >= 460 ? '普通高中' : score >= 380 ? '中专/职高' : '技校/就业';
    addLog(s, 'edu', '中考成绩 ' + score + ' 分，可以上：' + line + '。', true);

    if (score >= 380) {
      var tier = score >= 570 ? 1 : score >= 460 ? 2 : 3;
      var schoolName = G.makeSchoolName('senior', s.loc.county, tier);
      s.edu.stage = score >= 460 ? 'high' : 'vocational';
      s.edu.level = score >= 460 ? '高中' : '中专';
      s.edu.degree = score >= 460 ? '高中' : '中专';
      s.edu.school = score >= 460 ? schoolName : s.loc.county.replace(/[区县市旗]/g, '') + '职业中等专业学校';
      s.edu.tier = tier;
      s.edu.stageStart = s.date.y;
      s.phase = 'high';
      if (score >= 460) {
        addLog(s, 'edu', '你被' + schoolName + '录取，' + (score >= 570 ? '这是当地最好的高中。' : '开始了高中生活。'), true);
      } else {
        s.edu.track = '中专';
        addLog(s, 'edu', '你进入' + s.edu.school + '，开始学一门技术。', true);
      }
    } else {
      s.pending = {
        kind: 'choice',
        eyebrow: '父 母 的 决 定',
        title: '没考上高中',
        desc: '中考成绩不理想。父母和你商量接下来的路——这时候，决定权还在他们手里。',
        options: [
          { t: '读中专/职高', d: '学一门技术，三年后可就业或升学', fx: { flag: { vocational: true } }, res: '你进了县职业中专，学起了专业课。' },
          { t: '读技校学手艺', d: '更快进入社会', fx: {}, res: '你去了技校，跟着师傅学手艺。' },
          { t: '直接出去打工', d: '家里确实困难', fx: {}, res: '你跟着同乡上了南下的火车。' }
        ],
        onPick: function (i) {
          if (i === 0) {
            s.edu.stage = 'vocational'; s.edu.level = '中专'; s.edu.degree = '中专';
            s.edu.school = s.loc.county.replace(/[区县市旗]/g, '') + '职业中等专业学校';
            s.edu.tier = 3; s.phase = 'high'; s.edu.stageStart = s.date.y;
            s.edu.track = '中专'; s.edu.trackName = '中专';
            addLog(s, 'edu', '你就读' + s.edu.school + '。', true);
          } else if (i === 1) {
            s.edu.stage = 'tech'; s.edu.level = '技校'; s.edu.degree = '技校';
            s.edu.school = s.loc.county.replace(/[区县市旗]/g, '') + '技工学校';
            s.phase = 'high'; s.edu.stageStart = s.date.y;
            addLog(s, 'edu', '你进入技校学习，三年后可以考中级工。', true);
          } else if (s.age < 16) {
            /* 未满16周岁禁止就业（童工拦截）：改读技校，满16岁后再就业 */
            s.edu.stage = 'tech'; s.edu.level = '技校'; s.edu.degree = '技校';
            s.edu.school = s.loc.county.replace(/[区县市旗]/g, '') + '技工学校';
            s.phase = 'high'; s.edu.stageStart = s.date.y;
            addLog(s, 'edu', '你才' + s.age + '岁，未满16周岁不能外出打工，家里送你进了技校学手艺，毕业后再就业。', true);
          } else {
            s.phase = 'dropout'; s.edu.stage = 'none';
            s.edu.degree = '初中';
            s.ageWorkStart = s.age;
            addLog(s, 'work', s.age + ' 岁的你跟着同乡外出打工，第一份工作是在电子厂流水线。', true);
            s.job = makeJob(s, 'factory_worker', 0);
            s.job.months = 0;
            s.phase = 'work';
          }
        }
      };
    }
  }

  function startGaokao(s) {
    var track = s.edu.track || '理科';
    var qs = G.examQuestions ? G.examQuestions('gaokao', track, 10) : G.questions('general', 10);
    beginQuiz(s, {
      title: G.isHMT(s) ? '港澳台侨联考（' + track + '）' : '普通高等学校招生全国统一考试（' + track + '）', eyebrow: G.isHMT(s) ? '联 考' : '高 考', questions: qs, count: 10, pass: 0,
      desc: '共 10 题，按' + track + '科目均衡抽取：语文、数学、英语、' + (track === '文科' ? '文综（政治/历史/地理）' : '理综（物理/化学/生物）') + '。按答对比例结合个人能力、学校层次、家庭与地区教育资源折算总分（满分 750 分）：一本线510、二本线440、专科线300。',
      onDone: function (r) { gaokaoFinal(s, r); }
    });
  }

  function gaokaoFinal(s, r) {
    var attrBonus = s.attrs.int * 0.55 + s.attrs.con * 0.15 + s.attrs.luck * 0.35 + (s.edu.track === '文科' ? s.attrs.eq * 0.15 : s.attrs.int * 0.2);
    /* 学历长尾：学校层次/家庭教育投入/地区资源拉开分数分布（不改题目难度） */
    /* 批次5:出身键与实际家庭类别对齐并拉开(旧键rich/official/legal永不命中,出身差异被抹平) */
    var famBonus = ({ business: 22, politics: 16, law: 16, military: 10, middle: 8, startup: 5, worker: -2, poor: -14 })[s.fam.clsKey] || 0;
    var regionBonus = s.loc.tier === 1 ? 14 : s.loc.tier === 2 ? 6 : s.loc.tier === 4 ? -10 : s.loc.tier >= 5 ? -16 : 0;
    var bonus = attrBonus + (s.flags.studyHard ? 14 : 0) + (4 - (s.edu.tier || 3)) * 14 + famBonus + regionBonus + U.rand(-26, 26);
    var score = Math.round(U.clamp(95 + Math.pow(r.ratio, 1.5) * 480 + bonus * 0.75, 120, 750)); /* 批次5 真实折算:普通答题在二本线上下,本科不再人人有份 */
    s.flags.gaokaoScore = score;
    s.flags.gaokaoRight = r.right;
    s.flags.gaokaoTotal = r.total;
    addLog(s, 'edu', '高考答题答对 ' + r.right + '/' + r.total + '，总分 ' + score + ' 分（满分 750）。');
    doGaokao(s, score);
  }
  G.gaokaoScore = function (s) { return s.flags.gaokaoScore || 0; };

  function doGaokao(s, score) {
    var line = G.lineOf(score);
    addLog(s, 'edu', '高考成绩：' + score + ' 分（' + line.name + '）。', true);
    s.pending = {
      kind: 'info', eyebrow: '高 考 放 榜', title: '高考成绩 ' + score + ' 分',
      desc: '你所在的' + (s.edu.track || '理科') + '考生中，这个分数' + (score >= 620 ? '非常亮眼' : score >= 510 ? '还算不错' : score >= 440 ? '刚过二本线' : '并不理想') + '。接下来要填报志愿。',
      score: score,
      onClose: function () { chooseUniversity(s, score); }
    };
  }

  /* v17 复读上限2次、最晚20岁：超限不再提供复读选项 */
  function startRepeat(s) {
    s.flags.repeatCount = G.repeatCountOf(s) + 1;
    s.flags.repeat = true; s.edu.stage = 'high'; s.edu.level = '高中'; s.phase = 'high';
    s.flags.gaokaoDone = false; s.flags.gaokaoStarted = false; s.edu.stageStart = s.date.y - 2;
    addLog(s, 'edu', '你决定复读一年（第 ' + s.flags.repeatCount + ' 次复读，上限 2 次，最晚 20 岁毕业）。', true);
  }
  G.startRepeat = startRepeat;

  function chooseUniversity(s, score) {
    var pool = G.UNIVERSITIES.filter(function (u) { return u.min <= score + 5; });
    pool.sort(function (a, b) { return b.min - a.min; });
    /* 志愿梯度：冲刺(贴线) / 稳妥(低于分数) / 保底(专科与低分本科)，让学历分布拉开而非清一色名校 */
    var picks = [];
    var seenU = {};
    function takeU(list, n) {
      var added = 0;
      for (var ui = 0; ui < list.length && added < n; ui++) {
        if (seenU[list[ui].name]) continue;
        seenU[list[ui].name] = 1; picks.push(list[ui]); added++;
      }
    }
    takeU(pool.slice(0, 4), 4);
    takeU(pool.filter(function (u) { return u.min <= score - 25; }), 3);
    takeU(pool.filter(function (u) { return u.degree === '专科' || u.min <= score - 70; }).slice().reverse(), 3);
    takeU(pool, 10);
    picks = picks.slice(0, 10);
    if (!picks.length) {
      var failOpts = [];
      if (G.canRepeatGaokao(s)) failOpts.push({ t: '复读一年', d: '再战高考 · 已复读 ' + G.repeatCountOf(s) + '/2 次', fx: { stress: 15 }, res: '你回到高三教室，开始了复读生活。', act: 'repeat' });
      failOpts.push({ t: '参军入伍', d: '换一条路', fx: {}, res: '你报名参军，体检政审都过了。', act: 'enlist' });
      failOpts.push({ t: '自考成人大学（半工半读）', d: '没考上大专也能读 · 自考大专 · 毕业颁发毕业证书', note: '推荐', fx: {}, res: '你报名了自考成人大学。', act: 'self' });
      failOpts.push({ t: '直接打工', d: '先赚钱', fx: {}, res: '你收拾行李，进了城。', act: 'work' });
      s.pending = {
        kind: 'choice', eyebrow: '落 榜', title: '没有学校可以填报',
        desc: '分数太低，普通高校都够不上。你可以选择' + (G.canRepeatGaokao(s) ? '复读（上限2次）、' : '（复读已达上限2次）') + '参军、自考成人大学或直接工作。',
        options: failOpts,
        onPick: function (i, opt) {
          if (opt.act === 'repeat') startRepeat(s);
          else if (opt.act === 'enlist') { enlist(s, function () { chooseUniversity(s, score); }); }
          else if (opt.act === 'self') { s.phase = 'work'; s.edu.degree = '高中'; s.edu.stage = 'none'; G.startSelfStudy(s); }
          else { s.phase = 'work'; s.edu.degree = '高中'; s.edu.stage = 'none'; s.job = entryJobFor(s, false); }
        }
      };
      return;
    }
    var opts = picks.map(function (u) {
      return {
        t: u.name, d: u.tierName + ' · 参考分 ' + u.min + ' · ' + u.province + u.city + ' · ' + (u.min > score - 15 ? '冲刺志愿(有滑档风险)' : u.min > score - 55 ? '稳妥志愿' : '保底志愿') + (u.province === s.loc.prov ? ' · 本省院校' : ''),
        note: u.degree + ' ' + u.years + '年',
        uni: u,
        res: '你被' + u.name + '录取。'
      };
    });
    if (G.canRepeatGaokao(s)) opts.push({ t: '复读一年，明年再战', d: '不甘心 · 已复读 ' + G.repeatCountOf(s) + '/2 次', res: '你选择复读。', note: '风险与机会', act: 'repeat' });
    opts.push({ t: '自考成人大学（半工半读）', d: '没考上大专也能读自考大专 · 2年4考期 · 毕业颁发毕业证书', res: '你选择边工作边自考成人大学。', note: '推荐', act: 'self' });
    opts.push({ t: '不读了，直接工作', d: '早点赚钱' + (G.canRepeatGaokao(s) ? '' : ' · 复读已达上限2次'), res: '你放弃了升学。', note: '', act: 'work' });

    s.pending = {
      kind: 'choice', eyebrow: '志 愿 填 报', title: '选择你的大学',
      desc: '按分数从高到低排列。层次越高的学校，未来就业与考公越有优势。没被录取也可以选择复读、自考成人大学或直接工作。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.uni) {
          var u = opt.uni;
          /* 志愿滑档：冲刺志愿（贴线/超线）有录取风险，滑档到稳妥/保底志愿，学历分布自然拉开 */
          if (u.min > score - 15) {
            var admitP = U.clamp(0.93 - Math.max(0, u.min - score) * 0.04 - Math.max(0, 15 - (score - u.min)) * 0.006, 0.42, 0.93); /* v9 升学录取上调 */
            if (!U.chance(admitP)) {
              var fallback = picks.filter(function (x) { return x.min <= score - 25; })[0] ||
                picks.filter(function (x) { return x !== u; }).slice(-1)[0];
              if (fallback && fallback !== u) {
                addLog(s, 'edu', '志愿滑档：' + u.name + '今年投档线上涨，你未被录取，滑档到后续志愿' + fallback.name + '。', true);
                u = fallback;
              }
            }
          }
          s.edu.stage = 'college'; s.edu.uni = u.name; s.edu.uniTier = u.tier;
          s.edu.level = u.degree === '专科' ? '大专' : u.degree; s.edu.degree = u.degree === '专科' ? '大专' : u.degree;
          s.edu.enrollYear = s.date.y;
          s.edu.totalSem = u.years * 2;
          s.edu.semIndex = 0;
          s.edu.credits = 0;
          s.phase = 'college';
          s.flags.uniCity = u.city; s.flags.uniProv = u.province;
          addLog(s, 'edu', '你被' + u.name + '（' + u.tierName + '）录取，' + u.degree + '，学制 ' + u.years + ' 年。', true);
          chooseMajor(s, u);
        } else if (opt.act === 'repeat') {
          startRepeat(s);
        } else if (opt.act === 'self') {
          s.phase = 'work'; s.edu.stage = 'none'; s.edu.degree = '高中';
          addLog(s, 'edu', '你没有被普通高校录取，决定边工作边自考成人大学。', true);
          G.startSelfStudy(s);
        } else {
          s.phase = 'work'; s.edu.stage = 'none'; s.edu.degree = '高中'; s.job = entryJobFor(s, false);
          addLog(s, 'work', '你放弃了上大学，进城打工。', true);
        }
      }
    };
  }

  function chooseMajor(s, u) {
    var track = s.edu.track || '理科';
    var pool = G.MAJORS.filter(function (m) {
      if (u.degree === '专科') return true;
      if (m.track === '不限') return true;
      return track === '理科' ? m.track === '理' : m.track === '文';
    });
    var groups = {};
    pool.forEach(function (m) { (groups[m.cat] = groups[m.cat] || []).push(m); });
    var cats = Object.keys(groups);
    var picks = [];
    for (var i = 0; i < 9 && cats.length; i++) {
      var c = cats[U.int(0, cats.length - 1)];
      var arr = groups[c];
      picks.push(arr.splice(U.int(0, arr.length - 1), 1)[0]);
      if (!arr.length) cats.splice(cats.indexOf(c), 1);
    }
    var opts = picks.map(function (m) {
      return {
        t: m.name, d: m.cat + '门类 · 难度 ' + '★'.repeat(m.diff),
        note: G.careersForMajor(m.name).map(function (id) { return G.CAREERS[id] ? G.CAREERS[id].name : ''; }).filter(Boolean).slice(0, 2).join('/'),
        res: '你选择了' + m.name + '专业。'
      };
    });
    s.pending = {
      kind: 'choice', eyebrow: '专 业 选 择', title: '选择你的专业',
      desc: '专业决定课程、校招岗位与对口职业。同专业对口岗位入职可免笔试。',
      options: opts,
      onPick: function (i, opt) {
        var m = picks[i];
        s.edu.major = m.name; s.edu.majorCat = m.cat; s.edu.majorDiff = m.diff;
        addLog(s, 'edu', '你被' + m.name + '专业录取（' + m.cat + '门类）。', true);
        s.flags.majorSet = true;
      }
    };
  }

  /* ---------------- 大学学期 ---------------- */
  function runSemester(s) {
    s.edu.semIndex++;
    /* 学期收支明细：学费按学校层次收取，生活费/家庭支持在月度结算中发生，这里汇总说明 */
    var tuition = { 1: 5000, 2: 5000, 3: 6000, 4: 8000, 5: 9000, 6: 10000 }[s.edu.uniTier] || 6000;
    if (s.edu.stage === 'grad' || s.edu.stage === 'phd') tuition = Math.round(tuition * 1.6);
    s.st.money -= tuition;
    var semLiving = G.livingCost(s.loc.tier) * 6;
    var semSupport = Math.round(G.studentSupport(s) * 6);
    addLog(s, 'edu', '【学期收支】第' + s.edu.semIndex + '学期学费 ¥' + U.money(tuition) + '，生活开支约 ¥' + U.money(semLiving) +
      '，家庭支持约 ¥' + U.money(semSupport) + '，净支出约 ¥' + U.money(tuition + semLiving - semSupport) + '。');
    var effort = s.flags.studyMode || 'normal';
    var gainMap = { hard: 10, normal: 7, slack: 4 };
    var gain = gainMap[effort] + Math.round(s.attrs.int / 25) + (s.flags.club === '专业社团' ? 1 : 0);
    s.edu.credits += gain;

    var score = 63 + s.attrs.int * 0.28 + gain * 0.9 + (effort === 'hard' ? 6 : effort === 'slack' ? -6 : 0) + U.rand(-10, 12);
    score = Math.round(U.clamp(score, 0, 100));
    s.edu.semesterLog.push({ name: '第' + s.edu.semIndex + '学期', score: score, credits: gain });

    if (score < 60) {
      s.edu.failCount++;
      addLog(s, 'edu', '第' + s.edu.semIndex + '学期期末考 ' + score + ' 分，挂了一门课。', true);
      applyFx(s, { stress: 8, credit: -2 });
    } else {
      addLog(s, 'edu', '第' + s.edu.semIndex + '学期期末考 ' + score + ' 分，修得 ' + gain + ' 学分。');
    }

    campusSemesterHook(s, score); /* 批次4校园 */
    if (U.chance(0.42)) {
      var evs = G.EVENTS.filter(function (e) {
        return e.cat === 'school' && e.cond && e.cond(s) && e.id.indexOf('col_') === 0;
      });
      if (evs.length) {
        var ev = U.pick(evs);
        s.pending = {
          kind: 'choice', eyebrow: '校 园 事 件', logTag: 'event',
          title: ev.title, desc: fillText(s, ev.text),
          options: ev.opts.map(function (o) { return { t: o.t, d: o.d, note: o.note, fx: o.fx, res: o.res }; })
        };
      }
    }
  }

  function fillText(s, t) {
    return String(t || '').replace('{rank}', U.int(2, 30)).replace(/\{name\}/g, s.name)
      .replace(/\{track\}/g, (s.job && s.job.track) || '一线').replace(/\{org\}/g, (s.job && (s.job.org || s.job.company)) || '单位');
  }

  function graduate(s) {
    var required = s.edu.totalSem * 6;
    var ok = s.edu.credits >= required * 0.85 && s.edu.failCount <= 3;
    if (!ok) {
      /* v17 延期毕业上限2次（每次1年）：超限按结业离校进职场，不无限延期 */
      s.edu.gradExtensions = (s.edu.gradExtensions || 0) + 1;
      if (s.edu.gradExtensions > 2) {
        addLog(s, 'edu', '学分不足（' + s.edu.credits + '/' + required + '）且延期已达上限2次，学校按结业处理，你离校进入职场。', true);
        s.phase = 'work'; s.edu.stage = 'none'; s.edu.gradYear = s.date.y;
        s.flags.unemployedMonths = Math.max(s.flags.unemployedMonths || 0, 6);
        initUnemployment(s);
        return;
      }
      addLog(s, 'edu', '学分不足（' + s.edu.credits + '/' + required + '），你需要延期毕业（第 ' + s.edu.gradExtensions + ' 次延期，上限2次）。', true);
      s.edu.totalSem += 2;
      applyFx(s, { stress: 12 });
      return;
    }
    s.pending = {
      kind: 'choice', eyebrow: '毕 业 论 文', title: G.paperTopic(s.edu.major),
      desc: '导师说选题可以，但答辩时评委会追问核心问题。认真准备还是先交上去再说？',
      options: [
        { t: '认真打磨论文', d: '花两周，反复修改', fx: { int: 2, stress: 10, credit: 2 }, res: '你的论文被评为优秀毕业论文。', note: '优秀论文', honor: '优秀毕业论文' },
        { t: '按最低要求交稿', d: '能过就行', fx: { stress: 2 }, res: '论文勉强通过答辩。' },
        { t: '找人代写', d: '花钱省事', fx: { money: -3000, mor: -2 }, res: '论文过了，但你心里一直发虚。' }
      ],
      onPick: function (i, opt) {
        if (opt && opt.honor) s.honors.push({ name: opt.honor, year: s.date.y, age: s.age });
        var wasUpgrade = !!s.edu.isUpgrade;
        s.edu.thesis = true;
        s.edu.gradYear = s.date.y;
        if (s.edu.isUpgrade) { s.edu.degree = '本科'; s.edu.level = '本科'; s.edu.isUpgrade = false; }
        else if (s.edu.stage === 'phd') { s.edu.degree = '博士'; s.edu.level = '博士'; }
        else if (s.edu.stage === 'grad') { s.edu.degree = '硕士'; s.edu.level = '硕士'; }
        if (s.edu.degree === '专科') s.edu.degree = '大专';
        s.edu.degree = s.edu.degree || '本科';
        addLog(s, 'edu', '你从' + s.edu.uni + s.edu.major + '专业毕业，获得' + s.edu.degree + '学历。', true);
        /* 大专及以上：每晋升一次学历均颁发毕业证书并记入个人档案 */
        if (G.eduRank(s) >= 4) {
          G.awardDiploma(s, wasUpgrade ? '本科毕业证书（统招专升本）' : (s.edu.degree + '毕业证书'), {
            level: s.edu.degree, type: wasUpgrade ? '统招专升本' : ((s.edu.stage === 'grad' || s.edu.stage === 'phd') ? '研究生' : '全日制'),
            school: s.edu.uni, major: s.edu.major, note: '国家承认学历，学信网可查'
          });
        }
        s.phase = 'work';
        initUnemployment(s);
        afterGraduate(s);
      }
    };
  }

  /* ---------- 失业补助：毕业1年内可申领，最多3年，找到工作即停 ----------
     金额与当地生活成本挂钩：每月按当地生活成本的 55% 发放、按年结算，
     一线城市约 ¥2.77 万/年、地级市约 ¥1.45 万/年，低于应届年薪，避免躺平套利。 */
  G.unemploymentAmount = function (s) {
    var tier = (s && s.loc && s.loc.tier) || 3;
    return Math.round(G.livingCost(tier) * 0.55) * 12;
  };
  function initUnemployment(s) {
    if (!s || G.eduRank(s) < 4) return;
    s.unemployment = { gradYear: s.date.y, applied: false, yearsLeft: 3, paidYears: 0, total: 0, lastPaidYear: 0, stopped: false, everEmployed: false };
    addLog(s, 'work', '毕业登记：毕业后 1 年内可申领失业补助，每年约 ¥' + U.money(G.unemploymentAmount(s)) + '（按当地生活成本折算），最多持续 3 年；找到工作后不可领取。可在「主动行动」中申领。');
  }
  function stopUnemploymentOnJob(s) {
    var u = s && s.unemployment;
    if (!u || !s.job) return;
    u.everEmployed = true;
    if (u.applied && !u.stopped) {
      u.stopped = true;
      addLog(s, 'work', '你已找到工作，失业补助停止发放（此前累计领取 ¥' + U.money(u.total || 0) + '）。', true);
    }
  }
  function payUnemployment(s, auto) {
    var u = s && s.unemployment;
    if (!u) return 0;
    if (s.job) { stopUnemploymentOnJob(s); return 0; }
    if (!u.applied || u.stopped || G.isStudent(s) || u.yearsLeft <= 0) return 0;
    if (u.lastPaidYear === s.date.y) return 0;
    var amount = G.unemploymentAmount(s);
    s.st.money += amount;
    u.total = (u.total || 0) + amount;
    u.paidYears = (u.paidYears || 0) + 1;
    u.yearsLeft = Math.max(0, (u.yearsLeft || 0) - 1);
    u.lastPaidYear = s.date.y;
    addLog(s, 'work', (auto ? '年度发放：' : '') + '你领取失业补助 ¥' + U.money(amount) + '（已领 ' + u.paidYears + '/3 年，剩余 ' + u.yearsLeft + ' 年）。' + (u.yearsLeft === 0 ? '三年补助已领满。' : ''), true);
    if (!auto && G.toast) G.toast('领取失业补助 ¥' + U.money(amount) + '！', 'good');
    return amount;
  }
  G.canClaimUnemployment = function (s) {
    s = s || G.state;
    var u = s && s.unemployment;
    if (!u) return { ok: false, msg: '暂无失业补助资格（仅高等教育毕业登记）' };
    if (s.job) return { ok: false, msg: '你已找到工作，不可领取失业补助' };
    if (G.isStudent(s)) return { ok: false, msg: '在校就读期间不可领取失业补助' };
    if (u.stopped || u.everEmployed) return { ok: false, msg: '你已找到过工作，失业补助已停止，不可领取' };
    if (u.yearsLeft <= 0) return { ok: false, msg: '失业补助已领满 3 年' };
    if (!u.applied) {
      if (s.date.y - u.gradYear > 1) return { ok: false, msg: '已超过毕业后 1 年的申领期限' };
      return { ok: true, initial: true, msg: '毕业后1年内可申领：约 ¥' + U.money(G.unemploymentAmount(s)) + '/年，最多3年，找到工作即停' };
    }
    if (u.lastPaidYear === s.date.y) return { ok: false, msg: '本年度失业补助已领取' };
    return { ok: true, initial: false, msg: '可领取本年度约 ¥' + U.money(G.unemploymentAmount(s)) + '，剩余 ' + u.yearsLeft + ' 年' };
  };
  G.claimUnemployment = function (s) {
    s = s || G.state;
    var c = G.canClaimUnemployment(s);
    if (!c.ok) { if (G.toast) G.toast(c.msg, 'bad'); return false; }
    var u = s.unemployment;
    if (!u.applied) {
      u.applied = true;
      addLog(s, 'work', '你办理了失业登记，开始领取失业补助：每年约 ¥' + U.money(G.unemploymentAmount(s)) + '，最多 3 年；找到工作后停止发放。', true);
    }
    payUnemployment(s, false);
    return true;
  };

  /* ---------- 大专专升本（全日制2年） ---------- */
  G.startUpgrade = function (s) {
    s = s || G.state;
    if (!s) return;
    if (G.isMilitary(s)) { if (G.toast) G.toast('现役军人走军校通道：报考军校（提干）保留军籍军龄，免学费包吃住，毕业授少尉回部队。', 'bad'); addLog(s, 'work', '现役军人不参加地方统招专升本，学历提升走报考军校（提干）通道，保留军籍。'); return; }
    if (G.isStudent(s)) { if (G.toast) G.toast('你目前在校就读，毕业后才可报考专升本。', 'bad'); return; }
    if (!(s.edu.degree === '大专' || s.edu.degree === '专科')) { if (G.toast) G.toast('只有大专学历可以专升本。', 'bad'); return; }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消报考', eyebrow: '专 升 本', title: '大专升本科（全日制2年）',
      desc: '专升本需再读 2 年（4 个学期），毕业获得本科学历：校招薪资按本科系数 1.00 计算（大专 0.90），可报考要求本科学历的岗位与考研。无年龄上限，入学后可读满2年毕业。' + (s.job ? '⚠ 你目前有工作，报考全日制专升本需要辞去现职。' : ''),
      options: [
        { t: '报考统招专升本（全日制2年）', d: '2年后获得本科学历' + (s.job ? ' · 需辞去现有工作' : '') + ' · 在校期间不可领取失业补助', go: true },
        { t: '暂不专升本', d: '保留当前学历与工作状态', back: true }
      ],
      onPick: function (i, opt) {
        if (opt.back) return;
        /* 批次5 专升本真实考试门:8题正确率58%过线,落榜明年再考,不再无答题必达 */
        var upMk = monthKeyOf(s);
        if (typeof s.flags.lastUpgradeMonth === 'number' && upMk - s.flags.lastUpgradeMonth < 12) {
          if (G.toast) G.toast('统招专升本每年一次，今年已参加过，明年再考。', 'bad');
          addLog(s, 'edu', '统招专升本每年组织一次，你今年已经参加过，先工作备考。', true);
          return;
        }
        s.flags.lastUpgradeMonth = upMk;
        beginQuiz(s, {
          title: '统招专升本考试', eyebrow: '专 升 本', cat: 'general', count: 8, pass: 0.58,
          abilityBonus: G.examAbilityBonus(s, 0),
          cancellable: true, cancelLabel: '放弃考试',
          onCancel: function () { addLog(s, 'edu', '你放弃了今年的专升本考试。'); },
          desc: '公共课 + 专业课，共 8 题，正确率需达 58% 录取（智力有折算加成）。录取后全日制读 2 年本科。',
          onDone: function (r) {
            if (!r.ok) { addLog(s, 'edu', '专升本未过线（答对 ' + r.right + '/' + r.total + '），明年再战。', true); return; }
            enrollUpgrade(s);
          }
        });
      }
    };
  };
  function enrollUpgrade(s) {
        if (s.job) {
          addLog(s, 'work', '为了专升本，你辞去了' + (s.job.company || s.job.rankName || '现有工作') + '。', true);
          s.job = null;
        }
        if (s.unemployment) s.unemployment.stopped = true;
        s.phase = 'college';
        s.edu.stage = 'college';
        s.edu.level = '本科'; /* 在读本科，毕业时正式变更 degree */
        s.edu.totalSem = 4;
        s.edu.semIndex = 0;
        s.edu.credits = 0;
        s.edu.failCount = 0;
        s.edu.thesis = false;
        s.edu.enrollYear = s.date.y;
        s.edu.isUpgrade = true;
        s.edu.uni = String(s.edu.uni || '本科院校').replace(/（专升本）$/, '') + '（专升本）';
        s.flags.collegeStarted = true;
        addLog(s, 'edu', '你通过统招专升本考试，进入' + s.edu.uni + '本科阶段学习（全日制 2 年，专业：' + (s.edu.major || '原专业') + '）。', true);
        if (G.toast) G.toast('专升本入学：2 年后本科毕业', 'good');
  }

  /* ---------- 学历证书：大专及以上每晋升一次学历，均颁发毕业证书并记入个人档案 ---------- */
  G.awardDiploma = function (s, name, extra) {
    if (!s || !s.edu) return;
    if (!s.edu.diplomas) s.edu.diplomas = [];
    extra = extra || {};
    var rec = {
      name: name,
      level: extra.level || s.edu.degree || '',
      year: extra.year || s.date.y,
      age: s.age,
      school: extra.school != null ? extra.school : (s.edu.uni || s.edu.school || ''),
      major: extra.major != null ? extra.major : (s.edu.major || ''),
      type: extra.type || '全日制',
      note: extra.note || '国家承认学历'
    };
    s.edu.diplomas.push(rec);
    addLog(s, 'edu', '【毕业证书】你获得「' + name + '」（' + rec.level + ' · ' + rec.major + ' · ' + rec.year + '年），证书已记入个人档案。', true);
    if (G.toast) G.toast('获得毕业证书：' + name, 'good');
    return rec;
  };

  /* ---------- 自考成人大学：未考上大专也可半工半读，2年4个考期，毕业颁发大专毕业证书 ---------- */
  var SELF_STUDY_MAJORS = [
    { t: '工商管理', d: '就业面广，适合企业管理、行政、销售岗位' },
    { t: '会计学', d: '越老越吃香，可考初级会计职称' },
    { t: '汉语言文学', d: '适合文职、教育、新媒体与考公' },
    { t: '计算机科学与技术', d: '适合IT、运维、数据处理方向' },
    { t: '行政管理', d: '适合机关文员、人事行政岗位' },
    { t: '学前教育', d: '适合幼儿园、早教与培训行业' },
    { t: '法学', d: '适合法务助理、基层法律服务' },
    { t: '市场营销', d: '适合销售、策划与电商运营' }
  ];
  G.SELF_STUDY_MAJORS = SELF_STUDY_MAJORS;

  G.startSelfStudy = function (s) {
    s = s || G.state;
    if (!s || s.dead) return;
    if (G.isMilitary(s)) { if (G.toast) G.toast('现役军人走军校通道：报考军校（提干）保留军籍军龄，免学费包吃住。', 'bad'); addLog(s, 'work', '现役军人不参加地方自考，学历提升走报考军校（提干）通道，保留军籍。'); return; }
    if (G.eduRank(s) >= 4) {
      if (G.toast) G.toast('你已拥有大专及以上学历，无需再报自考大专。', 'bad');
      return;
    }
    if (s.selfStudy && s.selfStudy.active) {
      if (G.toast) G.toast('自考在读：已通过 ' + s.selfStudy.semIndex + '/4 个考期，专业：' + s.selfStudy.major, 'good');
      return;
    }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消报名', eyebrow: '自 考 成 人 大 学', title: '选择自考大专专业',
      desc: '高等教育自学考试（成人大学）面向未考上大专的学生与社会人士，半工半读、不需要住校。\n学制 2 年共 4 个考期，每年 1 月与 6 月各组织一次考试，单科挂科需补考；通过全部 4 个考期后，颁发国家承认的成人高等教育大专毕业证书，并记入个人档案。\n在读期间可以正常工作、领工资，不影响找工作和创业。',
      options: SELF_STUDY_MAJORS.map(function (m) {
        return { t: m.t, d: m.d, note: '自考大专', major: m.t, res: '你报名了自考成人大学' + m.t + '专业。' };
      }),
      onPick: function (i, opt) {
        s.selfStudy = { active: true, major: opt.major, semIndex: 0, totalSem: 4, startedYear: s.date.y };
        s.flags.selfStudyDone = false;
        addLog(s, 'edu', '你报名了自考成人大学「' + opt.major + '」专业（半工半读，2 年 4 个考期）。每年 1 月和 6 月参加考试，全部通过后颁发大专毕业证书。', true);
        if (G.toast) G.toast('自考成人大学报名成功：' + opt.major, 'good');
      }
    };
  };

  function completeSelfStudy(s) {
    var ss = s.selfStudy;
    if (!ss) return;
    ss.active = false;
    s.edu.degree = '大专'; s.edu.level = '大专';
    s.edu.major = ss.major; s.edu.majorCat = '管理学';
    s.edu.uni = '高等教育自学考试（成人大学）';
    s.edu.uniTier = 7;
    s.edu.enrollYear = ss.startedYear || (s.date.y - 2);
    s.edu.gradYear = s.date.y;
    s.edu.thesis = true;
    s.edu.totalSem = 4; s.edu.semIndex = 4; s.edu.credits = 24;
    s.edu.school = '高等教育自学考试（成人大学）';
    s.flags.selfStudyDone = true;
    addLog(s, 'edu', '你通过了自考成人大学全部 4 个考期，取得' + ss.major + '专业大专学历！', true);
    G.awardDiploma(s, '成人高等教育毕业证书（自考大专）', {
      level: '大专', type: '自学考试', school: '高等教育自学考试委员会', major: ss.major, note: '国家承认学历，学信网可查'
    });
    if (!s.job) initUnemployment(s);
  }

  function progressSelfStudy(s) {
    var ss = s.selfStudy;
    if (!ss || !ss.active) return;
    if (G.eduRank(s) >= 4) { ss.active = false; return; }
    var term = ss.semIndex + 1;
    var p = U.clamp(0.68 + (s.attrs.int || 30) / 350, 0.68, 0.92); /* 批次5 自考单科通过率真实化,挂科补考延长期 */
    if (U.chance(p)) {
      ss.semIndex++;
      addLog(s, 'edu', '自考考期（第 ' + term + '/4 期）成绩合格，' + ss.major + '专业已通过 ' + ss.semIndex + '/4 个考期。');
      if (ss.semIndex >= ss.totalSem) completeSelfStudy(s);
    } else {
      addLog(s, 'edu', '自考考期（第 ' + term + '/4 期）有一门没过，下一考期继续补考。');
    }
  }

  function afterGraduate(s) {
    /* v16 公司按与玩家学历的匹配度排序：有可投岗位、且有本学历层岗位的优先 */
    var ranked = G.rankCompaniesForJobhunt(s, G.COMPANIES, true, 6);
    var opts = ranked.map(function (r) {
      var c = r.co;
      return {
        t: c.name + ' · 校园招聘',
        d: c.industry + ' · ' + c.city + ' · 可投 ' + r.okCount + ' 个岗位 · 与你学历匹配 ' + r.matchCount + ' 个' +
          (r.bestMonthly ? ' · 匹配岗位预计月薪最高约 ¥' + U.money(r.bestMonthly) : ''),
        note: r.okCount ? (r.matchCount ? '学历匹配' : '可投递') : '无可投岗位',
        disabled: !r.okCount,
        disabledReason: r.okCount ? '' : '暂无符合你当前条件的岗位（学历/专业/经验/证书/年龄），换一家看看',
        co: c, match: r
      };
    });
    opts.push({ t: '报考公务员', d: '参加国考/省考（毕业后可报）', res: '你开始准备公务员考试。', action: 'civil' });
    if (G.eduRank(s) < 6) opts.push({ t: '考研继续深造', d: '再读三年，硕士毕业校招/考公起点更高', res: '你决定考研。', action: 'postgrad' });
    else if (G.eduRank(s) === 6) opts.push({ t: '考博继续深造', d: '再读四年，博士毕业可进高校/科研院所', res: '你决定考博。', action: 'phd' });
    opts.push({ t: '参军入伍', d: '义务兵 / 直招军官', res: '你报名参军。', action: 'enlist' });
    opts.push({ t: '自主创业（大学生创业扶持基金 50 万元）', d: '选择创业方向，政府给 50 万启动资金', note: '50万基金', res: '你决定自己创业。', action: 'startup' });

    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '暂不决定（稍后再选）', eyebrow: '校 园 招 聘', title: '选择要应聘的公司',
      desc: '校招季，多家企业来学校宣讲。公司已按你的' + s.edu.degree + '学历匹配度排序，岗位分基础/大专/本科/硕士/博士五层：低学历有基础岗位可投，高学历有高级岗位。校招对经验、年龄与证书放宽（证书可先入职再考），入职后需通过实习期/试用期考核才能转正。' + G.eduUpgradeHint(s) + '也可选择考公、考研、参军或自主创业（50 万基金）。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.co) {
          openCompanyJobs(s, opt.co, true, function () { afterGraduate(s); });
        } else if (opt.action === 'civil') {
          startCivilExam(s);
        } else if (opt.action === 'postgrad') {
          startPostgrad(s, false);
        } else if (opt.action === 'phd') {
          startPostgrad(s, true);
        } else if (opt.action === 'enlist') {
          enlist(s);
        } else if (opt.action === 'startup') {
          startBusiness(s, true);
        }
      }
    };
  }

  /* ================= 企业招聘：多部门多岗位、入职条件与试用期 ================= */
  function hashStr(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 2147483647;
    return h || 1;
  }
  /* 学历薪资系数：学历越高，同岗位起薪越高 */
  G.eduSalaryFactor = function (degOrRank) {
    var r = typeof degOrRank === 'number' ? degOrRank : (G.EDU_RANK[degOrRank] || 0);
    if (r >= 7) return 1.45;
    if (r >= 6) return 1.25;
    if (r >= 5) return 1.00;
    if (r >= 4) return 0.90;
    if (r >= 3) return 0.82;
    return 0.75;
  };

  /* ===== v16 学历分层岗位匹配 =====
     基础层(初中/中专/高中,学历不限或中专) → 大专基层专员/技术员 → 本科专员/管培/工程师
     → 硕士高级专员/研究员 → 博士专家/首席/研发负责人。每个学历层都有可投岗位。 */
  var JOB_TIERS = [
    { k: 'basic', n: '基础岗位', rank: 3 },
    { k: 'college', n: '大专岗位', rank: 4 },
    { k: 'bachelor', n: '本科岗位', rank: 5 },
    { k: 'master', n: '硕士岗位', rank: 6 },
    { k: 'doctor', n: '博士岗位', rank: 7 }
  ];
  G.JOB_TIERS = JOB_TIERS;
  function jobTierOfNeed(needEdu) {
    var r = needEdu === '不限' ? 0 : (G.EDU_RANK[needEdu] || 5);
    if (r <= 3) return JOB_TIERS[0];
    return JOB_TIERS[Math.min(4, r - 3)];
  }
  /* 玩家学历对应的目标岗位层 */
  G.jobTierForEdu = function (s) {
    var r = G.eduRank(s);
    if (r <= 3) return JOB_TIERS[0];
    return JOB_TIERS[Math.min(4, r - 3)];
  };
  /* 薪资系数按岗位层封顶：高学历投低层岗位按岗位薪资走，不占便宜 */
  G.openingSalaryFactor = function (s, op) {
    var needRank = op.needEdu === '不限' ? 0 : (G.EDU_RANK[op.needEdu] || 5);
    var capRank = Math.max(3, needRank);
    return G.eduSalaryFactor(Math.min(G.eduRank(s), capRank));
  };
  G.openingMonthlyRange = function (s, op) {
    var f = G.openingSalaryFactor(s, op);
    return {
      min: Math.max(2500, Math.round(op.payMin * 10000 * f / 12 / 100) * 100),
      max: Math.max(2500, Math.round(op.payMax * 10000 * f / 12 / 100) * 100)
    };
  };
  /* 学历提升路径提示（界面可见，解锁更高层岗位） */
  G.eduUpgradeHint = function (s) {
    var r = G.eduRank(s);
    if (r < 4) return '提升路径：报「自考成人大学」半工半读取得大专学历后，可解锁大专层基层专员/技术员岗位；考电工证、驾驶证等证书也能拓宽基础岗位。';
    if (r === 4) return '提升路径：大专可报「专升本」取得本科学历，解锁本科层专员/管培生/工程师岗位。';
    if (r === 5) return '提升路径：本科可考研取得硕士学历，解锁硕士层高级专员/研究员岗位。';
    if (r === 6) return '提升路径：硕士可考博取得博士学历，解锁博士层专家/首席/研发负责人岗位。';
    return '你已是最高学历层，可投博士层专家/首席/研发负责人岗位。';
  };
  /* 待业月数（旧存档无字段时按 0 处理；金钱为负时兜底渠道直接开放） */
  G.unemployedMonthsOf = function (s) {
    return (s && s.flags && typeof s.flags.unemployedMonths === 'number') ? s.flags.unemployedMonths : 0;
  };

  function classifyPosition(pos) {
    if (/财务|会计|审计|成本|资金|税务/.test(pos)) return { dept: '财务部', careerId: /审计/.test(pos) ? 'auditor' : 'accountant', cert: '初级会计职称', need: '大专', majors: ['会计学', '财务管理', '审计学', '金融学', '经济学', '工商管理'], exp: 0, factor: 0.90 };
    if (/人力资源|HR|招聘|薪酬|人事/.test(pos)) return { dept: '人力资源部', careerId: 'hr', cert: '', need: '大专', majors: ['人力资源管理', '心理学', '工商管理', '行政管理', '汉语言文学', '法学'], exp: 0, factor: 0.86 };
    if (/法务|律师|合规|知识产权/.test(pos)) return { dept: '法务部', careerId: 'lawyer', cert: '法律职业资格证', need: '本科', majors: ['法学', '知识产权', '社会工作', '行政管理'], exp: 0, factor: 0.95 };
    if (/教师|教研|学科|课程|讲师/.test(pos)) return { dept: '教学部', careerId: 'teacher_junior', cert: '教师资格证', need: '本科', majors: ['教育学', '汉语言文学', '数学与应用数学', '英语', '物理学', '化学', '学前教育', '历史学'], exp: 0, factor: 0.90 };
    if (/销售|客户经理|采销|渠道|商务/.test(pos)) return { dept: '销售部', careerId: 'sales', cert: /客户经理|渠道/.test(pos) ? '驾驶证' : '', need: '大专', majors: [], exp: 0, factor: 0.88 };
    if (/市场|品牌|营销|运营|内容|策划|城市/.test(pos)) return { dept: /运营|内容/.test(pos) ? '运营部' : '市场部', careerId: 'marketing', cert: '', need: '大专', majors: ['市场营销', '新闻传播学', '汉语言文学', '工商管理', '广告学', '电子商务', '数字媒体艺术'], exp: 0, factor: 0.86 };
    if (/柜员|银行|金融科技|风险|精算|保险/.test(pos)) return { dept: '金融业务部', careerId: /柜员/.test(pos) ? 'banker' : 'accountant', cert: '', need: '本科', majors: ['金融学', '经济学', '会计学', '统计学', '国际经济与贸易', '工商管理', '数学与应用数学'], exp: 0, factor: 1.00 };
    if (/建筑|土木|施工|造价|测量|工程管理|监理/.test(pos)) return { dept: '工程部', careerId: /造价/.test(pos) ? 'accountant' : 'civil_engineer', cert: /施工|工程管理|测量/.test(pos) ? '二级建造师' : '', need: '本科', majors: ['土木工程', '工程管理', '工程造价', '建筑学', '测绘工程', '安全工程', '水利水电工程'], exp: 0, factor: 0.95 };
    if (/设计|美术|动画|版面|UI|视觉/.test(pos)) return { dept: '设计部', careerId: 'designer', cert: '', need: '大专', majors: ['视觉传达设计', '工业设计', '动画', '数字媒体艺术', '环境设计', '美术学', '广告学'], exp: 0, factor: 0.90 };
    if (/电气|电控|电工/.test(pos)) return { dept: '技术研发部', careerId: 'elec_engineer', cert: '电工证', need: '大专', majors: ['电气工程及其自动化', '自动化', '电子信息工程', '机电一体化技术', '电力系统自动化技术', '智能电网信息工程'], exp: 0, factor: 1.02 };
    if (/机械|结构|整车|工艺|设备|质量|生产|制造|电芯|电池/.test(pos)) return { dept: '技术研发部', careerId: /质量/.test(pos) ? 'soe_staff' : 'mech_engineer', cert: '', need: '大专', majors: ['机械工程', '车辆工程', '材料科学与工程', '自动化', '机械设计制造及其自动化', '工业工程', '智能制造工程'], exp: 0, factor: 0.98 };
    if (/研发|研究|有机合成|分析化学|生物实验|药物|临床|医药代表/.test(pos)) return { dept: '技术研发部', careerId: /临床|医药代表/.test(pos) ? 'pharmacist' : 'chemist', cert: /医药代表/.test(pos) ? '执业药师证' : '', need: '本科', majors: ['药学', '化学', '生物科学', '临床医学', '制药工程', '护理学', '生物工程', '应用化学'], exp: 0, factor: 1.02 };
    if (/物流|仓储|配送|供应链/.test(pos)) return { dept: '供应链部', careerId: 'logistics', cert: '', need: '大专', majors: ['物流管理', '供应链管理', '交通运输', '电子商务', '工商管理'], exp: 0, factor: 0.85 };
    if (/算法|开发|软件|后端|前端|客户端|Java|C\+\+|嵌入|硬件|版图|智能化|数据|网络|通信|控制|航电|总体|石油|化工/.test(pos)) {
      var majors = ['计算机科学与技术', '软件工程', '电子信息工程', '自动化', '通信工程', '网络工程', '人工智能', '数据科学与大数据技术', '信息安全', '物联网工程', '数字媒体技术'];
      return { dept: '技术研发部', careerId: guessCareerFromPosition(pos, majors, '计算机科学与技术'), cert: /网络|运维/.test(pos) ? '计算机等级证书' : '', need: /算法|研发/.test(pos) ? '本科' : '大专', majors: majors, exp: 0, factor: 1.05 };
    }
    return { dept: '综合业务部', careerId: guessCareerFromPosition(pos, ['soe_staff'], ''), cert: '', need: '大专', majors: [], exp: 0, factor: 0.90 };
  }

  /* 根据公司自身业务生成多部门多岗位招聘计划 */
  function genCompanyOpenings(s, co) {
    var list = [], seen = {};
    function add(pos, override) {
      if (seen[pos]) return;
      seen[pos] = 1;
      var info = override || classifyPosition(pos);
      var need = info.need || '大专';
      var factor = info.factor || 0.95;
      var pmin, pmax;
      if (info.payAnnual) { /* v16 基础岗按城市定薪，不随公司高薪区间膨胀 */
        pmin = info.payAnnual[0]; pmax = info.payAnnual[1];
      } else {
        pmin = Math.max(5, Math.round(co.payMin * factor * 10) / 10);
        pmax = Math.max(pmin + 1, Math.round(co.payMax * factor * 10) / 10);
      }
      var majors = info.majors || [];
      var exp = info.exp != null ? info.exp : 0;
      var cert = info.cert || '';
      var tier = jobTierOfNeed(need);
      var headcount = info.headcount || (1 + (hashStr(co.name + pos) % 5));
      var reqText = (need === '不限' ? '学历不限' : '学历' + need + '及以上') +
        (majors.length ? ' · ' + majors.slice(0, 3).join('/') + '等相关专业' : ' · 专业不限') +
        (exp > 0 ? ' · ' + exp + '年以上经验' : ' · 应届可投') + (cert ? ' · 需持' + cert : '') + ' · 社招年龄45岁以下（硕士/博士50岁以下）';
      list.push({
        company: co.name, city: co.city, industry: co.industry,
        deptKey: info.dept, deptName: info.dept, position: pos, careerId: info.careerId,
        cert: cert, needEdu: need, majors: majors, minExp: exp,
        tier: tier.k, tierName: tier.n, tierRank: tier.rank,
        payMin: pmin, payMax: pmax, headcount: headcount, reqText: reqText
      });
    }
    co.positions.forEach(function (pos) { add(pos); });
    /* 公司必需的职能部门（根据行业调整岗位名称；门槛从低到高，多学历多专业覆盖） */
    add('财务会计', { dept: '财务部', careerId: 'accountant', cert: '初级会计职称', need: '大专', majors: ['会计学', '财务管理', '审计学', '金融学', '经济学', '工商管理'], exp: 0, factor: 0.90 });
    add('财务助理', { dept: '财务部', careerId: 'accountant', cert: '', need: '大专', majors: ['会计学', '财务管理', '审计学', '金融学', '经济学', '工商管理'], exp: 0, factor: 0.82 });
    add('人力资源专员', { dept: '人力资源部', careerId: 'hr', cert: '', need: '大专', majors: ['人力资源管理', '心理学', '工商管理', '行政管理', '汉语言文学', '法学'], exp: 0, factor: 0.86 });
    var salesTitle = /金融|保险/.test(co.industry) ? '客户经理' : /互联网|软件|IT|游戏/.test(co.industry) ? '商务拓展经理' : /快消|零售|家电|食品|汽车|新能源/.test(co.industry) ? '区域销售经理' : '市场专员';
    add(salesTitle, { dept: /市场/.test(salesTitle) ? '市场部' : '销售部', careerId: /销售|客户经理|商务/.test(salesTitle) ? 'sales' : 'marketing', cert: /客户经理|渠道/.test(salesTitle) ? '驾驶证' : '', need: '大专', majors: [], exp: 0, factor: 0.88 });
    add('销售代表', { dept: '销售部', careerId: 'sales', cert: '', need: '大专', majors: [], exp: 0, factor: 0.82 });
    var opsTitle = /物流|供应链/.test(co.industry) ? '供应链专员' : /教育/.test(co.industry) ? '课程顾问' : '运营专员';
    add(opsTitle, { dept: /供应链/.test(opsTitle) ? '供应链部' : '运营部', careerId: /供应链/.test(opsTitle) ? 'logistics' : 'marketing', cert: '', need: '大专', majors: /供应链/.test(opsTitle) ? ['物流管理', '供应链管理', '交通运输', '电子商务', '工商管理'] : [], exp: 0, factor: 0.85 });
    add('行政专员', { dept: '综合管理部', careerId: 'soe_staff', cert: '', need: '大专', majors: [], exp: 0, factor: 0.82 });
    add('管理培训生', { dept: '综合管理部', careerId: 'soe_staff', cert: '', need: '本科', majors: [], exp: 0, factor: 0.90 });
    if (co.payMax >= 22 || /金融|能源|汽车|地产|医药|通信/.test(co.industry)) add('法务专员', { dept: '法务部', careerId: 'lawyer', cert: '法律职业资格证', need: '本科', majors: ['法学', '知识产权', '社会工作', '行政管理'], exp: 0, factor: 0.95 });
    if (/互联网|游戏|消费电子|家电|汽车/.test(co.industry)) add('视觉设计师', { dept: '设计部', careerId: 'designer', cert: '', need: '大专', majors: ['视觉传达设计', '工业设计', '动画', '数字媒体艺术', '环境设计', '美术学'], exp: 0, factor: 0.90 });

    /* ===== v16 基础层岗位：初中/中专/高中可投，每家公司都有，不再全不符合 =====
       月薪按公司所在城市定档（约3—6千），专业不限、无证书门槛，晋升走对应职业阶梯。 */
    var cityWage = G.wageFactor(G.cityTier('', co.city));
    function basicPay(seedPos, lo, hi) {
      var jitter = 0.94 + (hashStr(co.name + seedPos) % 13) / 100; /* 0.94—1.06 */
      var mMin = Math.min(5200, Math.max(3000, Math.round(lo * cityWage * jitter / 100) * 100));
      var mMax = Math.min(6000, Math.max(mMin + 500, Math.round(hi * cityWage * jitter / 100) * 100));
      /* payMin/payMax 为系数前年薪(万)：入职按基础层系数0.82折算后月薪落在 mMin—mMax */
      return [Math.round(mMin * 12 / 0.82 / 1000) / 10, Math.round(mMax * 12 / 0.82 / 1000) / 10];
    }
    function addBasic(pos, dept, careerId, need, lo, hi) {
      add(pos, { dept: dept, careerId: careerId, cert: '', need: need, majors: [], exp: 0, payAnnual: basicPay(pos, lo, hi), headcount: 3 + (hashStr(co.name + pos) % 8) });
    }
    var ind = co.industry;
    if (/物流/.test(ind)) {
      addBasic('快递员', '配送部', 'courier', '不限', 4200, 5800);
      addBasic('分拣员', '分拣中心', 'courier', '不限', 3600, 4800);
      addBasic('仓管员', '仓储部', 'logistics', '中专', 3800, 5000);
      addBasic('客服专员', '客户服务部', 'sales_clerk', '不限', 3400, 4600);
    } else if (/金融|保险/.test(ind)) {
      addBasic('客服代表', '客户服务部', 'sales_clerk', '不限', 3600, 5000);
      addBasic('销售助理', '销售部', 'sales', '不限', 3400, 5200);
      addBasic('业务助理', '综合业务部', 'soe_staff', '中专', 3800, 5000);
      addBasic('后勤保障员', '综合管理部', 'security_guard', '不限', 3200, 4200);
    } else if (/教育/.test(ind)) {
      addBasic('课程顾问助理', '销售部', 'sales', '不限', 3400, 5200);
      addBasic('教务助理', '教学部', 'soe_staff', '中专', 3600, 4800);
      addBasic('客服专员', '客户服务部', 'sales_clerk', '不限', 3400, 4600);
      addBasic('行政助理', '综合管理部', 'soe_staff', '不限', 3400, 4600);
    } else if (/互联网|软件|IT|游戏|通信|消费电子/.test(ind)) {
      addBasic('客服专员', '客户服务部', 'sales_clerk', '不限', 3800, 5400);
      addBasic('运营助理', '运营部', 'marketing', '中专', 4000, 5600);
      addBasic('销售助理', '销售部', 'sales', '不限', 3600, 5400);
      addBasic('行政助理', '综合管理部', 'soe_staff', '不限', 3600, 5000);
    } else if (/食品|快消|零售/.test(ind)) {
      addBasic('销售助理', '销售部', 'sales', '不限', 3400, 5200);
      addBasic('理货员', '运营部', 'sales_clerk', '不限', 3200, 4400);
      addBasic('仓管员', '仓储部', 'logistics', '中专', 3600, 4800);
      addBasic('客服专员', '客户服务部', 'sales_clerk', '不限', 3400, 4600);
    } else { /* 制造/能源/建筑/汽车/医药/地产等：操作工、质检、仓管、学徒 */
      addBasic('操作工', '生产部', 'factory_worker', '不限', 4000, 5600);
      addBasic('质检员', '质量部', 'factory_worker', '中专', 4000, 5400);
      addBasic('仓管员', '仓储部', 'logistics', '中专', 3600, 4800);
      addBasic('维修学徒', '设备部', 'mechanic', '不限', 3400, 5000);
      addBasic('保安', '综合管理部', 'security_guard', '不限', 3200, 4200);
    }

    /* ===== v16 硕士/博士层高级岗位：高学历有与之匹配的高级岗，不必降级刷基础岗 ===== */
    var coreMajors = classifyPosition(co.positions[0] || '').majors || [];
    var masterTitle, doctorTitle, seniorDept = '技术研发部', seniorCareer = 'researcher';
    if (/金融|保险/.test(ind)) { masterTitle = /保险/.test(ind) ? '高级精算师' : '高级分析师'; doctorTitle = /保险/.test(ind) ? '首席精算师' : '首席经济师'; seniorDept = '金融业务部'; seniorCareer = 'accountant'; }
    else if (/教育/.test(ind)) { masterTitle = '高级教研员'; doctorTitle = '学科带头人'; seniorDept = '教学部'; seniorCareer = 'teacher_college'; }
    else if (/物流/.test(ind)) { masterTitle = '高级供应链经理'; doctorTitle = '首席供应链专家'; seniorDept = '供应链部'; seniorCareer = 'logistics'; }
    else if (/医药|医疗/.test(ind)) { masterTitle = '高级研究员'; doctorTitle = '研发负责人'; seniorCareer = 'chemist'; }
    else if (/互联网|软件|IT|游戏|通信|消费电子|半导体|显示/.test(ind)) { masterTitle = '高级工程师'; doctorTitle = '首席科学家'; seniorCareer = 'algorithm_engineer'; }
    else if (/制造|汽车|家电|新能源|机械|航空|航天|能源|建筑|基建|地产/.test(ind)) { masterTitle = '高级工程师'; doctorTitle = '首席工程师'; seniorCareer = 'mech_engineer'; }
    else { masterTitle = '高级专员'; doctorTitle = '专家顾问'; seniorDept = '综合管理部'; seniorCareer = 'soe_staff'; }
    add(masterTitle, { dept: seniorDept, careerId: seniorCareer, cert: '', need: '硕士', majors: coreMajors, exp: 1, factor: 1.12, headcount: 1 + (hashStr(co.name + masterTitle) % 3) });
    add('高级专员', { dept: '综合管理部', careerId: 'soe_staff', cert: '', need: '硕士', majors: [], exp: 1, factor: 1.05, headcount: 2 });
    add(doctorTitle, { dept: seniorDept, careerId: seniorCareer, cert: '', need: '博士', majors: coreMajors, exp: 2, factor: 1.30, headcount: 1 });
    return list;
  }

  /* 判断是否符合某岗位入职条件（校招放宽：经验/年龄/证书豁免，证书可入职后考） */
  function evalOpening(s, op, campus) {
    var unmet = [];
    var rank = G.eduRank(s);
    var needRank = op.needEdu === '不限' ? 0 : (G.EDU_RANK[op.needEdu] || 5);
    if (rank < needRank) unmet.push('学历需' + op.needEdu + '及以上（你目前' + s.edu.degree + '）');
    if (!campus) {
      var majorOk = !op.majors.length || op.majors.indexOf(s.edu.major) >= 0 || G.careersForMajor(s.edu.major).indexOf(op.careerId) >= 0;
      /* v7 硕博学历抵经验:硕士抵2年、博士抵4年,专业不对口也可凭学历入围 */
      var eduExp = rank >= 7 ? 4 : rank >= 6 ? 2 : 0;
      var effExp = (s.stat.yearsWorked || 0) + eduExp;
      if (op.cert && G.hasCert(s, op.cert)) majorOk = true; /* 持相关证书解锁岗位：专业不对口也可凭证书入围 */
      if (!majorOk && effExp < 1) unmet.push('专业不对口（需相关专业、相关证书或1年以上经验）');
      if (effExp < op.minExp) unmet.push('需' + op.minExp + '年以上工作经验（硕士学历抵2年、博士抵4年）');
      if (op.cert && !G.hasCert(s, op.cert) && rank < 6) unmet.push('需持' + op.cert);
      if (s.age > (rank >= 6 ? 50 : 45)) unmet.push('年龄超过' + (rank >= 6 ? 50 : 45) + '岁');
    }
    var tier = op.tier ? { k: op.tier, rank: op.tierRank } : jobTierOfNeed(op.needEdu);
    var myTier = G.jobTierForEdu(s);
    return {
      ok: !unmet.length, unmet: unmet,
      certLater: (campus && op.cert && !G.hasCert(s, op.cert)) ? op.cert : '',
      /* v16 匹配标记：本学历层=匹配；低于本层=大材小用（可投，薪资按岗位走） */
      match: tier.k === myTier.k,
      overqualified: tier.rank < myTier.rank,
      needRank: needRank
    };
  }

  /* v16 公司匹配汇总：可投数 / 本学历层匹配数 / 匹配岗位最高预计月薪 */
  G.companyMatchSummary = function (s, co, campus) {
    var openings = genCompanyOpenings(s, co);
    var okCount = 0, matchCount = 0, bestMonthly = 0, bestOkMonthly = 0;
    openings.forEach(function (op) {
      var ev = evalOpening(s, op, campus);
      if (!ev.ok) return;
      okCount++;
      var m = G.openingMonthlyRange(s, op).max;
      if (m > bestOkMonthly) bestOkMonthly = m;
      if (ev.match) { matchCount++; if (m > bestMonthly) bestMonthly = m; }
    });
    return { co: co, openings: openings, okCount: okCount, matchCount: matchCount, bestMonthly: bestMonthly, bestOkMonthly: bestOkMonthly };
  };

  /* v16 公司排序：有匹配岗位优先 → 匹配数多 → 匹配月薪高 → 可投数多。
     从前 12 名里随机抽 limit 家再按匹配度排序，兼顾匹配与每次刷新的多样性。 */
  G.rankCompaniesForJobhunt = function (s, companies, campus, limit) {
    var ranked = companies.map(function (co) { return G.companyMatchSummary(s, co, campus); });
    function score(r) {
      return (r.matchCount > 0 ? 1000000 : 0) + r.matchCount * 10000 + r.bestMonthly + r.okCount * 10;
    }
    ranked.sort(function (a, b) { return score(b) - score(a); });
    limit = limit || 6;
    if (ranked.length <= limit) return ranked;
    var pool = ranked.slice(0, Math.max(limit, 12)), picked = [];
    while (picked.length < limit && pool.length) {
      picked.push(pool.splice(U.int(0, pool.length - 1), 1)[0]);
    }
    picked.sort(function (a, b) { return score(b) - score(a); });
    return picked;
  };

  function hireIntoJob(s, op, campus) {
    if (s.age < 16) { /* 未满16周岁禁止入职 */
      addLog(s, 'work', '你才' + s.age + '岁，未满16周岁，用人单位不能招用，先完成学业。', true);
      if (G.toast) G.toast('未满16周岁，不能入职', 'bad');
      return null;
    }
    var j = makeJob(s, op.careerId, 0);
    j.company = op.company; j.org = op.company;
    j.dept = op.deptName; j.deptKey = op.deptKey; j.position = op.position;
    j.rankName = op.position + ' · ' + op.deptName;
    j.campus = !!campus; j.needEdu = op.needEdu;
    j.jobTier = op.tier || jobTierOfNeed(op.needEdu).k;
    /* v16 薪资系数按岗位层封顶：本科投基础岗只拿基础岗薪资（大材小用），不刷低层岗占便宜 */
    var factor = G.openingSalaryFactor(s, op);
    var annual = U.finite(U.rand(U.finite(op.payMin, 5), U.finite(op.payMax, 10)) * factor, 5);
    var full = Math.max(2500, Math.round(annual * 10000 / 12 / 100) * 100);
    if (!isFinite(full)) full = 5000;
    var certBonus = (op.cert && G.hasCert(s, op.cert)) ? 0.08 : ((s.certs || []).some(function (c) { var r = CERT_RULES[c.name]; return r && r.careers.indexOf(op.careerId) >= 0; }) ? 0.05 : 0);
    if (certBonus) full = Math.round(full * (1 + certBonus) / 100) * 100; /* 证书红利：持证入职薪资加成 */
    var campusBonus = campus ? Math.min(0.15, campusScoreOf(s) / 600) : 0; /* 批次4校招挂钩 */
    if (campusBonus > 0.01) full = Math.round(full * (1 + campusBonus) / 100) * 100;
    j.salaryBase = full;
    j.salary = Math.round(full * 0.8);
    j.probation = true; j.regular = false;
    j.probationTotal = campus ? 6 : 3; j.probationMonths = 0; j.probAcc = 0; j.probationExtends = 0;
    j.certNeed = (op.cert && !G.hasCert(s, op.cert)) ? op.cert : '';
    j.insured = true; j.perf = 60;
    s.job = j; s.phase = 'work';
    if (s.flags) s.flags.unemployedMonths = 0; /* v16 就业后待业月数清零 */
    stopUnemploymentOnJob(s);
    addLog(s, 'work', '你通过' + (op.fallback ? '基础就业渠道' : campus ? '校园招聘' : '社会招聘') + '入职' + op.company + '·' + op.deptName + '·' + op.position + '（' + (op.tierName || '') + '，薪资系数 ×' + factor.toFixed(2) + '）。转正后月薪 ¥' + U.money(full) + '，试用期按 80% 发放即 ¥' + U.money(j.salary) + '。' +
      (campus ? '试用期/实习期 ' + j.probationTotal + ' 个月，考核≥62分转正' : '试用期 ' + j.probationTotal + ' 个月，考核≥62分转正') +
      (campusBonus > 0.01 ? '，校园综合分' + campusScoreOf(s) + '带来薪资加成' + Math.round(campusBonus * 100) + '%' : '') +
      (j.certNeed ? '，且须取得「' + j.certNeed + '」' + (campus ? '（校招可入职后考）' : '') : '') + '。', true);
    s.jobHistory.push({ year: s.date.y, text: '入职' + op.company + ' · ' + op.deptName + ' · ' + op.position + '（' + (campus ? '校招' : '社招') + '）' });
    return j;
  }

  function openCompanyJobs(s, co, campus, backFn) {
    var openings = genCompanyOpenings(s, co);
    /* v16 排序：可投在前，本学历层匹配优先，其次接近本层的低层岗（大材小用靠后）；
       不符合的按门槛从低到高排，方便看清差哪一层。 */
    var decorated = openings.map(function (op) { return { op: op, ev: evalOpening(s, op, campus) }; });
    decorated.sort(function (a, b) {
      if (a.ev.ok !== b.ev.ok) return a.ev.ok ? -1 : 1;
      if (a.ev.ok) {
        if (a.ev.match !== b.ev.match) return a.ev.match ? -1 : 1;
        if (b.op.tierRank !== a.op.tierRank) return b.op.tierRank - a.op.tierRank;
        return b.op.payMax - a.op.payMax;
      }
      if (a.op.tierRank !== b.op.tierRank) return a.op.tierRank - b.op.tierRank;
      return b.op.payMax - a.op.payMax;
    });
    var okCount = decorated.filter(function (x) { return x.ev.ok; }).length;
    var matchCount = decorated.filter(function (x) { return x.ev.ok && x.ev.match; }).length;
    var opts = decorated.map(function (x) {
      var op = x.op, ev = x.ev;
      var mr = G.openingMonthlyRange(s, op);
      var tag = !ev.ok ? '不符合' : ev.match ? '学历匹配' : '可投·大材小用';
      return {
        t: op.deptName + ' · ' + op.position,
        d: op.tierName + ' · 招 ' + op.headcount + ' 人 · 预计转正月薪 ¥' + U.money(mr.min) + '-' + U.money(mr.max) + ' · ' + op.reqText + ' ｜ ' +
          (ev.ok ? (ev.match ? '与你的' + s.edu.degree + '学历匹配' : '可投递（大材小用，薪资按岗位走）') + (ev.certLater ? '，' + ev.certLater + '可入职后考' : '') : '不符合：' + ev.unmet.join('、')),
        note: tag,
        disabled: !ev.ok,
        disabledReason: ev.ok ? '' : '不符合：' + ev.unmet.join('、'),
        op: op
      };
    });
    if (backFn) opts.push({ t: '← 返回上一级', d: '重新选择公司/去向', back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消应聘', eyebrow: (campus ? '校 园 招 聘' : '社 会 招 聘') + ' · ' + co.name, title: co.name + ' 在招岗位（' + openings.length + ' 个，可投 ' + okCount + ' 个）',
      desc: co.industry + ' · ' + co.city + '。岗位按学历分五层（基础/大专/本科/硕士/博士），已按你的' + s.edu.degree + '学历排序：可投 ' + okCount + ' 个，其中本层匹配 ' + matchCount + ' 个排在最前。' +
        (campus ? '校招只看学历，经验/年龄/证书放宽，证书可先入职后考。' : '社招须同时满足学历、专业、工作经验、证书与年龄要求；基础岗位学历不限/中专、专业不限。') +
        '薪资按岗位层走，高学历投低层岗位不加薪。入职后均有 ' + (campus ? '6' : '3') + ' 个月试用期/实习期，考核通过才能转正。' + G.eduUpgradeHint(s),
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return backFn();
        var ev = evalOpening(s, opt.op, campus);
        if (!ev.ok) {
          if (!campus) s.flags.jobhuntCooldownUntilMonth = s.date.y * 12 + s.date.m; /* v13 求职失败冷却:本月不再刷公司,下月再投 */
          if (G.toast) G.toast('未通过筛选：' + ev.unmet.join('、') + (campus ? '' : '。本月求职先告一段落，下个月再投递。'), 'bad');
          addLog(s, 'work', '你投递了' + co.name + '·' + opt.op.deptName + '·' + opt.op.position + '，但不符合入职条件：' + ev.unmet.join('、') + '。' + (campus ? '可稍后重新参加校招。' : '本月求职先告一段落，下个月再投递。'));
          return; /* v13 不重开列表困住玩家 */
        }
        hireIntoJob(s, opt.op, campus);
      }
    };
  }
  G.genCompanyOpenings = genCompanyOpenings;
  G.evalOpening = evalOpening;
  G.afterGraduate = afterGraduate;

  /* ===== v16 待业兜底：长期待业/金钱为负/超社招年龄时，零工·劳务·社区岗位始终有出路 ===== */
  G.fallbackJobEligible = function (s) {
    s = s || G.state;
    if (!s || s.job || s.biz || G.isStudent(s) || s.age < 18 || (s.flags && s.flags.retired)) return false;
    var ageLimit = G.eduRank(s) >= 6 ? 50 : 45;
    return G.unemployedMonthsOf(s) >= 6 || (s.st && s.st.money < 0) || s.age > ageLimit;
  };
  G.fallbackOpenings = function (s) {
    var wf = G.wageFactor(s.loc.tier);
    function mk(company, dept, pos, careerId, lo, hi) {
      var mMin = Math.min(5200, Math.max(3000, Math.round(lo * wf / 100) * 100));
      var mMax = Math.min(6000, Math.max(mMin + 400, Math.round(hi * wf / 100) * 100));
      return {
        company: company, city: s.loc.city, industry: '基础就业', deptKey: dept, deptName: dept,
        position: pos, careerId: careerId, cert: '', needEdu: '不限', majors: [], minExp: 0,
        tier: 'basic', tierName: '基础岗位', tierRank: 3, fallback: true,
        payMin: Math.round(mMin * 12 / 0.82 / 1000) / 10,
        payMax: Math.round(mMax * 12 / 0.82 / 1000) / 10,
        headcount: 5, reqText: '学历不限 · 专业不限 · 应届可投'
      };
    }
    return [
      mk('社区就业服务站', '社区服务', '社区网格员', 'social_worker', 3400, 4600),
      mk('零工市场', '仓储物流', '仓储分拣员', 'courier', 3800, 5200),
      mk('劳务派遣公司', '后勤服务', '保洁/保安', 'security_guard', 3200, 4400),
      mk('同城配送站点', '配送部', '快递/外卖配送员', 'rider', 4200, 6000)
    ];
  };
  function openFallbackJobs(s) {
    var openings = G.fallbackOpenings(s);
    var reason = s.st.money < 0 ? '你目前金钱为负（¥' + U.money(s.st.money) + '），先就业止血最重要。'
      : G.unemployedMonthsOf(s) >= 6 ? '你已待业 ' + G.unemployedMonthsOf(s) + ' 个月，基础就业渠道已开放。'
      : '社招年龄已超上限，基础就业渠道仍可就业。';
    return beginChoice(s, {
      cancellable: true, cancelLabel: '暂不就业',
      eyebrow: '基 础 就 业', title: '零工 / 劳务 / 社区岗位',
      desc: reason + '以下岗位学历不限、专业不限，入职后有试用期，晋升走对应职业阶梯；就业后可边工作边自考/考证提升，再跳到更高层岗位。' + G.eduUpgradeHint(s),
      options: openings.map(function (op) {
        var mr = G.openingMonthlyRange(s, op);
        return {
          t: op.company + ' · ' + op.position,
          d: '基础岗位 · 预计转正月薪 ¥' + U.money(mr.min) + '-' + U.money(mr.max) + ' · 学历不限 · 专业不限',
          note: '可直接入职', op: op
        };
      }),
      onPick: function (i, opt) { hireIntoJob(s, opt.op, false); }
    });
  }
  G.openFallbackJobs = openFallbackJobs;

  /* 试用期/实习期按月考核 */
  function updateProbation(s, job) {
    job.probationMonths = (job.probationMonths || 0) + 1;
    var certOk = !job.certNeed || G.hasCert(s, job.certNeed);
    var monthly = U.clamp(45 + (job.perf || 60) * 0.4 + (s.attrs.int + s.attrs.eq + s.attrs.con) / 30 + (job.certNeed && certOk ? 12 : 0) + U.rand(-6, 10), 0, 100);
    job.probAcc = (job.probAcc || 0) + monthly;
    if (job.probationMonths >= (job.probationTotal || 3)) {
      var avg = Math.round(job.probAcc / job.probationMonths);
      job.probationAvg = avg;
      if (avg >= 62 && certOk) {
        job.probation = false; job.regular = true;
        job.salary = job.salaryBase;
        addLog(s, 'work', '试用期/实习期考核通过（平均 ' + avg + ' 分），你正式转正为' + job.company + '·' + job.dept + '的' + job.position + '，月薪恢复为 ¥' + U.money(job.salaryBase) + '。', true);
        if (s.honors) s.honors.push({ name: '转正 · ' + job.company + job.position, year: s.date.y, age: s.age });
        if (G.toast) G.toast('考核通过，正式转正！', 'good');
      } else {
        job.probationExtends = (job.probationExtends || 0) + 1;
        var why = !certOk ? '未取得岗位要求的「' + job.certNeed + '」' : '考核平均仅 ' + avg + ' 分（需≥62）';
        if (job.probationExtends >= 2) {
          /* 试用期规则单独说明：试用期两次考核不通过解除合同，不适用转正后辞退的2n+1补偿 */
          if (G.snapshotJob) G.snapshotJob(s);
          addLog(s, 'work', '试用期再次考核未通过（' + why + '），公司决定不予转正并解除劳动合同。试用期解除不适用转正后辞退的 2n+1 补偿，你进入待业状态，可重新找工作。', true);
          if (G.toast) G.toast('试用期未通过，被辞退', 'bad');
          s.job = null; s.phase = 'work';
          if (s.flags) s.flags.unemployedMonths = 0;
        } else {
          job.probationTotal = (job.probationTotal || 3) + 3;
          job.probAcc = 0; job.probationMonths = 0;
          addLog(s, 'work', '试用期考核未通过（' + why + '），公司决定延长试用期 3 个月。' + (certOk ? '' : '请尽快考取「' + job.certNeed + '」，') + '延长期考核达标后才能转正。', true);
          if (G.toast) G.toast('试用期延长3个月：' + why, 'bad');
        }
      }
    }
  }
  G.updateProbation = updateProbation;

  /* ===== v16 企业辞退：绩效改进期预警 → 仍不达标才辞退，补偿 2n+1 =====
     n = 本公司工作年限：不满半年按0.5年，半年以上不满1年按1年；
     每满1年计1年，余数不满半年按0.5年、半年以上按1年（劳动法口径）。
     补偿 = 转正月薪 × (2n+1)，辞退时一次性到账。
     试用期单独规则：试用期考核两次不通过解除合同，不适用2n+1（见 updateProbation）。 */
  G.severanceYears = function (months) {
    months = Math.max(0, Math.floor(U.finite(months, 0)));
    if (months < 6) return 0.5;
    var years = Math.floor(months / 12), rem = months % 12;
    if (rem === 0) return years;
    return years + (rem < 6 ? 0.5 : 1);
  };
  G.severanceCompensation = function (job) {
    var months = Math.max(0, Math.floor(U.finite(job && (job.totalMonths != null ? job.totalMonths : job.months), 0)));
    var n = G.severanceYears(months);
    var monthly = Math.max(0, Math.round(U.finite(job && (job.salaryBase || job.salary), 0)));
    var multiple = 2 * n + 1;
    return { months: months, n: n, monthly: monthly, multiple: multiple, amount: Math.round(monthly * multiple) };
  };
  function isCompanyJob(job) {
    return !!(job && job.company && job.special !== 'civil' && job.special !== 'biz' &&
      (job.cat === 'enterprise' || job.cat === 'skill'));
  }
  G.isCompanyJob = isCompanyJob;
  /* 能力与岗位严重不匹配：学历低于岗位要求（旧存档）/岗位证书长期缺失 */
  function severeMismatch(s, job) {
    var needRank = job.needEdu && job.needEdu !== '不限' ? (G.EDU_RANK[job.needEdu] || 0) : 0;
    if (needRank && G.eduRank(s) < needRank) return '学历与岗位要求严重不匹配';
    if (job.certNeed && !G.hasCert(s, job.certNeed)) return '岗位证书「' + job.certNeed + '」长期缺失';
    return '';
  }
  /* 年度绩效评估后调用：不达标先预警进改进期，绝不无预警直接辞退 */
  G.companyPerformanceReview = function (s) {
    var job = s && s.job;
    if (!isCompanyJob(job) || job.probation || (s.flags && s.flags.retired)) return null;
    var perf = Math.round(U.finite(job.perf, 60));
    var mismatch = severeMismatch(s, job);
    if (perf >= 45 && !mismatch) {
      job.badPerfStreak = 0;
      return null;
    }
    job.badPerfStreak = (job.badPerfStreak || 0) + 1;
    if (!job.pip) {
      var months = mismatch ? 3 : 6;
      job.pip = { monthsLeft: months, total: months, acc: 0, count: 0, reason: mismatch || ('年度绩效考核 ' + perf + ' 分不达标') };
      addLog(s, 'work', '【绩效预警】' + job.company + '人力资源部约谈你：' + job.pip.reason + '，公司决定对你启动 ' + months + ' 个月绩效改进期（PIP）。改进期内考核达标可解除预警；仍不达标，公司将依法解除劳动合同并支付 2n+1 补偿。', true);
      if (G.toast) G.toast('绩效预警：进入' + months + '个月改进期', 'bad');
      return job.pip;
    }
    return job.pip;
  };
  /* 改进期按月考核：达标解除预警，期满仍不达标辞退并支付2n+1 */
  function updatePerformanceImprovement(s, job) {
    if (!isCompanyJob(job) || !job.pip || job.probation) return;
    var pip = job.pip;
    var monthly = U.clamp(38 + (job.perf || 60) * 0.35 + (s.attrs.int + s.attrs.eq + s.attrs.con) / 36 + U.rand(-5, 8), 0, 100);
    pip.acc = (pip.acc || 0) + monthly;
    pip.count = (pip.count || 0) + 1;
    pip.monthsLeft = Math.max(0, (pip.monthsLeft || 0) - 1);
    job.pipAvg = Math.round(pip.acc / pip.count);
    if (pip.monthsLeft > 0) return;
    var avg = job.pipAvg;
    job.pip = null;
    if (avg >= 55 && !severeMismatch(s, job)) {
      job.badPerfStreak = 0;
      job.perf = Math.max(job.perf || 60, 55);
      addLog(s, 'work', '绩效改进期考核通过（平均 ' + avg + ' 分），' + job.company + '解除绩效预警，你继续留任' + (job.position || job.rankName) + '。', true);
      if (G.toast) G.toast('绩效改进通过，解除预警', 'good');
      return;
    }
    G.dismissCompanyEmployee(s, '绩效改进期考核仍不达标（平均 ' + avg + ' 分，需≥55分' +
      (severeMismatch(s, job) ? '；' + severeMismatch(s, job) : '') + '）');
  }
  G.updatePerformanceImprovement = updatePerformanceImprovement;
  /* 辞退并支付2n+1：一次性到账，纪事写明计算过程，之后进入待业可重新求职 */
  G.dismissCompanyEmployee = function (s, reason) {
    var job = s && s.job;
    if (!job) return null;
    var comp = G.severanceCompensation(job);
    var company = job.company || job.org || '公司';
    var position = job.position || job.rankName || job.name || '';
    if (G.snapshotJob) G.snapshotJob(s);
    s.st.money = U.finite(s.st.money, 0) + comp.amount;
    s.flags.lastSeverance = {
      company: company, position: position, months: comp.months, n: comp.n,
      monthly: comp.monthly, multiple: comp.multiple, amount: comp.amount,
      year: s.date.y, month: s.date.m
    };
    s.flags.dismissed = (s.flags.dismissed || 0) + 1;
    s.flags.unemployedMonths = 0;
    s.job = null; s.phase = 'work';
    s.st.stress = U.clamp((s.st.stress || 0) + 10, 0, 100);
    addLog(s, 'work', '【辞退补偿到账】' + company + '因' + reason + '，依法解除与你的劳动合同（' + position + '）。' +
      '补偿按 2n+1 计算：你在本公司工作 ' + comp.months + ' 个月，折算 n=' + comp.n + ' 年' +
      '（不满半年按0.5年、半年以上不满1年按1年），转正月薪 ¥' + U.money(comp.monthly) +
      ' × (2×' + comp.n + '+1=' + comp.multiple + ') = ¥' + U.money(comp.amount) +
      '，已一次性到账。你进入待业状态，可通过「主动行动」重新找工作。', true);
    s.jobHistory.push({ year: s.date.y, text: '被' + company + '辞退（' + position + '），获2n+1补偿 ¥' + U.money(comp.amount) });
    if (G.toast) G.toast('被辞退，2n+1补偿 ¥' + U.money(comp.amount) + ' 已到账', 'bad');
    /* 批次3：辞退常伴随加班费/年终奖争议，可走劳动维权流程追回 */
    if (U.chance(0.35)) spawnDispute(s, 'labor', Math.round((comp.monthly || 6000) * U.rand(1.5, 3)), company, '公司辞退时未结清你的加班费与年终奖。');
    return comp;
  };

  function guessCareerFromPosition(pos, majors, majorName) {
    if (/算法/.test(pos)) return 'algorithm_engineer';
    if (/开发|软件|后端|前端|客户端/.test(pos)) return 'programmer';
    if (/产品/.test(pos)) return 'product_manager';
    if (/设计|美术/.test(pos)) return 'designer';
    if (/运营|市场|品牌|采销/.test(pos)) return 'marketing';
    if (/销售|客户经理/.test(pos)) return 'sales';
    if (/财务|会计|金融科技|风险|精算/.test(pos)) return 'accountant';
    if (/柜员/.test(pos)) return 'banker';
    if (/电气|电控|电子|硬件|嵌入式|工艺|设备|结构|整车|电池/.test(pos)) return 'mech_engineer';
    if (/土木|施工|造价|工程管理/.test(pos)) return 'civil_engineer';
    if (/教师|教研/.test(pos)) return majors[0] || 'teacher_junior';
    if (/研究|研发/.test(pos)) return 'researcher';
    if (/物流|仓储|配送|供应链/.test(pos)) return 'logistics';
    if (/管培/.test(pos)) return 'soe_staff';
    return majors[0] || 'soe_staff';
  }

  /* ---------------- 岗位构造 ---------------- */
  function isLeaderTitle(n) {
    return /副科长|科长|副处长|处长|副厅长|厅长|副省长|省长|副局长|局长|副县长|县长|副市长|市长|副司长|司长|副部长|部长|副镇长|镇长|国务委员|副总理|总理|书记/.test(n);
  }

  function makeJob(s, careerId, rankI) {
    var def = G.CAREERS[careerId];
    if (!def) def = G.CAREERS['soe_staff'];
    var idx = rankI || 0;
    var step = def.ladder[Math.min(idx, def.ladder.length - 1)];
    var tierF = G.wageFactor(s.loc.tier);
    var salary = Math.round(step.pay * tierF);
    var track = '';
    if (def.tracks) track = U.pick(def.tracks);
    else if (G.CAREER_TRACKS && G.CAREER_TRACKS[careerId]) track = U.pick(G.CAREER_TRACKS[careerId]);
    var rankName = step.n;
    if (def.special === 'officer' && step.post) rankName = step.n + '（' + step.post + '）';
    return {
      id: careerId, name: def.name, cat: def.cat, ladder: def.ladder,
      rankI: idx, rankName: rankName, basePay: step.pay, salary: salary, salaryBase: salary,
      org: '', company: '', months: 0, totalMonths: 0, posMonths: 0,
      leader: isLeaderTitle(step.n),
      concurrent: [], special: def.special || '', track: track, perf: 60, examPending: false,
      insured: !(def.special === 'biz' || def.cat === 'free'),
      startYear: s.date.y
    };
  }
  G.makeJob = makeJob;

  /* ==========================================================
     公务员体系：职级并行 + 领导职务 + 级别（1—27）
     ========================================================== */
  /* ==========================================================
     v14 职务 / 级别 / 单位对应逻辑
     原则：职务由「机关类型 + 机关层级 + 职务层次 + 所在单位」共同决定；
     晋升到领导机关职务（副县长/县长/副市长/市长/副省长/省长等）时单位同步
     变更为对应领导机关，不再出现「人在县教育局当县长」；县长（县政府）与
     县委书记（县委）是两个不同职务，分别按政府/党委系统生成，不再合并显示。
     ========================================================== */
  /* 各职务层次任职时的起始级别（1-27，数字越小越高）：落在对应级别区间内且
     不取区间最低档，如县处级正职（12-18级）任县长起始16级，而非18级。 */
  G.CIVIL_POS_ENTRY_LV = [22, 20, 18, 16, 14, 12, 10, 8, 4, 1];
  /* 职务对应的最低职级（任职时职级自动跟进，不倒挂；不改变晋升资格门槛 rankNeed） */
  var CIVIL_POS_MIN_RANK = [2, 3, 5, 6, 8, 9, 10, 11, 11, 11]; /* v22 职级跟进下限全表:乡科副四级主任科员→厅局正一级调研员→省部副二级巡视员→省部正以上一级巡视员,防职务职级倒挂 */
  G.CIVIL_POS_MIN_RANK = CIVIL_POS_MIN_RANK;

  /* 单位简称：县教育局→教育局，市发展和改革委员会→发改委，县委组织部→组织部 */
  function civilDeptShort(org) {
    var o = String(org || '');
    o = o.replace(/发展和改革委员会$/, '发改委').replace(/发展和改革局$/, '发改局')
      .replace(/住房和城乡建设局$/, '住建局').replace(/住房和城乡建设厅$/, '住建厅').replace(/住房和城乡建设部$/, '住建部')
      .replace(/人力资源和社会保障局$/, '人社局').replace(/人力资源和社会保障厅$/, '人社厅').replace(/人力资源和社会保障部$/, '人社部')
      .replace(/卫生健康局$/, '卫健局').replace(/卫生健康委员会$/, '卫健委').replace(/国家卫生健康委员会$/, '国家卫健委')
      .replace(/市场监督管理局$/, '市场监管局').replace(/市场监督管理厅$/, '市场监管厅').replace(/国家市场监督管理总局$/, '市场监管总局')
      .replace(/农业农村局$/, '农业农村局').replace(/生态环境局$/, '生态环境局');
    return o;
  }
  /* 部门正职/副职称谓后缀：局→局长、厅→厅长、部→部长、委员会→主任、办公室→主任、法院→院长… */
  function civilHeadSuffix(org, deputy) {
    var o = String(org || '');
    var head = '主任';
    if (/法院$/.test(o)) head = '院长';
    else if (/检察院$/.test(o)) head = '检察长';
    else if (/公安局$|公安厅$|公安部$/.test(o)) head = o.slice(-1) === '局' ? '局长' : o.slice(-1) === '厅' ? '厅长' : '部长';
    else if (/局$/.test(o)) head = '局长';
    else if (/厅$/.test(o)) head = '厅长';
    else if (/部$/.test(o) && !/组织部$|宣传部$|统战部$|政法委$/.test(o)) head = '部长';
    else if (/组织部$|宣传部$|统战部$/.test(o)) head = '部长';
    else if (/纪委|监委/.test(o)) head = '书记';
    else if (/工商联$/.test(o)) head = '主席';
    else if (/委员会$|办公室$|办公厅$|研究室$|主席团/.test(o)) head = '主任';
    return deputy ? '副' + head : head;
  }
  function civilDeptTitle(org, deputy) { return civilDeptShort(org) + civilHeadSuffix(org, deputy); }

  /* 领导机关（非部门）职务表：orgType → orgLevel → posI → [单位, 职务]
     未列出的 posI 表示在部门内任职（{org} 保留原单位，职务按部门称谓生成）。 */
  var CIVIL_LEADING_POSTS = {
    gov: {
      1: { 0: ['乡镇人民政府', '副镇长'], 1: ['乡镇人民政府', '镇长'] },
      2: { 2: ['县人民政府', '副县长'], 3: ['县人民政府', '县长'] },
      3: { 4: ['市人民政府', '副市长'], 5: ['市人民政府', '市长'] },
      4: { 6: ['省人民政府', '副省长'], 7: ['省人民政府', '省长'] },
      5: { 8: ['国务院', '国务委员'], 9: ['国务院', '国务院总理'] }
    },
    party: {
      1: { 0: ['乡镇党委', '乡镇党委副书记'], 1: ['乡镇党委', '乡镇党委书记'] },
      2: { 2: ['中共县委', '县委副书记'], 3: ['中共县委', '县委书记'] },
      3: { 4: ['中共市委', '市委副书记'], 5: ['中共市委', '市委书记'] },
      4: { 6: ['中共省委', '省委副书记'], 7: ['中共省委', '省委书记'] },
      5: { 8: ['中共中央', '中央政治局常委'], 9: ['中共中央', '中共中央总书记'] }
    },
    npc: {
      1: { 0: ['乡镇人大主席团', '乡镇人大副主席'], 1: ['乡镇人大主席团', '乡镇人大主席'] },
      2: { 2: ['县人大常委会', '县人大常委会副主任'], 3: ['县人大常委会', '县人大常委会主任'] },
      3: { 4: ['市人大常委会', '市人大常委会副主任'], 5: ['市人大常委会', '市人大常委会主任'] },
      4: { 6: ['省人大常委会', '省人大常委会副主任'], 7: ['省人大常委会', '省人大常委会主任'] },
      5: { 8: ['全国人大常委会', '全国人大常委会副委员长'], 9: ['全国人大常委会', '全国人大常委会委员长'] }
    },
    cppcc: {
      2: { 2: ['县政协', '县政协副主席'], 3: ['县政协', '县政协主席'] },
      3: { 4: ['市政协', '市政协副主席'], 5: ['市政协', '市政协主席'] },
      4: { 6: ['省政协', '省政协副主席'], 7: ['省政协', '省政协主席'] },
      5: { 8: ['全国政协', '全国政协副主席'], 9: ['全国政协', '全国政协主席'] }
    },
    court: {
      2: { 2: ['县人民法院', '县人民法院副院长'], 3: ['县人民法院', '县人民法院院长'] },
      3: { 4: ['市中级人民法院', '市中级人民法院副院长'], 5: ['市中级人民法院', '市中级人民法院院长'] },
      4: { 6: ['省高级人民法院', '省高级人民法院院长'], 7: ['中共省委政法委员会', '省委政法委书记'] },
      5: { 8: ['最高人民法院', '最高人民法院常务副院长'], 9: ['最高人民法院', '最高人民法院院长'] }
    },
    proc: {
      2: { 2: ['县人民检察院', '县人民检察院副检察长'], 3: ['县人民检察院', '县人民检察院检察长'] },
      3: { 4: ['市人民检察院', '市人民检察院副检察长'], 5: ['市人民检察院', '市人民检察院检察长'] },
      4: { 6: ['省人民检察院', '省人民检察院检察长'], 7: ['中共省委政法委员会', '省委政法委书记'] },
      5: { 8: ['最高人民检察院', '最高人民检察院常务副检察长'], 9: ['最高人民检察院', '最高人民检察院检察长'] }
    },
    democratic: {
      3: { 4: [null, '市委会副主委'], 5: [null, '市委会主委'] },
      4: { 6: [null, '省委会副主委'], 7: [null, '省委会主委'] },
      5: { 8: [null, '中央副主席'], 9: [null, '中央主席'] }
    },
    fed: {
      3: { 4: ['市工商联', '市工商联副主席'], 5: ['市工商联', '市工商联主席'] },
      4: { 6: ['省工商联', '省工商联副主席'], 7: ['省工商联', '省工商联主席'] },
      5: { 8: ['全国工商联', '全国工商联副主席'], 9: ['全国工商联', '全国工商联主席'] }
    }
  };
  /* 部门内职务：按机关层级确定内设机构层级称谓 */
  function civilDeptPost(job, posI) {
    var org = job.org || '';
    var lv = job.orgLevel || 2;
    var short = civilDeptShort(org);
    if (job.orgType === 'court' || job.orgType === 'proc') {
      var isCourt = job.orgType === 'court';
      var chief = isCourt ? '庭长' : '检察部主任';
      var viceChief = isCourt ? '副院长' : '副检察长';
      var committee = isCourt ? '审判委员会专职委员' : '检察委员会专职委员';
      if (lv <= 3) {
        if (posI <= 0) return short + '副' + chief;
        if (posI === 1) return short + chief;
        if (posI === 2) return short + committee;
        return short + viceChief;
      }
      if (lv === 4) {
        if (posI <= 2) return short + '副处长';
        if (posI === 3) return short + '处长';
        if (posI === 4) return short + chief;
        return short + viceChief;
      }
      if (posI <= 2) return short + '副处长';
      if (posI === 3) return short + '处长';
      if (posI === 4) return short + '副' + chief;
      if (posI === 5) return short + chief;
      if (posI === 6) return short + committee;
      return short + viceChief;
    }
    if (job.orgType === 'democratic' || job.orgType === 'fed') {
      if (lv <= 2) return civilDeptTitle(org, posI <= 0);
      if (lv === 3) {
        if (posI <= 0) return short + '副科长';
        if (posI === 1) return short + '科长';
        return short + (posI === 2 ? '副秘书长' : '秘书长');
      }
      if (lv === 4) {
        if (posI <= 2) return short + '副处长';
        if (posI === 3) return short + '处长';
        return short + (posI === 4 ? '副秘书长' : '秘书长');
      }
      if (posI <= 3) return short + (posI <= 2 ? '副处长' : '处长');
      if (posI <= 5) return short + (posI === 4 ? '副局长' : '局长');
      return short + (posI === 6 ? '副秘书长' : '秘书长');
    }
    if (job.orgType === 'party' && lv >= 3) {
      /* 党委工作部门：市委组织部部长为厅局级副职、省委组织部部长为省部级副职，
         故部门正职前一档为常务副部长/副主任 */
      if (lv === 3 && posI === 3) return short + '常务' + civilHeadSuffix(org, true);
      if (lv === 4 && posI === 5) return short + '常务' + civilHeadSuffix(org, true);
    }
    if (job.orgType === 'gov' && lv === 5 && /国务院办公厅$/.test(org) && posI >= 6) {
      return posI === 6 ? '国务院副秘书长' : '国务院秘书长';
    }
    if (G.isPoliceOrg && G.isPoliceOrg(org)) {
      /* 公安细化：派出所所长/分局大队长/市局支队长/省厅总队长/公安部局长(司局) */
      if (lv === 1) return posI <= 0 ? '公安派出所副所长' : '公安派出所所长';
      if (lv === 2) return posI <= 0 ? short + '副局长' : posI === 1 ? short + '局长' : civilDeptTitle(org, posI === 2);
      if (lv === 3) {
        if (posI <= 0) return short + '支队副支队长';
        if (posI === 1) return short + '支队长';
        return civilDeptTitle(org, posI === 2);
      }
      if (lv === 4) {
        if (posI <= 2) return short + '总队副总队长';
        if (posI === 3) return short + '总队长';
        return civilDeptTitle(org, posI === 4);
      }
      if (posI <= 2) return short + '副处长';
      if (posI === 3) return short + '处长';
      if (posI === 4) return short + '副局长';
      if (posI === 5) return short + '局长';
      return civilDeptTitle(org, posI === 6);
    }
    if (lv <= 2) return civilDeptTitle(org, posI <= 0); /* 县局：副局长→局长 */
    if (lv === 3) { /* 市局内设科室→局领导 */
      if (posI <= 0) return short + '副科长';
      if (posI === 1) return short + '科长';
      return civilDeptTitle(org, posI === 2);
    }
    if (lv === 4) { /* 省厅内设处室→厅领导 */
      if (posI <= 2) return short + '副处长';
      if (posI === 3) return short + '处长';
      return civilDeptTitle(org, posI === 4);
    }
    /* 中央部委内设处室→司局→部领导 */
    if (posI <= 2) return short + '副处长';
    if (posI === 3) return short + '处长';
    if (posI === 4) return short + '副司长';
    if (posI === 5) return short + '司长';
    return civilDeptTitle(org, posI === 6);
  }
  /* 给定 job 与目标 posI，返回自洽的 {org, title}；org 为 null 表示保留原单位 */
  G.civilPostFor = function (job, posI) {
    if (!job || posI == null || posI < 0) return { org: job ? job.org : '', title: '' };
    /* v22 常委分工单列:纪委书记/组织部长等以分工称谓任职(县委常委、纪委书记) */
    if (job.committeeRole && posI === job.posI) return { org: job.org || '', title: job.committeeRole };
    var type = job.orgType || 'gov';
    var lv = job.orgLevel || 2;
    /* 街道办事处特殊称谓 */
    if (type === 'gov' && lv === 1 && /街道/.test(job.org || '')) {
      return { org: '街道办事处', title: posI <= 0 ? '街道办事处副主任' : '街道办事处主任' };
    }
    if (G.isPoliceOrg && G.isPoliceOrg(job.org) && lv === 1) return { org: job.org, title: civilDeptPost(job, posI) };
    var table = (CIVIL_LEADING_POSTS[type] || {})[lv] || {};
    if (table[posI]) {
      var org = table[posI][0];
      var title = table[posI][1];
      if (!org) { /* 民主党派：单位保留具体党派机关，职务带党派名 */
        org = job.org || '';
        var partyShort = String(org).replace(/(市委会|省委会|中央机关)$/, '');
        title = partyShort + title;
      }
      return { org: org, title: title };
    }
    return { org: job.org || '', title: civilDeptPost(job, posI) };
  };
  G.civilPostTitleFor = function (job, posI) { return G.civilPostFor(job, posI).title; };
  G.isPoliceOrg = function (org) { return /公安/.test(String(org || '')); };
  /* 警衔：按职级/职务层次对应（警员→警司→警督→警监→总警监） */
  G.policeRankOf = function (job) {
    if (!job || !G.isPoliceOrg(job.org)) return '';
    var i = Math.max(job.rankI || 0, (job.posI == null ? -1 : job.posI) + 2);
    if ((job.posI || -1) >= 8) i = 11;
    if ((job.posI || -1) >= 9) i = 12;
    return (G.POLICE_RANKS || [])[U.clamp(i, 0, 12)] || '';
  };
  /* 现任职务全称：工作地 + 职务（如XX市公安局副局长、XX县委书记）；无领导职务标单位+职级 */
  G.civilFullTitle = function (s, job) {
    job = job || (s && s.job);
    if (!job || job.special !== 'civil') return '';
    var w = s && G.workLocOf ? G.workLocOf(s) : null;
    var place = '';
    if (w) place = job.orgLevel >= 5 ? '' : job.orgLevel === 4 ? w.prov : job.orgLevel === 3 ? w.city : w.county;
    var title = job.posTitle || ((job.org || '') + (job.rankTitle || ''));
    if (!title) return '';
    if (place && title.indexOf(place) !== 0 && !/^(中央|全国|国务院|最高|国家|中共中央)/.test(title)) {
      /* 单位名带层级前缀（市公安局/县委书记）时换成地名全称 */
      title = title.replace(/^(省|市|县|乡镇|街道)/, place);
      if (title.indexOf(place) !== 0) title = place + title;
    }
    return title;
  };
  G.civilTenureText = function (s, job) {
    if (!job) return '';
    var m = job.posI >= 0 ? (job.posMonths || 0) : (job.months || 0);
    var since = '';
    if (s && s.date) {
      var total = s.date.y * 12 + (s.date.m - 1) - m;
      since = Math.floor(total / 12) + '年' + (total % 12 + 1) + '月起任现职 · ';
    }
    return since + '已任 ' + Math.floor(m / 12) + ' 年 ' + (m % 12) + ' 个月';
  };

  /* 兼任池：只与主职同层级（党委副职/党组书记/党组成员/人大常委会主任等），
     不兼任下级部门负责人；数量克制（同时最多1个，见 civilPromotePos）。 */
  G.civilConcurrentPool = function (job) {
    if (!job || job.posI == null || job.posI < 0) return [];
    var type = job.orgType || 'gov', lv = job.orgLevel || 2, posI = job.posI;
    var org = job.org || '';
    if (type === 'gov') {
      if (lv === 1) return posI >= 1 ? ['乡镇党委副书记'] : [];
      if (lv === 2 && posI === 3) return ['县委副书记', '县政府党组书记'];
      if (lv === 2 && posI === 2) return ['县政府党组成员', '县公安局局长'];
      if (lv === 3 && posI === 5) return ['市委副书记', '市政府党组书记'];
      if (lv === 3 && posI === 4) return ['市政府党组成员', '市公安局局长'];
      if (lv === 4 && posI === 7) return ['省委副书记', '省政府党组书记'];
      if (lv === 4 && posI === 6) return ['省政府党组成员', '省公安厅厅长'];
      if (lv === 5 && posI === 8) return ['国务院党组成员'];
      if (posI >= 9) return [];
    }
    if (type === 'party') {
      if (lv === 2 && posI === 3) return ['县人大常委会主任'];
      if (lv === 2 && posI === 2) return ['县委党校校长'];
      if (lv === 3 && posI === 5) return ['市人大常委会主任'];
      if (lv === 3 && posI === 4) return ['市委党校校长'];
      if (lv === 4 && posI === 7) return ['省人大常委会主任'];
      if (lv === 4 && posI === 6) return ['省委党校校长'];
      if (posI >= 8) return [];
    }
    /* 部门正职兼党组书记、副职兼党组成员（与主职同单位同层级） */
    var range = G.CIVIL_ORG_POS_RANGE[lv] || { min: 0, max: 1 };
    var leading = ((CIVIL_LEADING_POSTS[type] || {})[lv] || {})[posI];
    if (!leading && org) {
      var isHead = (lv <= 2 && posI >= 1) || (lv === 3 && posI >= 3) || (lv === 4 && posI >= 5) || (lv === 5 && posI >= 7);
      var base = civilDeptShort(org);
      if (isHead) return [base + '党组书记'];
      if (posI >= range.min) return [base + '党组成员'];
    }
    return [];
  };

  /* 校正公务员 job 的单位/职务/职级/级别/兼任自洽性（旧存档读入、晋升、调任、降职后调用）。
     只做对应关系校正，不改变晋升概率、年限门槛等机制。 */
  G.normalizeCivilJob = function (job) {
    if (!job || job.special !== 'civil') return job;
    if (typeof job.orgLevel !== 'number' || !isFinite(job.orgLevel)) job.orgLevel = 2;
    job.orgLevel = U.clamp(Math.round(job.orgLevel), 1, 5);
    if (!job.orgType || !G.CIVIL_ORG_TYPES.some(function (t) { return t.k === job.orgType; })) job.orgType = 'gov';
    ['months','posMonths','totalMonths'].forEach(function (k) { if (typeof job[k] !== 'number' || !isFinite(job[k]) || job[k] < 0) job[k] = 0; });
    if (typeof job.perf !== 'number' || !isFinite(job.perf)) job.perf = 60;
    if (typeof job.posI !== 'number') job.posI = -1;
    /* v15 旧存档职务层次超出单位层级上限:提升机关层级至可承载该职务的最低层级,避免县局出厅局级职务 */
    if (job.posI >= 0) {
      var needLv = job.posI >= 8 ? 5 : job.posI >= 6 ? 4 : job.posI >= 4 ? 3 : job.posI >= 2 ? 2 : 1;
      if (job.orgLevel < needLv) job.orgLevel = needLv;
    }
    if (typeof job.rankI !== 'number') job.rankI = 0;
    if (!Array.isArray(job.concurrent)) job.concurrent = [];
    if (typeof job.months !== 'number') job.months = 0;
    if (typeof job.posMonths !== 'number') job.posMonths = 0;
    /* 职级随职务同步:不低于晋升资格 rankNeed 与任职跟进下限 CIVIL_POS_MIN_RANK
       (省部正以上跟进一级巡视员,避免正国级总理仍显示二级巡视员;旧存档一并校正) */
    if (job.posI >= 0) {
      var need = Math.max((G.CIVIL_POSITIONS[job.posI] || {}).rankNeed || 0, CIVIL_POS_MIN_RANK[job.posI] || 0);
      if (job.rankI < need) job.rankI = need;
    }
    job.rankI = U.clamp(job.rankI, 0, G.CIVIL_RANKS.length - 1);
    /* v22修复:常委分工只在党委轨副职档(县处副2/厅局副4/省部副6)且称谓层级匹配时有效;
       调任群团/政府/上级机关后旧分工称谓立即清除,不再保留多年 */
    if (job.committeeRole) {
      var crLv = job.posI === 2 ? '县' : job.posI === 4 ? '市' : job.posI === 6 ? '省' : '';
      if (job.orgType !== 'party' || !crLv || job.committeeRole.indexOf(crLv + '委常委、') !== 0) job.committeeRole = '';
    }
    /* 单位与职务同步：领导机关职务落到对应领导机关，部门职务保留原部门 */
    if (job.posI >= 0) {
      var post = G.civilPostFor(job, job.posI);
      if (post.org) job.org = post.org;
      job.posTitle = post.title;
    } else job.posTitle = '';
    /* 级别校正：任领导职务者不低于该职务起始级别；无职务者落在职级区间内 */
    var rk = G.CIVIL_RANKS[job.rankI];
    if (typeof job.lv !== 'number' || !isFinite(job.lv)) job.lv = rk ? rk.lvMin : 27;
    if (job.posI >= 0) {
      var band = G.CIVIL_POSITIONS[job.posI];
      job.lv = U.clamp(Math.round(job.lv), band.lvMin, G.CIVIL_POS_ENTRY_LV[job.posI]); /* 级别落在职务区间内,不超档不低档 */
    } else if (rk) job.lv = U.clamp(Math.round(job.lv), rk.lvMax, rk.lvMin);
    job.lv = U.clamp(Math.round(job.lv), 1, 27);
    /* 兼任过滤：只保留与现主职同层级的合理兼任，最多1个 */
    var pool = G.civilConcurrentPool(job);
    job.concurrent = job.concurrent.filter(function (t) { return pool.indexOf(t) >= 0; }).slice(0, 1);
    return job;
  };
  /* 级别随年限增长：任现职每满3年级别提升1级（上限为职务区间上限与起始级别再升2级），
     职级序列内每满3年提升1级（上限为职级区间上限）。只影响级别/薪资对应，不改晋升机制。 */
  G.civilLevelTick = function (job) {
    if (!job || job.special !== 'civil') return;
    if (job.posI >= 0) {
      if (job.posMonths > 0 && job.posMonths % 36 === 0) {
        var band = G.CIVIL_POSITIONS[job.posI];
        var floor = Math.max(band ? band.lvMin : 1, G.CIVIL_POS_ENTRY_LV[job.posI] - 2);
        if (job.lv > floor) { job.lv--; refreshCivilJob(job); }
      }
    } else if (job.months > 0 && job.months % 36 === 0) {
      var rk = G.CIVIL_RANKS[job.rankI];
      if (rk && job.lv > rk.lvMax) { job.lv--; refreshCivilJob(job); }
    }
  };

  G.civilMonthlyTick = function (s, job) {
    if (G.syncPartyIdentity) G.syncPartyIdentity(s, false); /* 职务决定身份下限:所有调任路径统一同步 */
    G.civilLevelTick(job);
    if (job.salaryFloorMonths > 0 && --job.salaryFloorMonths === 0) { job.salaryFloor = 0; refreshCivilJob(job); }
    if (job.grassrootsMonths > 0) {
      job.grassrootsMonths--;
      if (job.grassrootsMonths === 0) addLog(s, 'work', '选调生基层锻炼期满，你回到' + job.org + '工作，基层经历成为晋升考察的加分项。', true);
    }
    if (job.civilProbation > 0) {
      job.civilProbation--;
      if (job.civilProbation === 0) {
        if ((job.perf || 60) >= 45) {
          job.months = 0; /* 职级年限自转正定级起算 */
          addLog(s, 'work', '试用期满考核合格，你正式转正定级为' + job.rankTitle + '（' + G.civilLvName(job.lv) + '），月薪 ' + U.money(job.salary) + ' 元。', true);
          s.jobHistory.push({ year: s.date.y, text: '试用期满转正定级：' + job.rankTitle });
        } else if (!job.civilProbationExtended) {
          job.civilProbationExtended = true; job.civilProbation = 6;
          addLog(s, 'work', '试用期考核基本合格，组织决定延长试用期6个月，期满再考核。', true);
        } else {
          addLog(s, 'work', '延长试用期后考核仍不合格，你被取消录用，离开公务员队伍。', true);
          G.snapshotJob(s); s.job = null; s.phase = 'work';
        }
      }
    }
  };
  G.civilIsLeadingPost = function (job) {
    if (!job || job.posI == null || job.posI < 0) return false;
    return !!(((CIVIL_LEADING_POSTS[job.orgType || 'gov'] || {})[job.orgLevel || 2] || {})[job.posI]);
  };
  /* 平级调任：部门职务换同层级同系统单位，职务称谓随新单位生成；
     领导机关职务（县长/市长等）交流由组织统一安排，不走自选平级调任，避免单位职务错位。
     职级年限（months）累计不清零，任现职务年限（posMonths）重新计算，兼任随调任清除。 */
  /* v15 挂职/借调交流:不改变编制单位与职务职级,锻炼经历计入晋升考察 */
  G.civilSecondment = function (s) {
    var job = s && s.job;
    if (!job || job.special !== 'civil') return false;
    if (job.secondYear === s.date.y) { if (G.toast) G.toast('今年已经参加过交流锻炼了'); return false; }
    s.pending = { kind: 'choice', cancellable: true, cancelLabel: '暂不参加', eyebrow: '交 流 锻 炼', title: '挂职 / 借调交流',
      desc: '交流锻炼不改变你的编制单位、职务与职级，期满回原单位。基层挂职补短板，上级借调开眼界，经历都会记入干部档案。',
      options: [
        { t: '基层挂职锻炼', d: '到乡镇/街道挂职一年，声誉与群众工作能力提升', mode: 'grass' },
        { t: '上级机关借调', d: '到上级机关借调半年，结识上级同事，遴选考察加分', mode: 'up' }
      ],
      onPick: function (i, opt) {
        job.secondYear = s.date.y;
        job.secondments = (job.secondments || 0) + 1;
        job.perf = U.clamp((job.perf || 60) + 4, 0, 100);
        s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
        s.st.stress = U.clamp(s.st.stress + 5, 0, 100);
        if (opt.mode === 'grass') addLog(s, 'work', '你到基层挂职锻炼一年，走村入户解决实际问题，群众口碑和组织评价都上了一个台阶。编制仍在' + job.org + '，职务职级不变。', true);
        else addLog(s, 'work', '你借调到上级机关工作半年，参与重要文稿与专项工作，回来后视野明显开阔。编制仍在' + job.org + '，职务职级不变。', true);
        s.jobHistory.push({ year: s.date.y, text: opt.mode === 'grass' ? '基层挂职锻炼' : '上级机关借调' });
      } };
    return true;
  };
  G.civilLateralTransfer = function (s) {
    var job = s && s.job;
    if (!job || job.special !== 'civil') return false;
    if (job.transferYear === s.date.y) { addLog(s, 'work', '你今年已经调任过一次，干部交流每年至多一次。'); if (G.toast) G.toast('今年已调任过'); return false; }
    if (G.civilIsLeadingPost(job)) {
      addLog(s, 'work', '你现任' + (job.posTitle || '领导职务') + '，领导职务交流由组织统一安排，不能自选平级调任。', true);
      if (G.toast) G.toast('领导职务交流由组织统一安排');
      return false;
    }
    var ot = G.getOrgType(job.orgType || 'gov');
    var list = (ot && ot.orgs && ot.orgs[job.orgLevel]) || G.CIVIL_ORGS[job.orgLevel] || [];
    var cand = list.filter(function (o) { return o !== job.org; });
    if (!cand.length) return false;
    var oldOrg = job.org, oldTitle = job.posTitle || job.rankTitle;
    job.transferYear = s.date.y;
    job.org = U.pick(cand);
    job.tier = s.loc ? s.loc.tier : job.tier;
    job.majorMatch = G.civilMajorMatch ? G.civilMajorMatch(s, job.org) : job.majorMatch;
    job.posMonths = 0;
    job.concurrent = [];
    refreshCivilJob(job);
    addLog(s, 'work', '你从' + oldOrg + '平级调任至' + job.org + (job.posTitle ? '，任' + job.posTitle : '，职级不变（' + job.rankTitle + '）') + '。', true);
    s.jobHistory.push({ year: s.date.y, text: '平级调任：' + job.org + (job.posTitle ? ' · ' + job.posTitle : '') });
    return true;
  };

  function refreshCivilJob(job, tier) {
    G.normalizeCivilJob(job);
    var rk = G.CIVIL_RANKS[job.rankI] || G.CIVIL_RANKS[0];
    job.rankTitle = rk.n;
    job.rankName = job.posTitle ? (job.posTitle + ' · ' + job.rankTitle) : job.rankTitle;
    job.leader = job.posI >= 0;
    job.salary = G.civilPay(job);
    if (job.salaryFloor) job.salary = Math.max(job.salary, job.salaryFloor);
    job.salaryBase = job.salary;
  }
  G.refreshCivilJob = refreshCivilJob;

  G.civilPay = function (job) {
    var base = G.CIVIL_LEVEL_PAY[job.lv] || 4000;
    var tierF = G.wageFactor(job.tier || 3);
    var f = (0.86 + tierF * 0.14) * (1 + (job.orgLevel || 2) * 0.035) * (1 + ((job.concurrent || []).length) * 0.06);
    return Math.round(base * f);
  };
  G.civilLvName = function (lv) { return G.CIVIL_LEVEL_CN[lv] || (lv + '级'); };
  /* v15 月薪构成:级别工资+职务(职级)工资+津贴补贴=月薪总额(总额公式不变,仅拆分显示) */
  G.civilPayBreakdown = function (job) {
    var total = job.salary || G.civilPay(job);
    var levelPay = Math.round(total * 0.55);
    var postPay = Math.round(total * 0.25);
    return { levelPay: levelPay, postPay: postPay, allowance: total - levelPay - postPay, total: total };
  };

  G.civilBandOf = function (job) {
    for (var i = G.CIVIL_GRADE_BANDS.length - 1; i >= 0; i--) {
      var b = G.CIVIL_GRADE_BANDS[i];
      if (job.posI >= 0 && job.posI === (9 - i)) return b;
    }
    return null;
  };

  function civilOrgMaxRank(job) { return G.CIVIL_ORG_RANK_MAX[job.orgLevel] != null ? G.CIVIL_ORG_RANK_MAX[job.orgLevel] : 11; }
  function civilPosRange(job) { return G.CIVIL_ORG_POS_RANGE[job.orgLevel] || { min: 0, max: 1 }; }

  function tryCivilPromote(s, job) {
    if (job.civilProbation > 0 || job.examPending) return; /* v15 试用期/考核弹窗挂起时不晋升 */
    if (job.lastGrade === '不称职' && job.lastGradeYear === s.date.y) return; /* v15 年度考核不称职当年不晋升 */
    if (job.lastDisciplineYear && s.date.y - job.lastDisciplineYear < 2) return; /* v15 处分影响期2年内不晋升 */
    /* ---- 1. 职级晋升 ---- */
    var rk = G.CIVIL_RANKS[job.rankI];
    var maxRank = civilOrgMaxRank(job);
    if (rk && job.rankI < G.CIVIL_RANKS.length - 1 && job.rankI < maxRank && job.months >= rk.y * 12 && job.lastRankCheckYear !== s.date.y) {
      job.lastRankCheckYear = s.date.y;
      var nextRank = G.CIVIL_RANKS[job.rankI + 1];
      if (rk.mode === 'auto') {
        if (U.chance((job.perf || 60) >= 55 ? 0.86 : 0.45)) civilPromoteRank(s, job, nextRank); /* 批次5 职级自动晋升不再近必达 */
      } else if (rk.mode === 'exam') {
        job.examPending = true;
        beginQuiz(s, {
          title: '职级晋升考核 · ' + nextRank.n, eyebrow: '组 织 考 核', cat: rk.exam || 'public', count: 5, pass: 0.6,
          abilityBonus: G.examAbilityBonus(s, 0),
          cancellable: true, cancelLabel: '暂不参加考核',
          onCancel: function () { job.examPending = false; addLog(s, 'work', '你暂缓参加晋升' + nextRank.n + '的组织考核，明年再考。'); },
          desc: '晋升' + nextRank.n + '需通过组织考核，共 5 题正确率达 60% 通过。当前职级：' + rk.n + '（' + job.lv + '级，对应级别 ' + rk.lvMax + '—' + rk.lvMin + ' 级）。',
          onDone: function (r) {
            job.examPending = false;
            if (r.ok) civilPromoteRank(s, job, nextRank);
            else addLog(s, 'work', '晋升' + nextRank.n + '的考核没有通过，明年再考。');
          }
        });
      } else {
        var p = 0.13 + s.st.rep / 550 /* 批次5 职级评审名额竞争 */ + s.attrs.eq / 700 + (s.attrs.mor > 60 ? 0.04 : 0) + ((job.perf || 60) - 55) / 420;
        p *= Math.max(0.12, 1 - job.rankI * 0.075) * (job.orgLuck || 1);
        if (job.rankI >= 6) p *= Math.max(0.25, 1 - (job.rankI - 5) * 0.18); /* 三级调研员以上职数稀缺 */
        if (s.st.corr > 40) p *= 0.4;
        if (job.rankI >= 6) p *= 0.7;
        if ((job.posI || -1) >= 5) p *= 2.5; /* v8 职务带动职级:厅局正以上职级评审通道放宽,避免双墙叠加 */
        if (U.chance(U.clamp(p, 0.03, 0.65))) civilPromoteRank(s, job, nextRank);
      }
    }
    /* ---- 2. 领导职务晋升（每年一次评估，满足条件后按月检查直至触发） ---- */
    if (job.orgFlag) { /* no-op */ }
    var range = civilPosRange(job);
    if (job.posI < range.max && job.posMonths >= 12) {
      var targetPos = job.posI < 0 ? range.min : job.posI + 1;
      var waitYears = job.posI < 0 ? (job.orgLevel >= 4 ? 4 : 3) : G.CIVIL_POSITIONS[job.posI].y;
      var targetDef = G.CIVIL_POSITIONS[targetPos];
      var normalEligible = job.posMonths >= waitYears * 12 && job.rankI >= targetDef.rankNeed && s.age >= 23 + targetPos * 2;
      /* v8 破格提拔窗口:省部级以上、任现职差2年满年限、考核卓越+声誉/党派支持拉满+党内高位,一生一次 */
      var breakEligible = !job.breakUsed && targetPos >= 6 && job.posMonths >= (waitYears - 2) * 12 && job.posMonths >= 24 &&
        job.rankI >= targetDef.rankNeed - 1 && (job.perf || 60) >= 85 && s.st.rep >= 90 && partySupportOf(s) >= 90 &&
        s.partyInfo && s.partyInfo.partyPos >= 4 && s.st.corr < 20 && s.age >= 23 + targetPos * 2;
      if ((normalEligible || breakEligible) && job.lastPosCheckYear !== s.date.y) {
        job.lastPosCheckYear = s.date.y;
        /* v9 整体晋升概率上调一档+顶端适度增大(100万次蒙特卡洛校准,最优培养口径):
           科员→厅局全线因子上调约1.3-1.5倍;省部正约5.6%/国家副约1.3%/正国约0.021%(约1/4800局) */
        /* 批次5 登顶下调:乡科→厅局因子整体下调约四成(副县不再人人有份);
           省部正以上因子不降反微升,正国通道保持极稀有可达,不堵死 */
        var factors = [0.72, 0.50, 0.24, 0.15, 0.11, 0.09, 0.12, 0.30, 0.22, 0.14]; /* 厅正以上因子回调保顶端:最优培养正国约0.02% */
        var pp = (0.14 + s.st.rep / 650 + s.attrs.eq / 580 + ((job.perf || 60) - 55) / 330 + (s.attrs.mor - 50) / 1200) * factors[targetPos] * (job.orgLuck || 1);
        if ((job.perf || 60) < 55) pp *= 0.5; /* 考核平平者领导职务窗口收窄 */
        if ((job.perf || 60) < 45) pp *= 0.3; /* 年度考核不合格当年窗口收窄 */
        /* A3 天花板分层：中央/省级正厅、副部通道更宽，县乡更窄；年龄红线卡级 */
        if (targetPos === 5 && job.orgLevel >= 4) pp *= 1.9;
        if (targetPos === 6 && job.orgLevel >= 5) pp *= 2.1;
        if (targetPos >= 5 && job.orgLevel <= 2) pp *= 0.3;
        if (targetPos >= 2 && job.orgLevel <= 2) pp *= 0.42; /* 批次5 县城领导职数稀缺:副县/县长名额竞争 */
        if (targetPos >= 3 && job.orgLevel <= 2) pp *= 0.75;
        if (targetPos >= 7) {
          /* v8 国家级/省部正不再被52/55岁折扣截断,62岁后才打0.6折;党派支持拉满+党内最高职务乘数x2 */
          if (s.age > 62) pp *= 0.6;
          if (partySupportOf(s) >= 90 && s.partyInfo && s.partyInfo.partyPos >= 8) pp *= 2; /* v22 政治局常委以上 */
        } else {
          if (targetPos >= 5 && s.age > 52) pp *= 0.25;
          if (targetPos >= 6 && s.age > 55) pp *= 0.15;
          if (targetPos >= 4 && s.age > 55) pp *= 0.4;
        }
        if (job.majorMatch === false) pp *= 0.75;
        if (job.xuandiao && !job.grassrootsMonths) pp *= 1.15; /* v15 选调生基层锻炼期满后晋升考察优势 */
        if (job.secondments) pp *= 1 + Math.min(0.15, job.secondments * 0.05); /* v15 交流锻炼经历加分 */
        if (s.st.corr > 35) pp *= 0.45;
        /* v22 党内身份决定职务上限(软门槛,不归零保顶端可达):省部正宜中央候补委员以上,
           国家副宜中央委员以上,正国宜政治局常委以上;职务自动下限保证正常晋升者基本达标 */
        var myPartyPos = (s.partyInfo && typeof s.partyInfo.partyPos === 'number') ? s.partyInfo.partyPos : -1;
        if (isCCP && targetPos === 7 && myPartyPos < 5) pp *= 0.7;
        if (isCCP && targetPos === 8 && myPartyPos < 6) pp *= 0.4;
        if (isCCP && targetPos === 9 && myPartyPos < 8) pp *= 0.6;
        if (job.orgLevel >= 4 && s.edu.degree === '大专') pp *= 0.6;
        /* A6 党派身份与职务挂钩：处级以上领导职务原则上须中共党员；
           民主党派成员可在政协/民主党派机关及政府副职通道内晋升，上限厅局级副职 */
        var partyK = s.partyInfo && s.partyInfo.party;
        var isCCP = partyK === 'ccp';
        var demChannel = isPartyMember(s) && !isCCP && (job.orgType === 'cppcc' || job.orgType === 'democratic' || job.orgType === 'gov');
        if (targetPos >= 3 && !isCCP && !(demChannel && targetPos <= 4)) {
          if (job.lastPartyGateYear !== s.date.y) {
            job.lastPartyGateYear = s.date.y;
            addLog(s, 'work', '组织部门提示：' + targetDef.n + '领导职务原则上须为中共党员' + (isPartyMember(s) ? '，民主党派成员走政协/政府副职通道，上限厅局级副职' : '，你目前' + partyNameOf(s) + '，暂不具备任职资格。出路：在「主动行动」中点「申请入党」——年满18岁、条件符合即可申请，积极分子考察1年→预备党员1年→转正后即具备资格') + '。', true);
            if (!isPartyMember(s) && !s.partyInfo.application && !s.pending && !job.partyGateAsked) {
              job.partyGateAsked = true;
              s.pending = { kind: 'choice', eyebrow: '组 织 谈 话', title: '晋升卡在政治面貌上', desc: targetDef.n + '领导职务原则上须为中共党员。你现在是' + partyNameOf(s) + '。年满18岁、条件符合即可申请入党：积极分子考察1年→预备党员1年→转正。', options: [
                { t: '递交入党申请书', d: '查看各党派条件，符合即可受理', mode: 'apply' },
                { t: '安于现状', d: '以现职级退休，不再冲击领导职务', mode: 'stay' } ],
                onPick: function (i, opt) { if (opt.mode === 'apply') G.applyParty(s); else addLog(s, 'work', '你决定安于现状，把本职工作做好。', true); } };
            }
          }
        } else {
        var needSupport = targetPos >= 5 ? G.civilPartySupportNeed(targetPos) : 0;
        var mySupport = partySupportOf(s);
        var noParty = !isPartyMember(s);
        if (targetPos >= 5 && (noParty || mySupport < needSupport)) {
          addLog(s, 'work', '组织部门提示：竞选' + targetDef.n + '（市长/厅局级正职及以上）须获得所属党派支持。' +
            (noParty ? '你目前没有正式所属党派' + (isYouthMember(s) ? '（青年团组织身份不等同于正式党派）' : '，属于群众') + '，无法获得提名。' : '你所在' + partyNameOf(s) + '的支持度当前为 ' + Math.round(mySupport) + '，未达到 ' + needSupport + ' 的提名门槛。') +
            '可通过参加党支部活动或「争取所属党派支持」提升。', true);
        } else if (!normalEligible && breakEligible) {
          /* v8 破格提拔事件:组织破格考察,跳一档任满年限;接受即消耗一生一次机会 */
          if (!s.pending && U.chance(0.40)) { /* v9 破格触发上调 */
            var breakP = U.clamp(pp * 2, 0.001, 0.6);
            var breakTarget = targetPos;
            s.pending = { kind: 'choice', eyebrow: '破 格 提 拔', title: '组织破格考察',
              desc: '因考核连续优秀、重大工作贡献突出，组织决定对你破格考察，拟越过任满年限直接提拔为' + targetDef.n + '。这是火箭干部的通道，也是一生只有一次的机会——考察不过，今后只能按部就班。',
              options: [
                { t: '接受破格考察', d: '跳过一档任满年限，成败在此一举', mode: 'accept' },
                { t: '谦让推辞', d: '按正常年限晋升，机会保留', mode: 'decline' } ],
              onPick: function (i, opt) {
                if (opt.mode !== 'accept') { addLog(s, 'work', '你谦让推辞了破格提拔，组织对你的稳重更加认可。', true); s.st.rep = U.clamp(s.st.rep + 2, -50, 100); return; }
                job.breakUsed = true;
                if (U.chance(breakP)) {
                  ensureV4(s).breakPromoted++;
                  addLog(s, 'work', '【破格提拔】经中央组织部门破格考察，你越级提拔——这是多少干部一辈子等不到的机遇。', true);
                  civilPromotePos(s, job, breakTarget);
                } else {
                  addLog(s, 'work', '【破格提拔】破格考察未获通过，你回到正常晋升序列，今后按任满年限逐级晋升。', true);
                }
              } };
          }
        } else if (U.chance(U.clamp(pp, 0.001, 0.6))) {
          civilPromotePos(s, job, targetPos);
        } else {
          addLog(s, 'work', '今年干部调整，你未能进入' + targetDef.n + '的考察范围。');
        }
        }
      }
    }
    /* ---- 3. 已到本单位最高职务：遴选/调任上级机关 ---- */
    if (job.posI >= 0 && job.orgLevel < 5 && job.lastTransferCheckYear !== s.date.y &&
        ((job.posI >= range.max && job.posMonths >= 36) || (job.posI >= range.max - 1 && job.rankI >= civilOrgMaxRank(job) && job.posMonths >= 60))) {
      /* v7 副县长+四级调研员任满5年也可参加市级遴选,打破群众死循环 */
      job.lastTransferCheckYear = s.date.y;
      var po = 0.018 + s.st.rep / 1100 /* 批次5 遴选名额竞争 */ + s.attrs.eq / 1400 + (job.orgLevel <= 2 ? 0.012 : 0);
      var newLv = job.orgLevel + 1;
      var t = G.getOrgType(job.orgType);
      if (t && t.maxLv >= newLv && (t.minLv || 1) <= newLv && t.orgs && t.orgs[newLv]) {
        if (U.chance(U.clamp(po, 0.025, 0.5))) {
          var oldOrg = job.org;
          job.orgLevel = newLv;
          job.org = U.pick(t.orgs[newLv]);
          job.posMonths = 0;
          job.concurrent = [];
          refreshCivilJob(job);
          addLog(s, 'work', '因工作实绩突出，你从' + oldOrg + '调任至' + job.org + '（' + G.CIVIL_ORG_LEVEL_NAME[newLv] + '），任' + job.posTitle + '，级别升至' + G.civilLvName(job.lv) + '。', true);
          s.jobHistory.push({ year: s.date.y, text: '调任' + job.org + ' · ' + job.posTitle });
          return;
        }
      }
    }
  }

  function civilPromoteRank(s, job, nextRank) {
    var oldSalary = job.salary || 0;
    job.rankI++;
    job.months = 0;
    /* A4 级别只升不降：新职级区间下限若低于现级别，保留现级别 */
    job.lv = Math.min(job.lv, nextRank.lvMin); /* 级别数字越小越高：只升不降，且不跳级 */
    s.stat.promotions++;
    job.salaryFloor = oldSalary; job.salaryFloorMonths = 24; /* 保底不降薪,24个月后失效 */
    refreshCivilJob(job);
    addLog(s, 'work', '你晋升职级为' + nextRank.n + '，级别调整为' + G.civilLvName(job.lv) + '，月薪 ' + U.money(job.salary) + ' 元。', true);
    s.jobHistory.push({ year: s.date.y, text: '职级晋升：' + nextRank.n + '（' + G.civilLvName(job.lv) + '）' });
    if (job.rankI >= G.CIVIL_RANKS.length - 1) addLog(s, 'work', '你已到达公务员职级序列的最高职级——一级巡视员。', true);
    if (!s.pending) offerCivilTransfer(s, job);
  }

  /* 每次晋升后可选择留在原系统或调入其他系统 */
  function offerCivilTransfer(s, job) {
    if (s.pending || !job || job.special !== 'civil') return;
    if (!U.chance(0.4)) return; /* v7 弹窗减负:交流机会不每次晋升都弹 */
    var curK = job.orgType || 'gov';
    var curName = G.civilSystemName(curK);
    var cand = G.CIVIL_SYSTEMS.filter(function (sys) {
      if (sys.k === curK) return false;
      var t = G.getOrgType(sys.k);
      if (!G.civilOrgEligible(s, t)) return false; /* v15 跨系统交流同样过准入闸 */
      return !!(t && t.minLv <= job.orgLevel && t.maxLv >= job.orgLevel && t.orgs && t.orgs[job.orgLevel]);
    }).sort(function () { return Math.random() - 0.5; }).slice(0, 2);
    if (!cand.length) return;
    var opts = [{ t: '留在' + curName, d: '继续在原系统积累资历，不折腾', stay: true }];
    cand.forEach(function (sys) {
      opts.push({ t: '调入' + sys.n, d: sys.desc + ' · 保留现有职级与职务层次，增加跨系统履历', sysK: sys.k });
    });
    s.pending = {
      kind: 'choice', eyebrow: '晋 升 去 向', title: '是否调入别的系统？',
      desc: '你刚刚获得晋升。组织上征求你的意见：可以留在当前「' + curName + '」，也可以交流到其他系统任职，拓宽履历与视野。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.stay) {
          addLog(s, 'work', '你选择留在' + curName + '继续发展。');
          return;
        }
        var t = G.getOrgType(opt.sysK);
        var list = (t.orgs && t.orgs[job.orgLevel]) || [];
        if (!list.length) return;
        var newOrg = U.pick(list);
        var oldName = job.orgTypeName || curName;
        job.orgType = opt.sysK;
        job.orgTypeName = t.n;
        job.org = newOrg;
        job.posMonths = 0;
        job.concurrent = [];
        job.crossSystems = (job.crossSystems || 0) + 1;
        job.committeeRole = job.orgType === 'party' ? job.committeeRole : '';
        refreshCivilJob(job);
        if (G.syncPartyBranch) G.syncPartyBranch(s);
        if (G.syncPartyIdentity) G.syncPartyIdentity(s, true);
        s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
        addLog(s, 'work', '你从' + oldName + '交流调任至' + t.n + '·' + job.org + (job.posTitle ? '，任' + job.posTitle : '') + '，保留原职级与职务层次，跨系统履历 +1。', true);
        s.jobHistory.push({ year: s.date.y, text: '跨系统调任：' + t.n + '·' + job.org + (job.posTitle ? ' · ' + job.posTitle : '') });
      }
    };
  }

  function civilPromotePos(s, job, targetPos) {
    var def = G.CIVIL_POSITIONS[targetPos];
    var oldSalary = job.salary || 0;
    job.posI = targetPos;
    job.posMonths = 0;
    ensureV4(s).maxPosI = Math.max(ensureV4(s).maxPosI, targetPos);
    var rankFloor = Math.max(def.rankNeed, CIVIL_POS_MIN_RANK[targetPos] || 0); if (job.rankI < rankFloor) { job.rankI = rankFloor; job.months = 0; } /* 职级随职务晋升同步(省部正以上一级巡视员) */
    job.lv = job.lv < def.lvMin ? job.lv : Math.min(job.lv, def.lvMax); /* 进入职务级别区间但不跳级、不降级 */
    s.stat.promotions++;
    job.salaryFloor = Math.max(job.salaryFloor || 0, oldSalary); job.salaryFloorMonths = 24;
    refreshCivilJob(job);
    addLog(s, 'work', '经组织考察与民主推荐，你任' + job.posTitle + '（' + def.n + '），级别' + G.civilLvName(job.lv) + '，月薪 ' + U.money(job.salary) + ' 元。', true);
    s.jobHistory.push({ year: s.date.y, text: '任' + job.posTitle });
    /* v14 兼任职务：随晋升清除旧兼任，只从与现主职同层级的池中取，最多1个 */
    job.concurrent = [];
    refreshCivilJob(job);
    if (U.chance(0.4)) {
      var pool = G.civilConcurrentPool(job);
      if (pool.length) {
        var ct = U.pick(pool);
        job.concurrent = [ct];
        addLog(s, 'work', '你兼任' + ct + '。', true);
        refreshCivilJob(job);
      }
    }
    /* v22 常委分工:党委轨副职档(县处副/厅局副/省部副)任常委分工,纪委书记单列 */
    job.committeeRole = '';
    if (job.orgType === 'party' && (targetPos === 2 || targetPos === 4 || targetPos === 6)) {
      var lvName = targetPos === 2 ? '县' : targetPos === 4 ? '市' : '省';
      var roles = [lvName + '纪委书记', lvName + '委组织部部长', lvName + '委宣传部部长', lvName + '委政法委书记'];
      job.committeeRole = lvName + '委常委、' + U.pick(roles);
      refreshCivilJob(job);
      addLog(s, 'work', '经上级党委批准，你任' + job.committeeRole + '，进入' + lvName + '委常委会班子。', true);
    }
    /* v22 主官异地交流:领导机关职务不在户籍地任职,工作地交流到非户籍地区 */
    if (targetPos >= 2 && G.civilIsLeadingPost(job) && G.assignWorkLoc) {
      var wl = G.assignWorkLoc(s, job.orgLevel);
      if (wl) addLog(s, 'work', '组织安排异地交流任职：你离开户籍地，赴' + wl.path + '工作（党代会代表按工作地选举）。', true);
    }
    if (G.syncPartyBranch) G.syncPartyBranch(s);
    if (G.syncPartyIdentity) G.syncPartyIdentity(s, true);
    if (targetPos >= 9 && job.orgType === 'party') addLog(s, 'work', '【治国理政】你当选中共中央总书记，成为党和国家最高领导人。退休年龄延至70岁。', true);
    else if (targetPos >= 9) addLog(s, 'work', '【治国理政】你出任国务院总理，成为国家级正职领导人——站在共和国权力的顶峰，国事系于一身。退休年龄延至70岁。', true);
    else if (targetPos >= 8) addLog(s, 'work', '【国家级领导人】你已进入党和国家领导人序列，退休年龄延至65岁。', true);
    else if (targetPos >= 7) addLog(s, 'work', '你已跻身省部级正职，封疆大吏/部委一把手，退休年龄延至65岁。', true);
    if (!s.pending) offerCivilTransfer(s, job);
  }

  /* ==========================================================
     公务员考试（限毕业后报考）
     ========================================================== */
  G.canCivilExam = function (s) {
    if (!s || s.dead) return false;
    if (G.isHMT(s)) return false; /* 港澳台籍走联考升学与内地就业,不参加内地公务员考试(简化) */
    if (s.age < 18) return false;
    if (G.isStudent(s)) return false;
    if (G.eduRank(s) < 4) return false;
    var maxAge = G.eduRank(s) >= 6 ? 40 : 35;
    if (s.age > maxAge) return false;
    if (s.job && s.job.id === 'civil') return false;
    if (s.job && s.job.cat === 'military') return false;
    if (s.biz || (s.flags && s.flags.retired)) return false;
    if (s.flags && s.flags.civilBanUntilYear && s.date.y < s.flags.civilBanUntilYear) return false;
    return true;
  };
  G.civilBlockReason = function (s) {
    if (G.isHMT(s)) return '港澳台籍不参加内地公务员考试，可通过联考升学、在内地就业创业';
    if (G.isStudent(s)) return '在校学生不得报考公务员，须取得毕业证后参加';
    if (s.age < 18) return '未满18周岁';
    if (G.eduRank(s) < 4) return '学历不足：最低要求大专';
    if (s.age > (G.eduRank(s) >= 6 ? 40 : 35)) return '年龄超过报考上限（35周岁，硕博放宽至40周岁）';
    if (s.job && s.job.id === 'civil') return '你已是公务员';
    if (s.job && s.job.cat === 'military') return '现役军人不能报考公务员，请先转业/退伍';
    if (s.biz) return '你正在经营公司，请先关闭公司或交棒后再报考公务员';
    if (s.flags && s.flags.retired) return '你已退休，不能再报考公务员';
    if (s.flags && s.flags.civilBanUntilYear && s.date.y < s.flags.civilBanUntilYear) return '你因违纪被开除公职，' + s.flags.civilBanUntilYear + '年前不得报考公务员';
    return '';
  };

  /* A1 岗位竞争：笔试过线≠上岸，层级竞争比决定录取概率，备考积累加成 */
  G.civilAdmissionChance = function (s, track, quizRatio) {
    /* 批次5:录取率由竞争比主导——普通考生(答对7/10)国考约9%、省直约15%、市直约23%、县乡约35%;
       全对+备考积累可把县乡推到八成、国考推到五成以上,靠实力与坚持而非过线即上岸 */
    var v = ensureV4(s);
    var base = track.compete != null ? track.compete : 0.2;
    var p = base
      + ((quizRatio != null ? quizRatio : 0.7) - 0.7) * 1.0
      + (s.attrs.int - 60) / 300
      + (G.eduRank(s) >= 6 ? 0.06 : G.eduRank(s) >= 5 ? 0.03 : -0.04)
      + Math.min(0.25, (v.civilPrep || 0) * 0.05)
      + Math.min(0.04, (s.st.rep || 0) / 1500);
    return U.clamp(p, 0.02, 0.92);
  };
  function civilFailChoice(s, track, why) {
    var v = ensureV4(s);
    var maxAge = G.eduRank(s) >= 6 ? 40 : 35;
    var left = maxAge - s.age;
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '稍后再决定', eyebrow: '考 公 落 榜', title: '这次没上岸，接下来怎么办？',
      desc: why + ' 你已累计报考 ' + v.civilAttempts + ' 次，备考积累 ' + (v.civilPrep || 0) + ' 点（每次报考/备考都会积累，下次录取率更高）。距报考年龄上限还有 ' + left + ' 年。每年只能报考一次。',
      options: [
        { t: '全职备考一年', d: '脱产刷题报班，备考积累 +2，花费约 3 万元，压力上升', mode: 'full' },
        { t: '在职备考', d: '边工作边备考，备考积累 +1，不耽误收入', mode: 'part' },
        ...(s.flags.civilAdjustYear === s.date.y ? [] : [{ t: '调剂基层岗位', d: '转报县乡岗位，竞争小得多，基层也有遴选上升通道（每年仅调剂一次）', mode: 'county' }]),
        { t: '放弃考公', d: '转其他路线，人生不止一条路', mode: 'quit' }
      ],
      onPick: function (i, opt) {
        if (opt.mode === 'full') {
          v.civilPrep = (v.civilPrep || 0) + 2;
          s.st.money -= 30000; s.st.stress = U.clamp(s.st.stress + 10, 0, 100);
          s.attrs.int = U.clamp(s.attrs.int + 0.8, 1, 100);
          addLog(s, 'work', '你决定全职备考一年：报班、刷题、模拟面试，备考积累明显提升（当前 ' + v.civilPrep + ' 点）。明年再战。', true);
        } else if (opt.mode === 'part') {
          v.civilPrep = (v.civilPrep || 0) + 1;
          s.st.stress = U.clamp(s.st.stress + 5, 0, 100);
          addLog(s, 'work', '你选择在职备考，晚上和周末刷题，备考积累 +1（当前 ' + v.civilPrep + ' 点）。', true);
        } else if (opt.mode === 'county') {
          v.civilPrep = (v.civilPrep || 0) + 1;
          s.flags.civilAdjustYear = s.date.y; /* v15 调剂每年至多一次,防同年无限刷 */
          s.flags.civilExamYear = 0; /* 调剂允许同年转报基层 */
          addLog(s, 'work', '你放下身段，调剂报考县乡基层岗位。', true);
          var county = G.CIVIL_EXAM_TRACKS.filter(function (x) { return x.k === 'county'; })[0];
          civilQuiz(s, county);
        } else {
          addLog(s, 'work', '你决定不再考公，转身投入其他人生路线。', true);
        }
      }
    };
  }
  function civilQuiz(s, track) {
    s.flags.civilExamYear = s.date.y;
    ensureV4(s).civilAttempts++; /* v15 报考次数在报名时统一计数(含成功/政审/放弃) */
    beginQuiz(s, {
      title: '公务员录用考试 · ' + track.n, eyebrow: '笔 试', cat: 'public', count: 10, pass: track.pass,
      abilityBonus: G.examAbilityBonus(s, Math.min(0.06, (ensureV4(s).civilPrep || 0) * 0.012)),
      cancellable: true, cancelLabel: '放弃本次考试（今年报考次数已用）',
      onCancel: function () { addLog(s, 'work', '你放弃了今年的公务员考试，今年报考次数已用，备考积累保留，明年可再战。', true); },
      desc: '《行政职业能力测验》与《申论》综合测试，共 10 题，正确率需达 ' + Math.round(track.pass * 100) + '% 过线（智力与备考积累有折算加成）。过线后还要过岗位竞争关：' + track.n + ' 竞争比' + (track.ratio || '') + '，答得越好、备考积累越多，录取率越高；落榜积累备考点，明年再战。',
      onDone: function (r) {
        var ratio = r.total ? r.right / r.total : 0;
        if (!r.ok) {
          ensureV4(s).civilPrep = (ensureV4(s).civilPrep || 0) + 1;
          civilFailChoice(s, track, '笔试未过线（答对 ' + r.right + '/' + r.total + '，' + track.n + '）。');
          return;
        }
        var chance = G.civilAdmissionChance(s, track, ratio);
        if (!U.chance(chance)) {
          ensureV4(s).civilPrep = (ensureV4(s).civilPrep || 0) + 1;
          civilFailChoice(s, track, '笔试过线（答对 ' + r.right + '/' + r.total + '），但岗位竞争太激烈（竞争比' + (track.ratio || '') + '，本次录取率约 ' + Math.round(chance * 100) + '%），面试综合排名靠后，未被录取。');
          return;
        }
        if (s.st.corr > 25) {
          addLog(s, 'work', '政审环节因个人廉政问题被卡，录用资格取消。', true);
          return;
        }
        addLog(s, 'work', '你通过' + track.n + '笔试、面试与政审（竞争比' + (track.ratio || '') + '），成功上岸！', true);
        ensureV4(s).civilLanded++;
        chooseOrgType(s, track);
      }
    });
  }
  G.civilXuandiaoEligible = function (s) {
    if (G.eduRank(s) < 5) return { ok: false, why: '选调生需本科以上学历' };
    if (s.age > 28) return { ok: false, why: '选调生面向应届毕业生，年龄须28周岁以下' };
    if (s.edu.gradYear && s.date.y - s.edu.gradYear > 2) return { ok: false, why: '选调生面向应届毕业生（毕业2年内）' };
    var political = isPartyMember(s) || isYouthMember(s) || (s.honors && s.honors.length > 0) || s.st.rep >= 60;
    if (!political) return { ok: false, why: '选调生须为党员/青年团员或荣誉获得者' };
    return { ok: true, why: '' };
  };
  function startCivilExam(s) {
    var reason = G.civilBlockReason(s);
    if (reason) {
      addLog(s, 'work', '无法报考公务员：' + reason + '。');
      if (G.toast) G.toast(reason, 'bad');
      return;
    }
    if (s.flags.civilExamYear === s.date.y) {
      if (G.toast) G.toast('今年已经报考过了，明年再战（备考积累会保留）', 'bad');
      addLog(s, 'work', '公务员考试每年一次，你今年已经报考过，安心备考等明年。');
      return;
    }
    var er = G.eduRank(s);
    var xdOk = G.civilXuandiaoEligible(s);
    var tracks = G.CIVIL_EXAM_TRACKS.filter(function (t) { return er >= t.needEdu && (!t.xuandiao || xdOk.ok); });
    var v = ensureV4(s);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消报考', eyebrow: '公 务 员 考 试', title: '选择报考层级',
      desc: '报考条件：18—35周岁（硕博40周岁）、大专以上、毕业后报考；国考/省直需本科以上。层级越高平台越大、竞争越激烈：国考竞争比约85:1，县乡约12:1。笔试过线后按竞争与备考积累决定录取。' + (xdOk.ok ? '你符合选调生条件（应届/28岁以下本科以上）。' : '选调生需28岁以下本科以上且为党员/青年团员或荣誉获得者，你暂不符合。') + '已报考 ' + v.civilAttempts + ' 次，备考积累 ' + (v.civilPrep || 0) + ' 点。',
      options: tracks.map(function (t) {
        return { t: t.n, d: t.note + ' · 竞争比' + t.ratio + ' · 预计录取率约 ' + Math.round(G.civilAdmissionChance(s, t, 0.8) * 100) + '%（答对8/10且过线时）', res: '你报名了' + t.n + '。', trackOpt: t };
      }),
      onPick: function (i, opt) { civilQuiz(s, opt.trackOpt); }
    };
  }
  G.startCivilExam = startCivilExam;

  G.civilMajorMatch = function (s, orgName) {
    var major = s.edu.major || '';
    var rules = [
      [/财政|税务|审计/, /财政|税收|会计|审计|金融|经济/],
      [/公安|政法/, /公安|法学|侦查|治安/],
      [/教育/, /教育|师范|汉语言|数学|英语/],
      [/卫生健康|医疗/, /医学|临床|护理|公共卫生|药学/],
      [/住房和城乡建设|自然资源/, /土木|建筑|城乡规划|测绘|土地/],
      [/交通运输/, /交通|土木|车辆|物流/],
      [/发展和改革|市场监督|工商联/, /经济|管理|法学|工商/],
      [/人力资源和社会保障|民政/, /人力资源|社会保障|社会工作|管理/],
      [/司法|法院|检察院|纪委|监委/, /法学|知识产权|监狱学/],
      [/宣传|文化/, /新闻|汉语言|传播|历史|哲学/],
      [/组织部|办公厅|办公室|政协|人大|党委|统战/, /汉语言|法学|政治|行政管理|哲学|历史/],
      [/应急/, /安全|消防|应急|化工/]
    ];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i][0].test(orgName)) return rules[i][1].test(major);
    }
    return null;
  };
  G.civilOrgEligible = function (s, ot) {
    if (!ot) return false;
    if (ot.cert && !G.hasCert(s, ot.cert)) return false;
    if ((ot.k === 'court' || ot.k === 'proc') && !/法学|知识产权|监狱学/.test(s.edu.major || '')) return false;
    if (ot.k === 'party' && !((s.partyInfo && s.partyInfo.party === 'ccp') || (s.partyInfo && s.partyInfo.party === 'youth' && s.partyInfo.youthParent === 'ccp'))) return false;
    if (ot.k === 'democratic' && !(isPartyMember(s) && s.partyInfo.party !== 'ccp')) return false;
    return true;
  };
  function chooseOrgType(s, t) {
    var opts = [];
    G.CIVIL_ORG_TYPES.forEach(function (ot) {
      var lv = t.orgLevel;
      if (lv > ot.maxLv || lv < (ot.minLv || 1)) return;
      if (!ot.orgs || !ot.orgs[lv]) return;
      if (!G.civilOrgEligible(s, ot)) return; /* v15 统一机关准入闸 */
      opts.push({
        t: ot.n, d: '公务员范围：' + ot.scope, note: ot.cert ? '需持' + ot.cert : '可选',
        orgType: ot, res: '你被分配到' + ot.n + '系统。'
      });
    });
    if (!opts.length) { enterCivil(s, t, G.getOrgType('gov'), '政府办公室'); return; }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '放弃本次录用', onCancel: function () { addLog(s, 'work', '你放弃了本次公务员录用资格，回到自由择业状态。', true); if (G.toast) G.toast('已放弃本次录用'); }, eyebrow: '机 关 选 择', title: '选择机关类型（共 8 类）',
      desc: '根据《公务员范围规定》，以下 8 类机关中除工勤人员以外的工作人员列入公务员范围。' + (t.orgLevel > 2 ? '部分机关类型在该层级不设机构。' : ''),
      options: opts,
      onPick: function (i, opt) {
        chooseOrgDept(s, t, opt.orgType);
      }
    };
  }

  function chooseOrgDept(s, t, ot) {
    var list = (ot.orgs[t.orgLevel] || []).slice();
    if (ot.k === 'democratic' && s.partyInfo && s.partyInfo.party) {
      var short = (G.partyByKey(s.partyInfo.party) || {}).short || '';
      var own = list.filter(function (o) { return short && o.indexOf(short) === 0; });
      if (own.length) list = own; /* 民主党派机关只进本党派机关 */
    }
    var picks = [];
    var copy = list.slice();
    for (var i = 0; i < 5 && copy.length; i++) picks.push(copy.splice(U.int(0, copy.length - 1), 1)[0]);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '放弃本次录用', onCancel: function () { addLog(s, 'work', '你放弃了本次公务员录用资格，回到自由择业状态。', true); if (G.toast) G.toast('已放弃本次录用'); }, eyebrow: '岗 位 选 择', title: '选择具体单位（' + ot.n + ' · ' + G.CIVIL_ORG_LEVEL_NAME[t.orgLevel] + '）',
      desc: '不同单位决定你的工作内容与未来可达到的职务层次。' + (ot.non && ot.non !== '——' ? '（注意：' + ot.non + '不属于公务员范围）' : ''),
      options: picks.map(function (o) {
        var mm = G.civilMajorMatch(s, o);
        return { t: o, d: G.CIVIL_ORG_LEVEL_NAME[t.orgLevel] + ' · ' + ot.n + ' · ' + (mm === null ? '专业不限' : mm ? '专业对口（晋升有优势）' : '专业不对口（晋升打折）'), res: '你进入' + o + '工作。', orgName: o };
      }),
      onPick: function (i, opt) {
        enterCivil(s, t, ot, opt.orgName);
      }
    };
  }

  function enterCivil(s, t, ot, orgName) {
    var j = makeJob(s, 'civil', 0);
    j.orgLevel = t.orgLevel;
    j.tier = s.loc.tier;
    j.orgType = ot.k;
    j.orgTypeName = ot.n;
    j.org = orgName;
    j.concurrent = [];
    j.posI = -1;
    j.posMonths = 0;
    j.leader = false;
    j.track = '';
    var er = G.eduRank(s), rankI = 0, lvNum = 27;
    if (er >= 7) { rankI = 4; lvNum = 22; }
    else if (er >= 6) { rankI = 2; lvNum = 24; }
    else if (er >= 5) { rankI = 1; lvNum = 26; }
    else { rankI = 0; lvNum = 27; }
    j.rankI = rankI;
    j.lv = lvNum;
    j.majorMatch = G.civilMajorMatch(s, orgName);
    j.civilProbation = 12; /* v15 新录用公务员试用期1年,期满考核合格转正定级 */
    j.xuandiao = !!t.xuandiao;
    j.grassrootsMonths = t.xuandiao ? 24 : 0; /* 选调生基层锻炼2年 */
    j.orgLuck = Math.round(U.clamp(0.55 + (Math.random() + Math.random()) / 2 * 0.95, 0.55, 1.5) * 100) / 100; /* v7 组织评价/职数运气,拉开终局分布 */
    refreshCivilJob(j);
    s.job = j;
    s.phase = 'work';
    if (G.syncPartyBranch) G.syncPartyBranch(s);
    addLog(s, 'work', '你通过' + t.n + '，进入' + ot.n + '·' + orgName + '，试用期1年，拟定职级' + j.rankTitle + '，级别' + G.civilLvName(j.lv) + '，月薪 ' + U.money(j.salary) + ' 元。' + (j.xuandiao ? '作为选调生，先到基层锻炼2年。' : ''), true);
    s.jobHistory.push({ year: s.date.y, text: '考入' + orgName + '（' + j.rankTitle + '）' });
  }

  function startPostgrad(s, phd) {
    /* v7 守卫:已有硕士只能考博、已有博士不再深造、年龄上限,杜绝无限考研死循环 */
    if (phd) {
      if (G.eduRank(s) !== 6) { if (G.toast) G.toast('考博需先取得硕士学位。', 'bad'); return; }
      if (s.age > 40) { if (G.toast) G.toast('考博年龄上限40岁，请先就业。', 'bad'); addLog(s, 'edu', '你已超过考博年龄上限，决定先就业。', true); afterGraduate(s); return; }
    } else {
      if (G.eduRank(s) >= 6) { if (G.toast) G.toast('你已有硕士学位，可选择考博或就业。', 'bad'); return; }
      if (s.age > 40) { if (G.toast) G.toast('考研年龄上限40岁，请先就业。', 'bad'); addLog(s, 'edu', '你已超过考研年龄上限，决定先就业。', true); afterGraduate(s); return; }
    }
    /* 考研/考博每年一次:连败/放弃后需间隔12个月备考,不能同日无限重试 */
    var pgMk = monthKeyOf(s);
    if (typeof s.flags.lastPostgradMonth === 'number' && pgMk - s.flags.lastPostgradMonth < 12) {
      if (G.toast) G.toast((phd ? '考博' : '考研') + '每年一次，今年已参加过，还需 ' + (12 - (pgMk - s.flags.lastPostgradMonth)) + ' 个月才能再考。先就业或备考。', 'bad');
      addLog(s, 'edu', '你今年已经参加过' + (phd ? '考博' : '考研') + '，下一次考试在明年，先安排就业与备考。', true);
      afterGraduate(s);
      return;
    }
    s.flags.lastPostgradMonth = pgMk;
    beginQuiz(s, {
      title: phd ? '博士研究生入学考试' : '研究生入学考试', eyebrow: phd ? '考 博' : '考 研', cat: 'general', count: 8, pass: phd ? 0.75 : 0.62,
      abilityBonus: G.examAbilityBonus(s, Math.min(0.05, (s.flags.postgradPrep || 0) * 0.02)),
      cancellable: true, cancelLabel: '放弃考试，先就业',
      onCancel: function () { addLog(s, 'edu', '你放弃了' + (phd ? '考博' : '考研') + '，决定先就业。', true); afterGraduate(s); },
      desc: (phd ? '专业课 + 英语 + 科研潜力面试，共 8 题，正确率需达 75% 过线。' : '政治 + 英语 + 专业课，共 8 题，正确率需达 62% 过线。') + '过线后按院校竞争录取：答得越好、智力越高、备考越久，录取率越高；落榜积累备考经验，明年可再战。',
      onDone: function (r) {
        if (!r.ok) {
          s.flags.postgradPrep = (s.flags.postgradPrep || 0) + 1;
          addLog(s, 'edu', (phd ? '考博' : '考研') + '未过线（答对 ' + r.right + '/' + r.total + '），你决定先工作，备考经验已积累。', true);
          afterGraduate(s);
          return;
        }
        /* 批次5 录取竞争:过线≠上岸 */
        var admitP = U.clamp((phd ? 0.48 : 0.55) + (r.ratio - (phd ? 0.75 : 0.62)) * 0.85
          + (s.attrs.int - 60) / 350 + Math.min(0.16, (s.flags.postgradPrep || 0) * 0.05), 0.08, 0.93);
        if (!U.chance(admitP)) {
          s.flags.postgradPrep = (s.flags.postgradPrep || 0) + 1;
          addLog(s, 'edu', (phd ? '考博' : '考研') + '过线（答对 ' + r.right + '/' + r.total + '）但复试排名靠后未被录取（本次录取率约 ' + Math.round(admitP * 100) + '%），先工作一年，明年再战。', true);
          afterGraduate(s);
          return;
        }
        s.edu.stage = phd ? 'phd' : 'grad';
        s.edu.degree = phd ? '博士' : '硕士'; s.edu.level = s.edu.degree;
        s.edu.semIndex = 0; s.edu.totalSem = phd ? 8 : 6; s.edu.credits = 0; s.edu.thesis = false;
        s.phase = 'grad';
        s.flags.masterSchool = s.edu.uni;
        addLog(s, 'edu', '你考上了' + s.edu.uni + '的' + (phd ? '博士研究生' : '研究生') + '。', true);
      }
    });
  }
  G.startPostgrad = startPostgrad;

  /* ==========================================================
     参军入伍 / 军队体系
     ========================================================== */
  G.enlistCheck = function (s) {
    var unmet = [];
    var ageCap = G.eduRank(s) >= 7 ? 28 : 26; /* v10 义务兵年龄放宽到26岁,高中/中专/大专友好 */
    if (G.isHMT(s)) unmet.push('港澳台籍不参加内地征兵，可在内地升学就业');
    if (s.age < 18) unmet.push('年龄需满18岁（当前' + s.age + '岁）');
    if (s.age > ageCap) unmet.push('年龄超过' + ageCap + '岁上限（当前' + s.age + '岁，义务兵26岁内均可报名）');
    if (s.attrs.con < 35) unmet.push('体质需≥35（义务兵标准，当前' + Math.round(s.attrs.con) + '，还差' + Math.ceil(35 - s.attrs.con) + '点）'); /* v10 义务兵体质门槛35 */
    return { ok: !unmet.length, unmet: unmet };
  };
  /* v17 onAbort：毕业出路中参军被取消/体检未过时返回毕业出路选择，不再卡在校阶段 */
  function enlist(s, onAbort) {
    if (s.job && s.job.cat === 'military') { if (G.toast) G.toast('你已是现役军人。', 'bad'); return; }
    if (s.job && s.job.special === 'civil') { if (G.toast) G.toast('你现在是公务员，在职期间不能应征入伍，请先辞去公职。', 'bad'); addLog(s, 'work', '公务员在职期间不能应征入伍，请先辞去公职。'); return; }
    if (s.biz) { if (G.toast) G.toast('你正在经营公司，请先关闭公司后再应征入伍。', 'bad'); return; }
    if (s.job) { if (G.toast) G.toast('你现在在职，请先辞职后再应征入伍。', 'bad'); addLog(s, 'work', '在职期间不能应征入伍，请先辞职。'); return; }
    if (s.flags && s.flags.retired) { if (G.toast) G.toast('你已退休，不能再应征入伍。', 'bad'); return; }
    var chk = G.enlistCheck(s);
    if (!chk.ok) {
      addLog(s, 'work', '应征体检未通过：' + chk.unmet.join('；') + '。', true);
      if (G.toast) G.toast('体检未通过：' + chk.unmet.join('；'), 'bad');
      if (s.attrs.con < 35 && s.age >= 16 && s.age <= 26) {
        s.pending = {
          kind: 'choice', cancellable: true, cancelLabel: '取消', onCancel: onAbort || null, eyebrow: '体 检 未 通 过', title: '体质不达标，怎么办？',
          desc: '义务兵体检要求体质≥35，你当前体质 ' + Math.round(s.attrs.con) + '，还差 ' + Math.ceil(35 - s.attrs.con) + ' 点。可以通过体能训练提升后复检，26岁前都有机会。',
          options: [
            { t: '参加体能训练（3个月）', d: '跑步+力量训练，体质 +8~14，花费约 2000 元，压力上升', mode: 'train' },
            { t: '放弃参军', d: '换一条人生路线', mode: 'quit' }
          ],
          onPick: function (i, opt) {
            if (opt.mode === 'train') {
              var gain = U.int(8, 14); /* v10 训练增益上调,一次训练大概率达标 */
              s.attrs.con = U.clamp(s.attrs.con + gain, 1, 100);
              s.st.money -= 2000; s.st.stress = U.clamp(s.st.stress + 6, 0, 100); s.st.hp = U.clamp(s.st.hp + 3, 0, 100);
              addLog(s, 'work', '你坚持体能训练三个月，体质提升到 ' + Math.round(s.attrs.con) + '（+' + gain + '）。' + (s.attrs.con >= 35 ? '已达到义务兵体检标准，可以重新报名复检！' : '仍未达到35点，可以继续训练。'), true);
              if (G.toast) G.toast('体质 ' + Math.round(s.attrs.con) + (s.attrs.con >= 35 ? '，可复检入伍' : '，继续训练'), s.attrs.con >= 35 ? 'good' : '');
            } else addLog(s, 'work', '你放弃了参军的打算。');
            if (onAbort) onAbort();
          }
        };
        return;
      }
      if (onAbort) onAbort();
      return;
    }
    if (G.isStudent(s) && s.edu.stage === 'college' && s.age < 18) { if (onAbort) onAbort(); return; }
    var canOfficer = G.eduRank(s) >= 5 && s.attrs.con >= 40 && s.age <= (G.eduRank(s) >= 7 ? 28 : G.eduRank(s) >= 6 ? 26 : 24); /* v10 直招军官体质40,义务兵35 */
    var opts = [
      { t: '义务兵（士兵）', d: '服役2年，可转士官、考军校提干', res: '你报名参军，成为一名义务兵。', kind: 'soldier', note: canOfficer ? '' : '士兵通道' }
    ];
    if (canOfficer) opts.unshift({ t: '直招军官（本科及以上）', d: '本科授少尉、硕士授中尉、博士授上尉', note: '学历通道·起点高', res: '你通过了直招军官选拔。', kind: 'officer' });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消入伍', onCancel: onAbort || null, eyebrow: '应 征 入 伍', title: '服现役方式',
      desc: '体检通过（体质 ' + Math.round(s.attrs.con) + '，义务兵标准≥35' + (canOfficer ? '，直招军官标准≥40已达标' : '') + '）、政审通过。士兵与军官是两条不同的发展通道：士兵按军衔（列兵→一级军士长）晋升，军官按军衔与职务级别（排职→战区职）晋升，可转业安置。',
      options: opts,
      onPick: function (i, opt) {
        chooseMilService(s, opt.kind, onAbort);
      }
    };
  }
  G.enlist = enlist;

  function chooseMilService(s, kind, onAbort) {
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消入伍', onCancel: onAbort || null, eyebrow: '军 种 选 择', title: '选择军种',
      desc: '陆军、海军、空军、火箭军为军种；军事航天、网络空间、信息支援、联勤保障为兵种；另有武警部队。军种→兵种→部队类型逐级分配。',
      options: G.MIL_SERVICES.map(function (sv) {
        return { t: sv.n + '（' + sv.kind + '）', d: sv.desc + ' · 兵种：' + sv.branches.join('、'), res: '你成为' + sv.n + '的一员。', service: sv };
      }),
      onPick: function (i, opt) {
        chooseMilBranch(s, kind, opt.service, onAbort);
      }
    };
  }

  function chooseMilBranch(s, kind, sv, onAbort) {
    var list = sv.branches.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 6);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消入伍', onCancel: onAbort || null, eyebrow: '兵 种 选 择', title: sv.n + ' · 选择兵种',
      desc: '不同兵种训练内容与发展方向不同。',
      options: list.map(function (b) {
        return { t: sv.n + ' · ' + b, d: '部队类型：' + G.milUnitOf(b) + ' · ' + (kind === 'officer' ? '军官起点：按学历授少尉/中尉/上尉' : '士兵起点：列兵（义务兵，期满转军士）'), res: '你被分配到' + sv.n + b + '部队。', branch: b };
      }),
      onPick: function (i, opt) {
        createMilitary(s, kind, sv, opt.branch);
      }
    };
  }

  function createMilitary(s, kind, sv, branch) {
    var id = kind === 'officer' ? 'officer' : 'soldier';
    var startRank = id === 'officer' ? (G.eduRank(s) >= 7 ? 2 : G.eduRank(s) >= 6 ? 1 : 0) : 0;
    var j = makeJob(s, id, startRank);
    j.service = sv.n;
    j.branch = branch;
    j.track = sv.n + '·' + branch;
    j.milTrack = 'cmd';
    j.milSource = id === 'officer' ? '直招军官' : '义务兵入伍';
    j.unitType = G.milUnitOf(branch);
    j.company = '中国人民解放军' + sv.n + '某' + branch + '部队';
    j.salary = j.basePay;
    j.salaryBase = j.salary;
    j.rankName = id === 'officer' ? (j.ladder[startRank].n + '（' + (j.ladder[startRank].post || '排职') + '）') : (j.ladder[0].n + ' · ' + branch + '兵');
    j.company = sv.n === '武警部队' ? '中国人民武装警察部队' + branch : '中国人民解放军' + sv.n + '某' + branch + '部队';
    s.job = j;
    s.phase = 'work';
    s.flags.veteran = true;
    j.enlistYear = s.date.y;
    /* 现役军人政治面貌锁定：民主党派成员入伍后组织关系转入军队 */
    if (s.partyInfo.application && s.partyInfo.application.key !== 'ccp' && s.partyInfo.application.stage === 'activist') {
      s.partyInfo.application.key = 'ccp';
      addLog(s, 'work', '入伍后现役军人政治面貌锁定，你的入党申请转入中国共产党继续考察，进度保留。', true);
    }
    if (isPartyMember(s) && s.partyInfo.party !== 'ccp') {
      addLog(s, 'work', '入伍后组织关系转入军队，你退出原民主党派，成为中共预备党员（现役军人政治面貌锁定）。', true);
      s.partyInfo.party = 'ccp'; s.partyInfo.youth = false; s.partyInfo.application = null;
    }
    addLog(s, 'work', '你入伍了，' + sv.n + '·' + branch + '（' + j.unitType + '），' + (id === 'officer' ? '直招军官授' + j.ladder[startRank].n + '军衔，任' + (j.ladder[startRank].post || '排职') + '。' : '成为义务兵，军衔列兵；期满未提干默认转士官路线。'), true);
    s.jobHistory.push({ year: s.date.y, text: '入伍：' + sv.n + '·' + branch });
  }

  /* 士兵考军校（提干） */
  function milAcademy(s) {
    var j = s.job;
    if (!j || j.cat !== 'military') return;
    if (j.id !== 'soldier') { if (G.toast) G.toast('你已经是军官了。'); return; }
    if (G.isCadet(s)) { if (G.toast) G.toast('你已是军校学员，保留军籍在读，毕业后授少尉回部队。'); return; }
    if (s.age > 23) { if (G.toast) G.toast('超过报考军校年龄（23周岁）。', 'bad'); return; }
    if (G.eduRank(s) < 3) { if (G.toast) G.toast('报考军校需高中（中专）以上学历。', 'bad'); return; }
    beginQuiz(s, {
      title: '军队院校招生考试', eyebrow: '考 军 校', cat: 'military', count: 8, pass: 0.62,
      abilityBonus: G.examAbilityBonus(s, 0),
      cancellable: true, cancelLabel: '放弃考试',
      onCancel: function () { addLog(s, 'work', '你放弃了军队院校招生考试，继续在部队服役。'); },
      desc: '军事共同科目 + 文化科目，共 8 题，正确率需达 62% 可被军校录取（智力有折算加成）。' + (G.eduRank(s) >= 4 ? '大专士兵走军校专升本，学制2年' : '高中士兵读军校本科，学制4年') + '：保留军籍与军龄，免学费、包吃住、每月津贴2200元，毕业取得本科学历并授少尉军衔回部队任军官，不参加地方专升本/自考。',
      onDone: function (r) {
        if (!r.ok) { addLog(s, 'work', '军校招生考试未通过（答对 ' + r.right + '/' + r.total + '）。'); return; }
        /* 军校通道:大专士兵专升本2年/高中士兵本科4年;保留军籍军龄,免学费包吃住,
           不进普通大学阶段、不扣学费生活费,毕业本科授少尉回部队 */
        var cadetYears = G.eduRank(s) >= 4 ? 2 : 4;
        j.cadetYears = cadetYears;
        j.cadetStartYear = s.date.y;
        j.cadetUntilYear = s.date.y + cadetYears;
        j.rankName = '军校学员';
        j.salary = 2200; j.salaryBase = 2200;
        s.phase = 'work';
        if (s.edu) { s.edu.stage = 'none'; s.edu.isUpgrade = false; }
        if (s.selfStudy) s.selfStudy.active = false;
        addLog(s, 'work', '你考入军队院校，成为军校学员（' + (cadetYears === 2 ? '军校专升本' : '军校本科') + '，学制' + cadetYears + '年）。保留军籍与军龄，免学费、包吃住，学员津贴每月2200元，毕业取得本科学历并授少尉军衔回部队。', true);
        s.jobHistory.push({ year: s.date.y, text: '考入军校（学员，保留军籍）' });
      }
    });
  }

  /* 军队发展路径选择（扩大细分） */
  G.milChooseTrack = function (s) {
    s = s || G.state;
    if (!s || !s.job || s.job.cat !== 'military') { if (G.toast) G.toast('只有现役军人可以选择发展路径。', 'bad'); return; }
    var j = s.job;
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '军 队 发 展 路 径', title: '选择你的军旅方向',
      desc: '军队岗位细分：指挥管理、技术保障、政治工作、后勤保障、纪检监察。不同路径影响晋升、津贴与转业安置。当前：' + G.milTrackName(j.milTrack || 'cmd') + '。',
      options: G.MIL_TRACKS.map(function (t) {
        return { t: t.n, d: t.desc + (j.milTrack === t.k ? ' · 当前路径' : ''), trackK: t.k };
      }),
      onPick: function (i, opt) {
        if (j.milTrack === opt.trackK) { if (G.toast) G.toast('你已在「' + G.milTrackName(opt.trackK) + '」路径，无需重复选择。'); return; }
        var mk = monthKeyOf(s);
        if (typeof j.lastMilTrackMonth === 'number' && mk - j.lastMilTrackMonth < 12) {
          if (G.toast) G.toast('军旅路径调整需经组织批准，两次调整至少间隔 12 个月（还需 ' + (12 - (mk - j.lastMilTrackMonth)) + ' 个月）。', 'bad');
          return;
        }
        /* 技术津贴状态制:进入技术路径+6%,离开时扣回,连点/来回切换不能叠加刷工资 */
        if (j.milTechBonus && opt.trackK !== 'tech') { j.salary = Math.round(j.salary / 1.06); j.milTechBonus = false; }
        if (!j.milTechBonus && opt.trackK === 'tech') { j.salary = Math.round(j.salary * 1.06); j.milTechBonus = true; }
        j.milTrack = opt.trackK;
        j.lastMilTrackMonth = mk;
        j.track = (j.service || '军队') + '·' + (j.branch || '') + '·' + G.milTrackName(opt.trackK);
        j.milTrackBonus = j.milTrackBonus || {};
        if (opt.trackK === 'insp' && !j.milTrackBonus.insp) { j.milTrackBonus.insp = true; s.st.corr = Math.max(0, s.st.corr - 5); s.attrs.mor = U.clamp(s.attrs.mor + 1, 1, 100); }
        if (opt.trackK === 'pol' && !j.milTrackBonus.pol) { j.milTrackBonus.pol = true; s.st.rep = U.clamp(s.st.rep + 3, -50, 100); }
        addLog(s, 'work', '你调整了军旅发展路径，专攻「' + G.milTrackName(opt.trackK) + '」方向' + (opt.trackK === 'tech' ? '，技术岗位津贴使月薪上调6%（离开技术路径时取消）' : '') + '。', true);
        if (G.toast) G.toast('已选择路径：' + G.milTrackName(opt.trackK), 'good');
      }
    };
  };

  /* 军队演训/比武任务 */
  G.milDrill = function (s) {
    s = s || G.state;
    if (!s || !s.job || s.job.cat !== 'military') { if (G.toast) G.toast('只有现役军人可以参加演训任务。', 'bad'); return; }
    var j = s.job;
    if (j.cadetUntilYear && s.date.y < j.cadetUntilYear) { if (G.toast) G.toast('军校学员以学业训练为主，毕业后参加演训。'); return; }
    if (j.lastDrillYear === s.date.y) { if (G.toast) G.toast('今年已经执行过演训任务。'); return; }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消参加', eyebrow: '年 度 演 训', title: '今年的演训任务',
      desc: '演训是年度大事件：立功不再是家常便饭，嘉奖常见、三等功稀有、二等功需要重大任务中的突出表现。',
      options: [
        { t: '常规演训科目', d: '稳扎稳打，立功机会小，体质有锻炼', mode: 'normal' },
        { t: '高强度比武考核', d: '竞争激烈，立功机会翻倍，但有受伤风险', mode: 'hard' },
        { t: '带队指挥演练', d: '考验指挥与情商，表现好晋升考核加分', mode: 'lead' }
      ],
      onPick: function (i, opt) {
        j.lastDrillYear = s.date.y;
        s.st.stress = U.clamp(s.st.stress + (opt.mode === 'hard' ? 12 : 8), 0, 100);
        var p = 0.09 + (j.milTrack === 'cmd' ? 0.03 : 0) + s.attrs.con / 900 + s.st.rep / 1400;
        if (opt.mode === 'hard') p *= 2.1;
        if (opt.mode === 'lead') p = p * 1.3 + s.attrs.eq / 800;
        p = U.clamp(p, 0.04, 0.45);
        if (opt.mode === 'hard' && U.chance(0.10)) {
          s.st.hp = U.clamp(s.st.hp - U.int(4, 10), 0, 100);
          addLog(s, 'health', '高强度比武中你不慎受伤，住院休养了一段时间。', true);
        }
        if (U.chance(p)) {
          var roll = Math.random();
          var hon = roll < 0.03 ? '二等功' : roll < 0.22 ? '三等功' : '嘉奖';
          s.st.rep = U.clamp(s.st.rep + (hon === '嘉奖' ? 2 : 5), -50, 100);
          j.perf = U.clamp((j.perf || 60) + (hon === '嘉奖' ? 4 : 8), 0, 100);
          ensureV4(s).milHonors++;
          if (s.honors) s.honors.push({ name: '军队' + hon, year: s.date.y, age: s.age });
          addLog(s, 'work', '你在' + j.service + '年度演训中表现突出，荣立' + hon + '，部队通报表扬。', true);
          if (G.toast) G.toast('演训立功：' + hon, 'good');
        } else {
          addLog(s, 'work', '你参加了年度演训，顺利完成科目，军事素质得到锻炼（今年未立功）。');
          s.attrs.con = U.clamp(s.attrs.con + 1, 1, 100);
          if (opt.mode === 'lead') j.perf = U.clamp((j.perf || 60) + 3, 0, 100);
          if (G.toast) G.toast('演训结束，体质 +1');
        }
      }
    };
  };

  /* 现役军内学习：进修/技能/学历，每年一次，真实影响晋升与转业 */
  G.milStudy = function (s, kind) {
    s = s || G.state;
    if (!s || !s.job || s.job.cat !== 'military') return;
    var j = s.job;
    if (j.lastMilStudyYear === s.date.y) { if (G.toast) G.toast('今年已经参加过军内学习培训。'); return; }
    j.lastMilStudyYear = s.date.y;
    j.perf = U.clamp((j.perf || 60) + 6, 0, 100);
    s.st.stress = U.clamp(s.st.stress + 5, 0, 100);
    if (kind === 'skill') {
      s.attrs.con = U.clamp(s.attrs.con + 2, 1, 100);
      j.salary = Math.round(j.salary * 1.03);
      addLog(s, 'work', '你通过军事技能鉴定，专业技能等级提升，岗位津贴上调3%，军士/军官晋升考核加分。', true);
    } else if (kind === 'degree') {
      s.attrs.int = U.clamp(s.attrs.int + 2, 1, 100);
      s.flags.milDegreeStudy = (s.flags.milDegreeStudy || 0) + 1;
      addLog(s, 'work', '你参加军内学历提升学习（军队院校函授），结业成绩记入档案，转业安置时加分。', true);
    } else {
      s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
      addLog(s, 'work', '你参加军校任职进修培训，结业考核优秀，晋升评审加分、声誉提升。', true);
    }
    if (G.toast) G.toast('军内学习完成，晋升考核加分', 'good');
  };

  /* 转业 / 退役安置：B2 差额补贴 + 自主择业双通道，不再断崖降薪 */
  function finishMilService(s, j) {
    var v = ensureV4(s);
    var years = Math.max(1, Math.floor(G.milServiceMonths(s, j) / 12));
    v.milYears = Math.max(v.milYears || 0, years);
    var rankName = (j.ladder && j.ladder[j.rankI]) ? j.ladder[j.rankI].n : j.rankName;
    if (j.id === 'officer' || !v.milHighest) v.milHighest = rankName;
    if (j.id === 'officer') v.maxMilRankI = Math.max(v.maxMilRankI, j.rankI);
    return years;
  }
  G.finishMilService = finishMilService;
  function transferCivil(s) {
    var j = s.job;
    if (!j || j.cat !== 'military') return;
    if (j.cadetUntilYear && s.date.y < j.cadetUntilYear) { if (G.toast) G.toast('军校学员毕业后才能转业。', 'bad'); return; }
    var oldSalary = j.salary || 0;
    if (j.id === 'officer') {
      if (j.rankI < 2) { if (G.toast) G.toast('军官服役满一定年限（上尉及以上）方可转业。', 'bad'); return; }
      var p = G.MIL_OFFICER_POSTS[j.rankI];
      /* v22修复:转业安置同样过政治面貌门槛——处级以上领导职务须中共党员,
         民主党派政府副职上限厅局副(pos4),群众/团员上限县处副(pos2),不再群众任市长;
         职级/级别/差额补贴按原军衔对应保留,入党后可再晋升 */
      var partyK2 = s.partyInfo && s.partyInfo.party;
      var posCap = partyK2 === 'ccp' ? 9 : (isPartyMember(s) ? 4 : 2);
      var effPos = Math.min(p.civilPos, posCap);
      var cappedNote = effPos < p.civilPos ? '（受政治面貌门槛限制：处级以上领导职务须中共党员，安置职务封顶，职级与补贴按原对应保留，入党后可晋升）' : '';
      var orgLevel = effPos >= 6 ? 4 : effPos >= 4 ? 3 : effPos >= 2 ? 2 : effPos >= 0 ? 2 : 1;
      var ot = G.getOrgType('gov');
      var orgName = U.pick(ot.orgs[orgLevel] || ['市政府办公室']);
      var probe = makeJob(s, 'civil', 0);
      probe.orgLevel = orgLevel; probe.orgType = 'gov'; probe.orgTypeName = '政府机关'; probe.org = orgName;
      probe.rankI = p.civilRank; probe.posI = effPos; probe.posMonths = 0; probe.concurrent = []; probe.committeeRole = '';
      probe.lv = p.civilLv;
      refreshCivilJob(probe);
      var newSalary = probe.salary;
      var subsidy = Math.max(0, Math.round(oldSalary * 0.85) - newSalary);
      var bonus = 150000 + j.rankI * 60000 + (s.certs || []).length * 20000; /* 证书转业安置加分：每证+2万安置费 */
      var selfBonus = bonus + oldSalary * 24;
      s.pending = {
        kind: 'choice', cancellable: true, cancelLabel: '暂不转业', eyebrow: '转 业 安 置', title: '选择转业方式',
        desc: '你现月薪 ' + U.money(oldSalary) + ' 元。计划安置到' + orgName + '任' + (probe.posTitle || probe.rankTitle) + cappedNote + '，地方月薪约 ' + U.money(newSalary) + ' 元，差额部分由转业差额补贴补足（按原薪85%保底，补贴3年逐年递减）。自主择业则一次性领取更高补助并按月领取退役金，自谋职业/创业。',
        options: [
          { t: '计划安置（进机关）', d: '安置费 ' + U.money(bonus) + ' 元 + 差额补贴约 ' + U.money(subsidy) + ' 元/月（3年递减）', mode: 'plan' },
          { t: '自主择业', d: '一次性补助 ' + U.money(selfBonus) + ' 元 + 退役金约 ' + U.money(Math.round(oldSalary * 0.35)) + ' 元/月（5年），自谋职业', mode: 'self' }
        ],
        onPick: function (i, opt) {
          var years = finishMilService(s, j);
          if (opt.mode === 'plan') {
            probe.transferSubsidy = subsidy;
            probe.transferSubsidyMonths = 36;
            probe.transferOldSalary = oldSalary;
            s.job = probe; s.phase = 'work';
            /* v22修复:转业落职务与晋升同口径——主官异地交流+支部/党内身份同步 */
            if (probe.posI >= 2 && G.civilIsLeadingPost(probe) && G.assignWorkLoc) {
              var wl2 = G.assignWorkLoc(s, probe.orgLevel);
              if (wl2) addLog(s, 'work', '组织安排异地交流任职：你离开户籍地，赴' + wl2.path + '工作（党代会代表按工作地选举）。', true);
            }
            if (G.syncPartyBranch) G.syncPartyBranch(s);
            if (G.syncPartyIdentity) G.syncPartyIdentity(s, true);
            s.st.money += bonus;
            addLog(s, 'work', '你服役' + years + '年后转业安置到' + orgName + '，任' + (probe.posTitle || probe.rankTitle) + '（级别' + G.civilLvName(probe.lv) + '），月薪 ' + U.money(newSalary) + ' 元' + (subsidy > 0 ? '，另有转业差额补贴约 ' + U.money(subsidy) + ' 元/月（3年内逐年递减），收入平稳过渡' : '') + '，领取转业安置费 ' + U.money(bonus) + ' 元。', true);
            s.jobHistory.push({ year: s.date.y, text: '转业安置：' + orgName + ' · ' + (probe.posTitle || probe.rankTitle) });
          } else {
            s.job = null; s.phase = 'work';
            s.st.money += selfBonus;
            s.transferPension = Math.round(oldSalary * 0.35);
            s.transferPensionMonths = 60;
            addLog(s, 'work', '你服役' + years + '年后选择自主择业，领取一次性补助 ' + U.money(selfBonus) + ' 元，并按月领取退役金约 ' + U.money(s.transferPension) + ' 元（5年）。接下来靠自己闯。', true);
            s.jobHistory.push({ year: s.date.y, text: '自主择业退役' });
          }
          s.flags.transferred = true; startVeteranLife(s);
          s.flags.transferOldSalary = oldSalary;
          s.flags.transferNewSalary = opt.mode === 'plan' ? newSalary + subsidy : s.transferPension;
        }
      };
    } else {
      if (j.rankI < 4) { if (G.toast) G.toast('军士需服役满上士（约12年）方可转业安置，义务兵/初级军士期满退役自主就业。', 'bad'); return; }
      var bonus2 = 80000 + j.rankI * 40000 + (s.certs || []).length * 20000; /* 证书退役安置加分 */
      var years2 = finishMilService(s, j);
      s.pending = {
        kind: 'choice', cancellable: true, cancelLabel: '暂不退役', eyebrow: '退 役 安 置', title: '选择退役安置方式',
        desc: '你现津贴 ' + U.money(oldSalary) + ' 元/月，服役' + years2 + '年。计划安置进国有企业专岗；自主就业一次性补助更高，自谋职业。',
        options: [
          { t: '计划安置（进国企）', d: '退役金 ' + U.money(bonus2) + ' 元 + 国企退役军人专岗', mode: 'plan' },
          { t: '自主就业', d: '一次性补助 ' + U.money(bonus2 + oldSalary * 18) + ' 元，自谋职业/创业', mode: 'self' }
        ],
        onPick: function (i, opt) {
          if (opt.mode === 'plan') {
            s.st.money += bonus2;
            var nj2 = makeJob(s, 'soe_staff', 1);
            nj2.company = s.loc.city + '国有企业'; nj2.rankName = '退役军人专岗';
            s.job = nj2;
            addLog(s, 'work', '你光荣退役，领取退役金 ' + U.money(bonus2) + ' 元，被安置到' + nj2.company + '工作。', true);
            s.jobHistory.push({ year: s.date.y, text: '退役安置至' + nj2.company });
            s.flags.transferNewSalary = nj2.salary;
          } else {
            var amt = bonus2 + oldSalary * 18;
            s.st.money += amt;
            s.job = null; s.phase = 'work';
            addLog(s, 'work', '你光荣退役，选择自主就业，领取一次性补助 ' + U.money(amt) + ' 元。', true);
            s.jobHistory.push({ year: s.date.y, text: '自主就业退役' });
            s.flags.transferNewSalary = 0;
          }
          s.flags.transferred = true; startVeteranLife(s);
          s.flags.transferOldSalary = oldSalary;
        }
      };
    }
  }
  G.transferCivil = transferCivil;

  /* ==========================================================
     创业系统（大学生 50 万创业扶持基金）
     ========================================================== */
  function startBusiness(s, isGrad) {
    if (s.biz) { if (G.toast) G.toast('你已经有一家公司了。', 'bad'); return; }
    if (s.job && s.job.special === 'civil') { if (G.toast) G.toast('公务员在职期间不能经商创业，请先辞去公职。', 'bad'); addLog(s, 'work', '公务员在职期间不能经商创业，请先辞去公职。'); return; }
    if (s.job && s.job.cat === 'military') { if (G.toast) G.toast('现役军人不能经商创业，请先转业/退伍。', 'bad'); return; }
    if (s.job) { if (G.toast) G.toast('你现在在职，请先辞职后再自主创业。', 'bad'); addLog(s, 'work', '在职期间不能同时自主创业，请先辞职。'); return; }
    if (s.flags && s.flags.retired) { if (G.toast) G.toast('你已退休，可在退休生活中安排返聘等活动。', 'bad'); return; }
    var canGrad = isGrad && !s.flags.gradBizUsed;
    var opts = G.BIZ_TYPES.map(function (t) {
      return {
        t: t.n, d: t.desc + ' · 启动资金约 ' + U.money(t.need) + ' · 毛利率约 ' + Math.round(t.margin * 100) + '%',
        note: '启动 ' + U.money(t.need), bizType: t,
        res: '你创办了一家' + t.n + '。'
      };
    });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消创业', eyebrow: '自 主 创 业', title: '选择创业方向',
      desc: canGrad ? '你申请到了 50 万元大学生创业扶持基金（政府无偿资助+贴息）。选择你要进入的赛道——不同行业启动资金、毛利与风险各不相同。'
        : '使用自有资金创业，需先准备对应启动资金。',
      options: opts,
      onPick: function (i, opt) {
        launchBusiness(s, opt.bizType, canGrad);
      }
    };
  }
  G.startBusiness = startBusiness;

  function launchBusiness(s, t, useFund) {
    var initial = 0, own = 0;
    if (useFund) {
      initial = 500000;
      s.flags.gradBizUsed = true;
      addLog(s, 'work', '你申请到 50 万元大学生创业扶持基金作为启动资金。', true);
      s.honors.push({ name: '大学生创业扶持基金（50万元）', year: s.date.y, age: s.age });
    } else {
      var needNow = s.flags.bizFailCount ? Math.round(t.need * 0.7) : t.need; /* v10 失败再创业:小额担保贷款打七折 */
      if (s.st.money < needNow) {
        if (G.toast) G.toast('自有资金不足，至少需要 ' + U.money(needNow) + ' 元启动资金。', 'bad');
        return;
      }
      own = needNow;
      s.st.money -= own;
      initial = own;
    }
    var attrFactor = 0.85 + (s.attrs[t.attr] / 100) * 0.4 + (s.attrs.eq / 200) * 0.15 + s.st.rep / 800 + Math.min(0.18, (s.flags.bizFailCount || 0) * 0.09); /* v10 失败经验加成 */
    var rev = Math.round(t.rev * attrFactor * (1 + t.need / 500000 * 0.15));
    s.biz = {
      typeKey: t.k, typeName: t.n, stage: 0, cash: initial, govFund: useFund ? 500000 : 0, ownFund: own,
      rev: rev, totalProfit: 0, equity: 100, foundedYear: s.date.y, months: 0, val: initial, bankrupt: false,
      employees: [], seq: 1, listed: false, board: '', listYear: 0, ipoRaise: 0,
      brand: 0, tech: 0, marginBonus: 0, growthBoost: Math.min(0.06, (s.flags.bizFailCount || 0) * 0.03), lastOps: {}, payrollMonth: 0, socialMonth: 0
    };
    var j = makeJob(s, 'founder', 0);
    j.company = s.name + ' · ' + t.n;
    j.salary = 0; j.salaryBase = 0;
    j.rankI = 0; j.rankName = '创业起步'; j.track = t.n;
    s.job = j;
    s.phase = 'work';
    addLog(s, 'work', '你在' + s.loc.city + '创办了' + j.company + '，' + (useFund ? '启动资金 50 万元来自大学生创业扶持基金' : '投入自有资金 ' + U.money(own) + ' 元') + '，预计月营收约 ' + U.money(rev) + ' 元。', true);
    s.jobHistory.push({ year: s.date.y, text: '创办' + t.n + '（' + (useFund ? '50万创业基金' : '自有资金') + '）' });
    legacyPrompt(s, '创办公司');
  }

  function bizFinancing(s) {
    var b = s.biz;
    if (!b) return { ok: false };
    if (b.stage < 1 && b.months < 6) { if (G.toast) G.toast('公司刚起步满半年后可尝试种子轮融资。', 'bad'); return { ok: false }; } /* v10 种子轮提前 */
    if (b.equity <= 30) { if (G.toast) G.toast('股权稀释过多，无法再进行融资。', 'bad'); return { ok: false }; }
    /* 融资冷却:两轮之间至少12个月经营验证,不能同日连点刷钱 */
    if (typeof b.lastFinanceMonth === 'number' && b.months - b.lastFinanceMonth < 12) {
      if (G.toast) G.toast('上一轮融资刚完成不久，投资人要求至少经营 12 个月再谈下一轮（还需 ' + (12 - (b.months - b.lastFinanceMonth)) + ' 个月）。', 'bad');
      return { ok: false, cooldown: 12 - (b.months - b.lastFinanceMonth) };
    }
    /* 融资额与估值/年营收挂钩并封顶,种子轮保底保留 */
    var raise = Math.max(200000, Math.min(20000000, Math.round(U.finite(b.val, 0) * 0.2), Math.max(200000, Math.round(U.finite(b.rev, 0) * 12 * 0.6))));
    b.cash = U.finite(b.cash, 0) + raise;
    b.lastFinanceMonth = b.months;
    b.equity -= 12;
    b.val = Math.round(U.finite(b.val, raise) * 1.4);
    addLog(s, 'work', '你完成新一轮融资，获得投资 ' + U.money(raise) + ' 元，出让 12% 股权，公司估值升至 ' + U.money(b.val) + ' 元（你持股 ' + b.equity + '%，今后分红按持股比例计算）。下一轮融资需经营满 12 个月。', true);
    s.jobHistory.push({ year: s.date.y, text: '融资 ' + U.money(raise) });
    return { ok: true, raise: raise, equity: b.equity };
  }
  G.bizFinancing = bizFinancing;

  function bizClose(s) {
    if (!s.biz) return null;
    var b = s.biz, name = b.typeName;
    var emps = b.employees || [], staff = emps.length;
    var bizCash = U.finite(b.cash, 0);
    var equity = U.clamp(U.finite(b.equity, 100), 0, 100) / 100;
    /* 清算遣散:每名员工按 2n+1 补偿(n按在本公司月数折算),先从公司账上支付 */
    var severance = emps.reduce(function (a, e) {
      return a + Math.round(Math.max(0, U.finite(e.salary, 0)) * (2 * G.severanceYears(e.months || 0) + 1));
    }, 0);
    var net = bizCash - severance;
    /* 剩余资金按持股分配(其他股东份额不归个人);亏空由创始人承担,不凭空消失 */
    var share = net > 0 ? Math.round(net * equity) : net;
    var tax = share > 0 ? Math.round(share * 0.20) : 0; /* 清算所得20%税费,不能无税全额提现金 */
    var toPersonal = share - tax;
    s.st.money = U.finite(s.st.money, 0) + toPersonal;
    addLog(s, 'work', '你关闭了' + name + '并完成清算：公司账面资金 ' + U.money(bizCash) + ' 元' +
      (staff ? '，遣散 ' + staff + ' 名员工按 2n+1 支付补偿共 ' + U.money(severance) + ' 元' : '') +
      (net > 0
        ? '，剩余 ' + U.money(net) + ' 元按你持股 ' + Math.round(equity * 100) + '% 分得 ' + U.money(share) + ' 元，缴纳清算税费 ' + U.money(tax) + ' 元，实际到账 ' + U.money(toPersonal) + ' 元。'
        : '，清算后亏空 ' + U.money(-net) + ' 元由你个人承担偿还，债务不因关公司消失。'), true);
    s.biz = null;
    if (s.job && s.job.special === 'biz') s.job = null;
    return { bizCash: bizCash, severance: severance, net: net, share: share, tax: tax, toPersonal: toPersonal, equity: Math.round(equity * 100) };
  }
  G.bizClose = bizClose;

  /* ---------------- 公司模块：组织架构 / 招聘 / 经营 / 上市 ---------------- */
  function bizHasHR(b) {
    return !!(b && b.employees && b.employees.some(function (e) { return e.dept === 'hr'; }));
  }
  G.bizHasHR = bizHasHR;

  function bizMaxEmp(b) {
    return G.BIZ_STAGE_MAX_EMP[Math.min(4, b.stage || 0)] || 3;
  }
  G.bizMaxEmp = bizMaxEmp;

  function genRecruitCandidates(s, n) {
    var b = s.biz;
    var list = [];
    var eduPool = ['大专', '本科', '本科', '本科', '硕士'];
    for (var i = 0; i < n; i++) {
      var dept = U.pick(G.BIZ_DEPTS);
      var maxRank = Math.min(dept.positions.length - 1, dept.bases.length - 1, b.stage >= 3 ? 3 : b.stage >= 2 ? 2 : 1); /* v13 防越界NaN */
      var rank = 0;
      var r = Math.random();
      if (maxRank >= 3 && r > 0.88) rank = 3;
      else if (maxRank >= 2 && r > 0.62) rank = 2;
      else if (maxRank >= 1 && r > 0.28) rank = 1;
      var position = dept.positions[rank];
      var skill = U.clamp(Math.round(38 + rank * 12 + U.rand(-12, 22) + (dept.k === 'tech' ? 4 : 0)), 25, 98);
      var salary = Math.round(U.finite(dept.bases[rank], 6000) * (0.72 + skill / 180) * U.finite(G.wageFactor(s.loc.tier), 1) * U.rand(0.9, 1.15) / 100) * 100;
      if (!isFinite(salary) || salary <= 0) salary = 6000;
      var gender = U.chance(0.5) ? '男' : '女';
      var age = U.clamp(23 + rank * 4 + U.int(0, 8), 21, 46);
      var edu = rank >= 3 ? U.pick(['本科', '硕士', '硕士']) : U.pick(eduPool);
      var major = U.pick(dept.majors);
      var yrs = rank === 0 ? U.int(0, 3) : rank === 1 ? U.int(3, 8) : rank === 2 ? U.int(6, 12) : U.int(10, 18);
      var prevs = ['某互联网公司', '本地知名企业', '同行业头部公司', '初创团队', '国有企业', '应届毕业生'];
      var prev = yrs <= 1 ? '应届毕业生' : U.pick(prevs.slice(0, 5));
      var strengths = {
        tech: ['代码规范，能独立负责模块', '学习能力强，愿意钻研新技术', '有从 0 到 1 的产品开发经验'],
        market: ['沟通能力强，擅长维护大客户', '抗压能力好，拿结果意识强', '熟悉线上投放与私域运营'],
        ops: ['做事细致，执行力强', '善于协调跨部门流程', '服务意识好，客户满意度高'],
        finance: ['熟悉税务与报表体系', '成本控制意识强，做事严谨', '有融资对接与审计经验'],
        hr: ['熟悉招聘全流程与劳动法', '善于团队沟通与文化建设', '有批量招聘与校招经验']
      }[dept.k] || ['踏实肯干'];
      var weaks = ['有时过于追求完美', '公开表达还需锻炼', '习惯单打独斗，协作需磨合', '对薪资有较高预期', '经验尚浅需要培养'];
      var highlights = {
        tech: '主导过 ' + (rank + 1) + ' 个上线项目，接口平均响应时间优化 ' + U.int(20, 60) + '%',
        market: '曾连续 ' + U.int(2, 4) + ' 个季度超额完成业绩，年签单额约 ' + U.rand(80, 500).toFixed(0) + ' 万元',
        ops: '负责的业务线客户留存提升 ' + U.int(5, 25) + ' 个百分点',
        finance: '处理过年营收 ' + U.rand(1, 8).toFixed(0) + ' 千万元级别的账务与税务申报',
        hr: '累计招聘 ' + U.int(20, 120) + ' 人，主导过校园招聘与绩效体系搭建'
      }[dept.k] || '项目经验丰富';
      var c = {
        name: G.randomName(gender), gender: gender, age: age, edu: edu, major: major,
        dept: dept.k, deptName: dept.n, position: position, rank: rank,
        salary: salary, skill: skill, yrs: yrs,
        open: false,
        resume: {
          intent: position + '（' + dept.n + '）',
          eduDesc: edu + ' · ' + major + '（' + (s.date.y - age + 22) + ' 年毕业）',
          expDesc: prev === '应届毕业生' ? '应届毕业生，有相关实习经历' : prev + ' · ' + position + ' · ' + yrs + ' 年经验',
          highlight: highlights,
          strength: U.pick(strengths),
          weakness: U.pick(weaks),
          expectation: '期望月薪 ¥' + U.money(salary) + '，希望有成长空间与规范的五险一金'
        }
      };
      list.push(c);
    }
    return list;
  }

  G.bizRecruitOpen = function () {
    var s = G.state;
    if (!s || !s.biz) return;
    if ((s.biz.employees || []).length >= bizMaxEmp(s.biz)) {
      s.pending = null;
      G.toast('公司当前规模最多容纳 ' + bizMaxEmp(s.biz) + ' 名员工，扩大规模或上市后可增加编制。', 'bad');
      return;
    }
    s.pending = {
      kind: 'recruit', eyebrow: '公 司 招 聘', title: '招聘员工',
      desc: '公司现有 ' + (s.biz.employees || []).length + ' / ' + bizMaxEmp(s.biz) + ' 名员工。可查看候选人简历后决定是否录用；录用后按月发工资，公司还需为其缴纳五险一金（单位部分约工资的 33.7%）。' +
        (bizHasHR(s.biz) ? '公司已设人力资源部，可使用「HR 自动招聘」由 HR 筛选最优人选。' : '公司尚无 HR：招聘一名人力资源部员工后可使用「HR 自动招聘」。'),
      round: 1, cands: genRecruitCandidates(s, 4)
    };
  };

  G.bizRecruitRefresh = function () {
    var s = G.state, p = s.pending;
    if (!p || p.kind !== 'recruit' || !s.biz) return;
    if (s.biz.cash < 300) { G.toast('公司账面资金不足 300 元，无法更换招聘渠道。', 'bad'); return; }
    s.biz.cash -= 300;
    p.round = (p.round || 1) + 1;
    p.cands = genRecruitCandidates(s, 4);
  };

  G.bizRecruitView = function (i) {
    var s = G.state, p = s.pending;
    if (!p || p.kind !== 'recruit') return;
    var c = p.cands[i];
    if (c) c.open = !c.open;
  };

  G.bizRecruitHire = function (i) {
    var s = G.state, p = s.pending, b = s.biz;
    if (!p || p.kind !== 'recruit' || !b) return;
    var c = p.cands[i];
    if (!c) return;
    if (b.employees.length >= bizMaxEmp(b)) { G.toast('编制已满，最多 ' + bizMaxEmp(b) + ' 人。', 'bad'); return; }
    c.salary = Math.max(0, Math.round(U.finite(c.salary, 6000))); c.skill = U.clamp(U.finite(c.skill, 60), 1, 100);
    var e = {
      id: 'E' + (b.seq++), name: c.name, gender: c.gender, age: c.age, edu: c.edu, major: c.major,
      dept: c.dept, deptName: c.deptName, position: c.position, rank: c.rank,
      salary: c.salary, skill: c.skill, yrs: c.yrs, hiredYear: s.date.y, months: 0
    };
    b.employees.push(e);
    p.cands.splice(i, 1);
    addLog(s, 'work', '公司录用了' + e.name + '，任' + e.deptName + e.position + '，月薪 ' + U.money(e.salary) + ' 元（公司另缴五险一金约 ' + U.money(Math.round(e.salary * G.SOCIAL_EMPLOYER_RATE)) + ' 元/月）。', true);
    G.toast('已录用 ' + e.name + '（' + e.deptName + ' · ' + e.position + '）', 'good');
    if (!p.cands.length) s.pending = null;
  };

  /* HR 自动招聘：需公司设有人力资源部员工，自动挑选性价比最高/能力最强的候选人 */
  G.bizAutoRecruit = function () {
    var s = G.state, p = s.pending, b = s.biz;
    if (!b) return;
    if (!bizHasHR(b)) { G.toast('公司还没有 HR，请先在人力资源部招聘一名员工（如 HR 专员/招聘主管）。', 'bad'); return; }
    if (!p || p.kind !== 'recruit') { G.bizRecruitOpen(); p = s.pending; if (!p) return; }
    if (b.employees.length >= bizMaxEmp(b)) { G.toast('编制已满。', 'bad'); return; }
    var bestI = -1, bestScore = -1e9;
    p.cands.forEach(function (c, i) {
      var sc = c.skill * 1.6 + c.rank * 8 - c.salary / 600 + (c.dept === 'market' ? 4 : 0) + (c.dept === 'tech' ? 3 : 0) + U.rand(-4, 4);
      if (sc > bestScore) { bestScore = sc; bestI = i; }
    });
    if (bestI < 0) { G.toast('没有合适的候选人。', 'bad'); return; }
    var c = p.cands[bestI];
    var hr = b.employees.filter(function (e) { return e.dept === 'hr'; })[0];
    addLog(s, 'work', 'HR ' + (hr ? hr.name : '') + ' 筛选简历并完成初试，为公司推荐并录用了' + c.name + '。');
    G.bizRecruitHire(bestI);
  };

  G.bizFire = function (eid) {
    var s = G.state, b = s.biz;
    if (!b) return;
    for (var i = 0; i < b.employees.length; i++) {
      if (b.employees[i].id === eid) {
        var e = b.employees.splice(i, 1)[0];
        var nY = G.severanceYears(e.months || 0);
        var comp = Math.round(Math.max(0, U.finite(e.salary, 0)) * (2 * nY + 1)); /* 辞退补偿 2n+1,与玩家被辞退同口径 */
        b.cash = U.finite(b.cash, 0) - comp;
        addLog(s, 'work', '公司辞退了' + e.name + '（' + e.deptName + e.position + '，在本公司工作 ' + (e.months || 0) + ' 个月，n=' + nY + '），按 2n+1 支付补偿金 ' + U.money(comp) + ' 元。');
        G.toast('已辞退 ' + e.name);
        return;
      }
    }
  };

  G.bizOpsOpen = function () {
    var s = G.state, b = s.biz;
    if (!b) return;
    var opts = G.BIZ_OPS.map(function (op) {
      var cool = b.lastOps[op.k] != null ? (op.cd - (b.months - b.lastOps[op.k])) : 0;
      var cost = op.cost;
      if (op.k === 'sales') cost = Math.max(op.cost, Math.round(b.rev * 0.06));
      if (op.k === 'rd') cost = Math.max(op.cost, Math.round(b.rev * 0.35));
      if (op.k === 'marketing') cost = Math.max(op.cost, Math.round(b.rev * 0.12));
      return {
        t: op.n + (cool > 0 ? '（冷却中 ' + cool + ' 个月）' : ''),
        d: op.d + ' · 费用约 ' + U.money(cost) + (op.cd > 1 ? ' · 每 ' + op.cd + ' 个月可执行一次' : ''),
        bizOp: op.k, res: ''
      };
    });
    if (!b.partner) opts.push({ t: '招募合伙人', d: '让出15%分红权，换合伙人能力加成（增长/毛利/渠道）', bizOp: 'partner_recruit', res: '' });
    else {
      opts.push({ t: '合伙人分工：' + b.partner.name + '（' + b.partner.role + '·关系' + Math.round(b.partner.rel) + '）', d: '合伙人占分红' + b.partner.share + '%，能力' + b.partner.skill + '，分工磨合提升关系与效率', bizOp: 'partner_work', res: '' });
      opts.push({ t: '回购合伙人份额', d: '按估值回购15%分红权，恢复独资分红', bizOp: 'partner_buyout', res: '' });
    }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '公 司 经 营', title: '今天如何经营公司',
      desc: '公司当前月营收 ¥' + U.money(b.rev) + '，账上现金 ¥' + U.money(b.cash) + '，品牌值 ' + Math.round(b.brand) + '，技术值 ' + Math.round(b.tech) + '。',
      options: opts,
      onPick: function (i, opt) { bizOpEffect(s, opt.bizOp); }
    };
  };

  function bizPartnerAct(s, k) {
    var b = s.biz;
    if (k === 'partner_recruit') {
      if (b.partner) { G.toast('已经有合伙人了'); return; }
      var roles = ['渠道合伙人', '技术合伙人', '运营合伙人', '财务合伙人'];
      b.partner = { name: G.randomName(U.chance(0.5) ? '男' : '女'), role: U.pick(roles), share: 15, skill: U.int(55, 92), rel: U.int(55, 75), sinceYear: s.date.y };
      b.brand = Math.min(100, (b.brand || 0) + 4);
      addLog(s, 'work', b.partner.name + '以' + b.partner.role + '身份加入公司（能力' + b.partner.skill + '），占分红权15%。合伙人带来渠道与能力，增长与毛利获得加成，分红相应让出。', true);
      G.toast('合伙人' + b.partner.name + '加入', 'good');
      return;
    }
    if (!b.partner) return;
    if (k === 'partner_work') {
      b.partner.rel = U.clamp(b.partner.rel + U.int(4, 9), 0, 100);
      b.growthBoost = Math.min(0.15, (b.growthBoost || 0) + 0.004);
      s.st.stress = U.clamp(s.st.stress - 3, 0, 100);
      addLog(s, 'work', '你和合伙人' + b.partner.name + '重新分工磨合（关系' + Math.round(b.partner.rel) + '/100），公司运转更顺了。');
      return;
    }
    if (k === 'partner_buyout') {
      var price = Math.round(Math.max(50000, U.finite(b.val, 0) * 0.15));
      if (b.cash < price) { G.toast('公司现金不足以回购（需 ' + U.money(price) + ' 元）', 'bad'); return; }
      b.cash -= price;
      addLog(s, 'work', '你以 ' + U.money(price) + ' 元回购合伙人' + b.partner.name + '的15%分红权，好聚好散，恢复独资分红。', true);
      b.partner = null;
    }
  }
  G.bizPartnerAct = bizPartnerAct;
  function bizOpEffect(s, k) {
    var b = s.biz;
    if (!b) return;
    if (k === 'partner_recruit' || k === 'partner_work' || k === 'partner_buyout') { bizPartnerAct(s, k); return; }
    var op = G.bizOp(k);
    if (!op) return;
    if (b.lastOps[k] != null && b.months - b.lastOps[k] < op.cd) {
      G.toast(op.n + '还在冷却中，' + (op.cd - (b.months - b.lastOps[k])) + ' 个月后才能再做。', 'bad');
      return;
    }
    var cost = op.cost;
    if (k === 'sales') cost = Math.max(op.cost, Math.round(b.rev * 0.06));
    if (k === 'rd') cost = Math.max(op.cost, Math.round(b.rev * 0.35));
    if (k === 'marketing') cost = Math.max(op.cost, Math.round(b.rev * 0.12));
    if (b.cash < cost) { G.toast('公司账上现金不足（需 ' + U.money(cost) + ' 元）。', 'bad'); return; }
    b.cash -= cost;
    b.lastOps[k] = b.months;
    if (k === 'sales') {
      var boost = (U.rand(0.06, 0.14) + s.attrs.eq / 1200 + Math.min(0.05, (b.brand || 0) / 2000)) * (0.22 + 0.78 * bizSaturation(b));
      b.rev = Math.min(Math.round(bizRevCap(b) * 1.05), Math.round(b.rev * (1 + boost)));
      b.brand = Math.min(100, (b.brand || 0) + 2);
      s.st.stress = U.clamp(s.st.stress + 4, 0, 100);
      addLog(s, 'work', '你亲自带队跑业务，签下几笔新订单，公司月营收提升约 ' + Math.round(boost * 100) + '%，达到 ' + U.money(b.rev) + ' 元。', true);
      G.toast('营收提升 ' + Math.round(boost * 100) + '%', 'good');
    } else if (k === 'rd') {
      var bonus = U.rand(0.006, 0.016); b.marginBonus = Math.min(0.25, (b.marginBonus || 0) + bonus);
      b.tech = Math.min(100, (b.tech || 0) + U.int(6, 14));
      b.growthBoost = Math.min(0.15, (b.growthBoost || 0) + U.rand(0.01, 0.025));
      addLog(s, 'work', '公司加大研发投入 ' + U.money(cost) + ' 元，产品竞争力提升：毛利率上限 +' + (bonus * 100).toFixed(1) + '%，技术值升至 ' + Math.round(b.tech) + '。', true);
      G.toast('产品升级完成', 'good');
    } else if (k === 'marketing') {
      b.mktFatigue = U.finite(b.mktFatigue, 0);
      var mboost = U.rand(0.04, 0.10) * (0.22 + 0.78 * bizSaturation(b)) / (1 + b.mktFatigue * 0.55); /* 营销边际递减 */
      b.mktFatigue += 1;
      b.rev = Math.min(Math.round(bizRevCap(b) * 1.05), Math.round(b.rev * (1 + mboost)));
      b.brand = Math.min(100, (b.brand || 0) + U.int(4, 10));
      addLog(s, 'work', '公司投入 ' + U.money(cost) + ' 元做市场投放，品牌值升至 ' + Math.round(b.brand) + '，月营收增长 ' + Math.round(mboost * 100) + '%（投放疲劳' + b.mktFatigue.toFixed(1) + '，连投递减，停投逐月恢复）。', true);
      G.toast('市场投放带来营收增长', 'good');
    } else if (k === 'subsidy') {
      var succ = U.chance(U.clamp(0.52 + s.st.rep / 200 + s.attrs.eq / 350 + b.stage * 0.06, 0.25, 0.93) /* v9 补贴成功率上调 */);
      if (succ) {
        var gain = Math.round(U.rand(20000, 80000) * (1 + b.stage * 0.8));
        b.cash += gain;
        addLog(s, 'work', '公司成功申请到创业扶持补贴 ' + U.money(gain) + ' 元，已打入公司账户。', true);
        G.toast('获得补贴 ' + U.money(gain) + ' 元', 'good');
      } else {
        addLog(s, 'work', '公司申报了政策补贴，但材料未通过审核，今年只能作罢。');
        G.toast('补贴申请未通过', 'bad');
      }
    }
  }
  G.bizOpEffect = bizOpEffect;

  G.bizIPO = function (s) {
    s = s || G.state;
    var b = s && s.biz;
    if (!b) return { ok: false, msg: '没有公司' };
    if (b.listed) return { ok: false, msg: '公司已经上市' };
    var ar = Math.round(b.rev * 12);
    var emp = (b.employees || []).length;
    if (b.months < G.BIZ_IPO.minMonths) return { ok: false, msg: '公司需成立满 ' + G.BIZ_IPO.minMonths + ' 个月（已成立 ' + b.months + ' 个月）' };
    if (ar < G.BIZ_IPO.minArr) return { ok: false, msg: '年营收需达到 ' + U.money(G.BIZ_IPO.minArr) + ' 元（当前 ' + U.money(ar) + ' 元）' };
    if (emp < G.BIZ_IPO.minEmp) return { ok: false, msg: '公司团队至少需要 ' + G.BIZ_IPO.minEmp + ' 名员工（当前 ' + emp + ' 人）' };
    if (b.totalProfit <= 0) return { ok: false, msg: '公司需实现累计盈利，才满足上市条件' };
    var board = ar >= 80000000 ? '主板' : ar >= 40000000 ? '科创板' : ar >= 20000000 ? '创业板' : '北交所';
    var raise = Math.max(0, Math.round(U.finite(b.val, 0) * G.BIZ_IPO.dilute));
    b.cash = U.finite(b.cash, 0) + raise;
    b.equity = Math.round(U.finite(b.equity, 100) * (1 - G.BIZ_IPO.dilute));
    b.val = Math.round(U.finite(b.val, raise) * 1.6);
    b.listed = true; b.board = board; b.listYear = s.date.y; b.ipoRaise = raise; b.stage = 4;
    if (s.honors) s.honors.push({ name: '公司' + board + '上市', year: s.date.y, age: s.age });
    addLog(s, 'work', '你的公司成功在' + board + '上市！IPO 募集资金 ' + U.money(raise) + ' 元，你的持股稀释至 ' + b.equity + '%，公司市值约 ' + U.money(b.val) + ' 元。', true);
    if (s.jobHistory) s.jobHistory.push({ year: s.date.y, text: '公司' + board + '上市' });
    trackPeak(s);
    G.checkAchievements(s);
    return { ok: true, board: board, raise: raise };
  };

  /* ---------------- 婚恋：相亲市场与彩礼 ---------------- */
  G.marryAge = function (s) { return s.gender === '女' ? 20 : 22; };

  var CAND_JOBS = [
    { n: '小学教师', inc: 6000 }, { n: '中学教师', inc: 7800 }, { n: '高校教师', inc: 12000 }, { n: '护士', inc: 6800 },
    { n: '医生', inc: 13000 }, { n: '公务员', inc: 7200 }, { n: '程序员', inc: 17000 }, { n: '银行职员', inc: 9500 },
    { n: '会计', inc: 7500 }, { n: '个体经营者', inc: 9000 }, { n: '国企职员', inc: 8200 }, { n: '设计师', inc: 10000 },
    { n: '销售经理', inc: 11000 }, { n: '空乘', inc: 10000 }, { n: '律师', inc: 15000 }, { n: '警察', inc: 8000 },
    { n: '军官', inc: 11000 }, { n: '自媒体博主', inc: 8000 }, { n: '厨师', inc: 7500 }, { n: '自由职业者', inc: 7000 }
  ];
  var CAND_FAMS = ['普通家庭', '干部家庭', '经商家庭', '教师家庭', '工人家庭', '农村家庭'];

  function genCandidates(s, n) {
    var list = [], g = s.gender === '男' ? '女' : '男';
    for (var i = 0; i < n; i++) list.push(genOneCandidate(s, g));
    return list;
  }

  function genOneCandidate(s, gender) {
    var prov = U.chance(0.65) ? G.getProvince(s.loc.prov) : U.pick(G.REGIONS);
    if (!prov) prov = U.pick(G.REGIONS);
    var cityObj = U.pick(prov.cities);
    var tier = G.cityTier(prov.name, cityObj.name);
    var age = U.clamp(s.age + U.int(-5, 5), 20, 86);
    var edu = U.pick(['大专', '本科', '本科', '本科', '硕士', '硕士', '高中', '博士']);
    var job = U.pick(CAND_JOBS);
    var income = Math.round(job.inc * G.wageFactor(tier) * U.rand(0.8, 1.35) / 100) * 100;
    var cha = U.int(32, 92), eq = U.int(32, 92), mor = U.int(35, 95);
    var fam = U.pick(CAND_FAMS);
    var bpDef = G.bridePriceOf(prov.name);
    var bp = Math.round(U.rand(bpDef.min, bpDef.max) * 10 * (fam === '经商家庭' || fam === '干部家庭' ? 1.15 : 1)) / 10;
    var name = G.randomName(gender);
    /* 车房与家庭情况 */
    var richFam = fam === '经商家庭' || fam === '干部家庭';
    var hasHouse = U.chance(richFam ? 0.82 : fam === '农村家庭' ? 0.4 : 0.6);
    var houseDesc = hasHouse
      ? (U.chance(0.45) ? '有房（全款 · ' + cityObj.name + '）' : '有房（按揭 · ' + cityObj.name + '）')
      : (fam === '农村家庭' && U.chance(0.5) ? '有房（老家自建房）' : '暂无房');
    var hasCar = U.chance(richFam ? 0.75 : 0.48);
    var carDesc = hasCar ? '有车（' + U.pick(['五菱宏光MINI EV', '比亚迪秦PLUS', '大众朗逸', '丰田凯美瑞', '本田CR-V', '特斯拉Model 3', '宝马3系', '奔驰E级']) + '）' : '暂无车';
    var famDetail = fam + ' · 父母' + U.pick(['体制内工作', '经商', '务工', '务农', '是教师', '是医生', '已退休']) + ' · ' + (U.chance(0.55) ? '独生子女' : '有兄弟姐妹');
    var c = {
      name: name, gender: gender, age: age, edu: edu, job: job.n, income: income,
      cha: cha, eq: eq, mor: mor, family: fam, famDetail: famDetail,
      hasHouse: hasHouse || /有房/.test(houseDesc), houseDesc: houseDesc, hasCar: hasCar, carDesc: carDesc,
      province: prov.name, city: cityObj.name, tier: tier,
      bridePrice: bp, brideNote: bpDef.note, looked: false, quality: 0
    };
    c.quality = (cha + eq + mor) / 3 + (edu === '博士' ? 18 : edu === '硕士' ? 12 : edu === '本科' ? 6 : 0) + income / 1500 - Math.max(0, age - 30) * 0.8;
    c.chance = proposeChance(s, c);
    return c;
  }

  function proposeChance(s, c) {
    var myIncome = s.job ? Math.max(s.job.salary || 0, (s.biz ? Math.round(s.biz.rev * 0.2) : 0)) : 0;
    var p = 0.38; /* v9 提亲成功率上调 */
    p += (s.attrs.cha - 40) / 300;
    p += (s.attrs.eq - 40) / 320;
    p += U.clamp(myIncome / Math.max(1, c.income) / 3, -0.12, 0.22);
    p += s.st.rep / 900;
    p += (c.quality - 60) * -0.004;
    var bpMoney = c.bridePrice * 10000;
    if (s.gender === '男' && s.st.money >= bpMoney) p += 0.12;
    if (s.gender === '男' && s.st.money < bpMoney) p -= 0.06;
    if (s.finance.houses.length) p += 0.08;
    if (s.finance.cars.length) p += 0.04;
    if (s.edu.degree === '博士') p += 0.06; else if (s.edu.degree === '硕士') p += 0.04;
    if (s.job && (s.job.cat === 'gov' || s.job.cat === 'public')) p += 0.05;
    if (s.biz) p += 0.05;
    /* 高龄再婚：意愿与匹配度明显下降 */
    if (s.age > 80) p *= 0.20; else if (s.age > 70) p *= 0.36; else if (s.age > 60) p *= 0.58; else if (s.age > 50) p *= 0.82;
    if (ensureV4(s).widowed > 0 && s.age > 65) p *= 0.8;
    return U.clamp(Math.round(p * 100) / 100, 0.02, 0.95);
  }

  G.openMarket = function () {
    var s = G.state;
    if (!s || s.dead) return;
    if (s.marriage) { G.toast('你已婚，不能再进相亲市场。'); return; }
    if (ensureLife(s).romance.cand) { G.toast('你正在和' + ensureLife(s).romance.cand.name + '交往，先处理好这段感情。'); return; }
    if (s.age < G.marryAge(s)) {
      G.toast('未到法定婚龄（' + (s.gender === '女' ? '女20' : '男22') + '周岁）。', 'bad');
      return;
    }
    var vEnd = ensureV4(s);
    var gapNeed = vEnd.lastMarriageEndType === 'widowed' ? 6 : 12;
    if (vEnd.lastMarriageEndMonth && monthKeyOf(s) - vEnd.lastMarriageEndMonth < gapNeed) {
      G.toast('上一段婚姻刚结束不久，先调整一段时间再相亲吧（还需 ' + (gapNeed - (monthKeyOf(s) - vEnd.lastMarriageEndMonth)) + ' 个月）。', 'bad');
      return;
    }
    s.pending = {
      kind: 'market', eyebrow: '相 亲 市 场', title: '相亲市场',
      desc: '根据你的条件（年龄、所在地、学历、收入、资产、魅力、情商）为你推荐了 4 位对象。可先「约见」加深了解，再「表白交往」进入恋爱期（约会→确定关系→见家长→订婚→结婚，不再相亲当天领证）；也可以花费 200 元「换一批」。注意：' +
        (s.gender === '男' ? '你作为男方，结婚需向女方支付彩礼（按女方所在省份习俗）。' : '你作为女方，相亲对象均为男性；结婚时男方需按习俗向你给付彩礼。'),
      round: 1, source: s.loc.prov, cands: genCandidates(s, 4)
    };
  };
  G.startDating = G.openMarket; /* 兼容旧调用 */

  G.marketRefresh = function () {
    var s = G.state, p = s.pending;
    if (!p || p.kind !== 'market') return;
    if (s.st.money < 200) { G.toast('余额不足 200 元，无法换一批。', 'bad'); return; }
    s.st.money -= 200;
    p.round = (p.round || 1) + 1;
    p.cands = genCandidates(s, 4);
    G.toast('已换一批对象（花费 200 元）');
  };

  G.marketMeet = function (i) {
    var s = G.state, p = s.pending;
    if (!p || p.kind !== 'market') return;
    var c = p.cands[i];
    if (!c) return;
    if (s.st.money < 200) { G.toast('余额不足 200 元，约见需要 200 元。', 'bad'); return; }
    s.st.money -= 200;
    c.looked = true;
    c.meetBoost = Math.min(0.19, (c.meetBoost || 0) + 0.14 + (s.attrs.eq > 60 ? 0.05 : 0)); /* 约见加成封顶，提亲时叠加不被重算清零 */
    c.chance = U.clamp(proposeChance(s, c) + c.meetBoost, 0.08, 0.96);
    addLog(s, 'family', '你与' + c.name + '约见了一次，聊得' + (c.chance >= 0.5 ? '还算投缘' : '有些拘谨') + '，提亲成功率提升至 ' + Math.round(c.chance * 100) + '%。');
    G.toast('约见了' + c.name + '，了解加深');
  };

  G.marketClose = function () {
    var s = G.state;
    if (s.pending && s.pending.kind === 'market') s.pending = null;
  };

  G.marketPropose = function (i) {
    var s = G.state, p = s.pending;
    if (!p || p.kind !== 'market') return { ok: false };
    var c = p.cands[i];
    if (!c) return { ok: false };
    var vHist = ensureV4(s);
    var sameRecent = vHist.spouseHistory.some(function (h) { return h.name === c.name && monthKeyOf(s) - h.endMonth < 60; });
    if (sameRecent) {
      G.toast('你与' + c.name + '此前有过婚姻，短期内不能与同一人重复结婚套取彩礼。', 'bad');
      p.cands.splice(i, 1);
      if (!p.cands.length) s.pending = null;
      return { ok: false, samePerson: true };
    }
    c.chance = U.clamp(proposeChance(s, c) + (c.meetBoost || 0), 0.02, 0.96); /* 基础成功率重算 + 约见加成保留 */
    if (Math.random() > c.chance) {
      addLog(s, 'family', '你向' + c.name + '表白交往，被对方婉拒了。');
      G.toast(c.name + '婉拒了你的表白', 'bad');
      p.cands.splice(i, 1);
      if (!p.cands.length) s.pending = null;
      return { ok: false };
    }
    /* 表白成功 → 进入恋爱期，不再相亲当天结婚；彩礼婚礼在订婚后结算。
       成功率口径不变：基础重算 + 约见加成保留。 */
    s.pending = null;
    return startRomance(s, c, '相亲市场');
  };

  G.haveChild = function () {
    var s = G.state;
    if (!s.marriage) { G.toast('还没有结婚。'); return; }
    if (s.children.length >= 3) { G.toast('孩子够多了。'); return; }
    if ((s.gender === '女' && s.age > 46) || (s.marriage.age && s.marriage.age > 52) || s.age > 58) {
      G.toast('年纪大了，生育风险太高，医生不建议再要孩子。', 'bad'); return;
    }
    var g = U.chance(0.5) ? '男' : '女';
    var tl = U.pick(G.CHILD_TALENTS);
    var ts = U.int(35, 88);
    /* 子女不与父母/兄妹/已有子女重名 */
    var used = [s.name, s.marriage.name];
    if (s.fam.father) used.push(s.fam.father.name);
    if (s.fam.mother) used.push(s.fam.mother.name);
    (s.fam.siblings || []).forEach(function (x) { used.push(x.name); });
    s.children.forEach(function (c) { used.push(c.name); });
    var childName = G.randomName(g, s.surname), nameTry = 0;
    while (used.indexOf(childName) >= 0 && nameTry++ < 80) childName = G.randomName(g, s.surname);
    if (used.indexOf(childName) >= 0) {
      var pool = g === '女' ? G.GIVEN_F : G.GIVEN_M;
      for (var ni = 0; ni < pool.length; ni++) {
        if (used.indexOf(s.surname + pool[ni]) < 0) { childName = s.surname + pool[ni]; break; }
      }
    }
    s.children.push({
      name: childName, gender: g, birthYear: s.date.y, age: 0,
      talent: ts, talentScore: ts, talentKey: tl.k, talentLv: 0, bond: 70,
      trainCount: 0, lastTrainYear: 0, milestones: {}, lifeLog: []
    });
    s.st.money -= 30000;
    s.st.stress += 8;
    legacyPrompt(s, '孩子出生');
    addLog(s, 'family', '你们的孩子出生了，取名' + s.children[s.children.length - 1].name + '，天生' + tl.n + '天赋。', true);
  };

  /* ---------------- 子女培养系统 ---------------- */
  G.openChildTrain = function () {
    var s = G.state;
    if (!s || !s.children.length) { if (G.toast) G.toast('还没有子女。'); return; }
    if (s.children.length === 1) { openChildTrainMenu(s, 0); return; }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消培养', eyebrow: '子 女 培 养', title: '选择要培养的孩子',
      desc: '每个孩子每年可以重点培养一次。天赋方向与培养方向一致时收益更高。',
      options: s.children.map(function (c) {
        var t = G.childTalent(c.talentKey);
        return { t: c.name + '（' + c.age + '岁）', d: t.n + '天赋 · 天赋值 ' + c.talentScore + ' · 培养等级 ' + c.talentLv + ' · 亲子关系 ' + Math.round(c.bond) + '/100', childIdx: s.children.indexOf(c) };
      }),
      onPick: function (i, opt) { openChildTrainMenu(s, opt.childIdx); }
    };
  };

  function openChildTrainMenu(s, idx) {
    var c = s.children[idx];
    if (!c) return;
    var t = G.childTalent(c.talentKey);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消培养', eyebrow: '子 女 培 养', title: '如何培养 ' + c.name,
      desc: c.name + '今年 ' + c.age + ' 岁，' + t.n + '天赋（天赋值 ' + c.talentScore + '），培养等级 ' + c.talentLv + '，亲子关系 ' + Math.round(c.bond) + '/100。' + (c.lastTrainYear === s.date.y ? '今年已经重点培养过了。' : ''),
      options: G.CHILD_TRAIN.map(function (tr) {
        var same = tr.talent && tr.talent === c.talentKey;
        return {
          t: tr.n + (tr.cost ? '（¥' + U.money(tr.cost) + '）' : '（免费）'),
          d: tr.d + (same ? ' · 契合当前天赋，效果+50%' : ''),
          childIdx: idx, trainKey: tr.k
        };
      }),
      onPick: function (i, opt) { applyChildTrain(s, opt.childIdx, opt.trainKey); }
    };
  }

  function applyChildTrain(s, idx, key) {
    var c = s.children && s.children[idx];
    var tr = G.CHILD_TRAIN.filter(function (x) { return x.k === key; })[0];
    if (!c || !tr) return;
    if (c.lastTrainYear === s.date.y) { if (G.toast) G.toast(c.name + '今年已经培养过了，明年再继续。', 'bad'); return; }
    if (tr.cost && s.st.money < tr.cost) { if (G.toast) G.toast('现金不足，无法支付培养费用。', 'bad'); return; }
    if (tr.cost) s.st.money -= tr.cost;
    var same = tr.talent && tr.talent === c.talentKey;
    var mult = same ? 1.5 : 1;
    c.lastTrainYear = s.date.y;
    c.trainCount = (c.trainCount || 0) + 1;
    c.talentLv = (c.talentLv || 0) + 1;
    if (tr.talent) {
      if (!same && (c.talentLv === 1 || U.chance(0.25))) c.talentKey = tr.talent; /* 早期可发掘新方向 */
      c.talentScore = U.clamp((c.talentScore || 50) + Math.round(tr.score * mult), 0, 100);
    } else {
      c.talentScore = U.clamp((c.talentScore || 50) + tr.score, 0, 100);
    }
    c.bond = U.clamp((c.bond || 60) + tr.rel + (same ? 1 : 0), 0, 100);
    var line = '你为' + c.name + '安排了「' + tr.n + '」，' + (same ? '天赋方向契合，进步明显' : '孩子开阔了眼界') + '（天赋 ' + G.childTalent(c.talentKey).n + ' ' + c.talentScore + '，亲子关系 ' + Math.round(c.bond) + '）。';
    addLog(s, 'family', line, !tr.cost);
    if (c.lifeLog) c.lifeLog.push(s.date.y + '年：' + tr.n);
  }
  G.openChildTrainMenu = openChildTrainMenu;
  G.applyChildTrain = applyChildTrain;

  /* 子女成长大事：征求父母意见 */
  function checkChildMilestones(s) {
    if (s.pending || !s.children || !s.children.length) return;
    var MS = {
      6: {
        key: '兴趣', title: '兴趣启蒙', text: '到了培养兴趣的年纪，老师建议选一个方向重点发展。',
        opts: [
          { t: '报艺术兴趣班', d: '尊重孩子的艺术感受力', talent: 'art', score: 4, bond: 3, cost: 6000 },
          { t: '学编程与科学', d: '为未来打技术基础', talent: 'tech', score: 4, bond: 2, cost: 8000 },
          { t: '参加体育运动', d: '强健体魄、磨炼意志', talent: 'sport', score: 4, bond: 2, cost: 4000 },
          { t: '让孩子自由玩耍', d: '快乐童年也很重要', talent: '', score: 2, bond: 6, cost: 0 }
        ]
      },
      12: {
        key: '叛逆', title: '青春期的冲突', text: '孩子最近变得沉默，成绩波动，老师说在学校和同学发生了争执。',
        opts: [
          { t: '耐心沟通，倾听想法', d: '关系比道理更重要', bond: 10, score: 3, attr: 'eq', fx: { eq: 1 } },
          { t: '严格管教，立下规矩', d: '成绩可能提升，但亲子关系会紧张', bond: -8, score: 5 },
          { t: '请老师多费心', d: '把问题交给学校', bond: -2, score: 2, cost: 3000 }
        ]
      },
      15: {
        key: '中考志愿', title: '中考志愿填报', text: '孩子的中考成绩出来了，全家人坐在一起商量怎么填志愿。',
        opts: [
          { t: '冲刺重点高中', d: '压力大，但学术潜力更高', talent: 'academic', score: 6, bond: -2, cost: 10000 },
          { t: '选择普通高中', d: '稳妥升学，保留兴趣发展', score: 3, bond: 3 },
          { t: '读职业技术学校', d: '学一门实打实的技术', talent: 'tech', score: 5, bond: 1 }
        ]
      },
      18: {
        key: '高考志愿', title: '高考志愿与人生方向', text: '孩子拿着高考成绩单来问你的意见：大学和专业该怎么选？',
        opts: [
          { t: '冲名校热门专业', d: '平台高但竞争激烈', talent: 'academic', score: 6, bond: 0, cost: 20000 },
          { t: '选稳妥的实用专业', d: '就业面广、风险小', talent: 'tech', score: 4, bond: 3 },
          { t: '支持出国留学', d: '开阔视野，费用较高', talent: 'business', score: 6, bond: 2, cost: 300000 },
          { t: '尊重孩子的兴趣', d: '让孩子自己决定', talent: '', score: 3, bond: 12 }
        ]
      },
      22: {
        key: '择业', title: '就业还是深造', text: '孩子即将毕业，正在纠结考研、考公、进企业还是自己创业。',
        opts: [
          { t: '建议考研深造', d: '学历更高，起步稍晚', path: '考研深造', score: 4, bond: 2 },
          { t: '建议考公务员', d: '稳定体面', path: '公务员', score: 3, bond: 4 },
          { t: '建议进企业发展', d: '收入成长快', path: '企业白领', score: 3, bond: 1 },
          { t: '支持孩子创业', d: '风险大，但可能闯出一片天', path: '自主创业', score: 5, bond: 5, cost: 100000 }
        ]
      }
    };
    for (var i = 0; i < s.children.length; i++) {
      var c = s.children[i];
      var age = c.age;
      /* 22岁择业允许22-24岁补触发：当年有其他弹窗占位时不被时序吞掉 */
      var msAge = MS[age] ? age : (age > 22 && age <= 24 && !c.milestones['择业'] ? 22 : null);
      if (!msAge || c.milestones[MS[msAge].key]) continue;
      var def = MS[msAge];
      c.milestones[def.key] = true;
      s.pending = {
        kind: 'choice', eyebrow: '子 女 大 事', title: c.name + ' · ' + def.title,
        desc: def.text + '（' + c.name + ' ' + age + '岁，' + G.childTalent(c.talentKey).n + '天赋）',
        options: def.opts,
        onPick: function (jj, opt) {
          var ch = c;
          if (opt.cost) {
            if (s.st.money < opt.cost) { if (G.toast) G.toast('现金不足，只能选择花费更低的方案。', 'bad'); }
            else s.st.money -= opt.cost;
          }
          if (opt.talent) {
            if (ch.talentKey !== opt.talent) ch.talentKey = opt.talent;
            ch.talentScore = U.clamp(ch.talentScore + opt.score, 0, 100);
          } else if (opt.score) ch.talentScore = U.clamp(ch.talentScore + opt.score, 0, 100);
          ch.bond = U.clamp(ch.bond + (opt.bond || 0), 0, 100);
          if (opt.path) {
            ch.futurePath = opt.path;
            /* 选择立即生效：成年人生线按所选方向落职业，不再被年度自动择业抢先随机分配 */
            if (!ch.adult) ch.adult = { career: '', income: 0, married: false, spouse: '', kids: 0, city: s.loc.city, score: 60, stage: '求学' };
            if (!ch.adult.career && opt.path !== '考研深造') {
              ch.adult.career = opt.path === '公务员' ? '公务员' : opt.path === '自主创业' ? '创业者' : '企业白领';
              ch.adult.income = ch.adult.income || Math.round(U.rand(4500, 9000) * (0.7 + (ch.talentScore || 50) / 100));
              ch.adult.stage = '就业';
            } else if (opt.path === '考研深造') ch.adult.stage = '考研深造';
          }
          if (opt.fx) G.applyFx(s, opt.fx);
          ch.lifeLog = ch.lifeLog || [];
          ch.lifeLog.push(s.date.y + '年：' + def.title + ' → ' + opt.t);
          addLog(s, 'family', c.name + '的' + def.title + '，你选择了「' + opt.t + '」：' + (opt.d || '') + ' 孩子现在的天赋值是 ' + ch.talentScore + '，亲子关系 ' + Math.round(ch.bond) + '。', true);
        }
      };
      return;
    }
  }
  G.checkChildMilestones = checkChildMilestones;

  /* 婚姻结束记录:再婚间隔/同人重复/彩礼循环限制的依据 */
  function recordMarriageEnd(s, name, type) {
    var v = ensureV4(s);
    v.lastMarriageEndMonth = monthKeyOf(s);
    v.lastMarriageEndType = type || 'divorce';
    v.spouseHistory.push({ name: name || '', endMonth: monthKeyOf(s), type: type || 'divorce' });
    if (v.spouseHistory.length > 20) v.spouseHistory.shift();
  }
  G.recordMarriageEnd = recordMarriageEnd;

  /* 婚前财产快照（结婚时记录；旧存档无快照则按婚后共同财产处理并在日志注明） */
  function premaritalSnapshot(s) {
    var f = s.finance || {};
    var stocks = {};
    for (var code in (f.stocks || {})) stocks[code] = (f.stocks[code] && f.stocks[code].shares) || 0;
    return {
      cash: Math.round(s.st.money || 0),
      houseIds: (f.houses || []).map(function (h) { return h.id; }),
      carIds: (f.cars || []).map(function (c) { return c.id; }),
      loanIds: (f.loans || []).map(function (l) { return l.id; }),
      stocks: stocks,
      bizEquityValue: s.biz ? G.bizEquityValue(s) : 0,
      bizFoundedYear: s.biz ? (s.biz.foundedYear || 0) : 0
    };
  }
  G.premaritalSnapshot = premaritalSnapshot;

  /* 离婚分割：夫妻共同财产净额对半分，资产/债务保留在本人名下以现金找平，不重复扣减。
     共同财产 = 婚后现金增量 + 婚后房产/车辆/股票增量 + 公司股权（婚后创办全额/婚前创办只分增值）
                - 婚后债务；婚前财产（快照内）不分割。 */
  G.divorce = function () {
    var s = G.state;
    if (!s.marriage) return;
    trackLongestMarriage(s);
    var m = s.marriage, name = m.name;
    var pre = m.premarital || null;
    var marryYear = m.marryYear || 0;
    var f = s.finance || { houses: [], cars: [], loans: [], stocks: {}, mkt: {} };
    function isJointAsset(item, preIds) {
      if (pre && preIds) return preIds.indexOf(item.id) < 0;
      return !marryYear || (item.buyYear || marryYear) >= marryYear;
    }
    var jointCash = Math.round((s.st.money || 0) - (pre ? pre.cash : 0));
    var jointHouses = (f.houses || []).filter(function (h) { return isJointAsset(h, pre && pre.houseIds); })
      .reduce(function (sum, h) { return sum + (h.value || 0); }, 0);
    var jointCars = (f.cars || []).filter(function (c) { return isJointAsset(c, pre && pre.carIds); })
      .reduce(function (sum, c) { return sum + (c.value || 0); }, 0);
    var jointStocks = 0;
    for (var code in (f.stocks || {})) {
      var held = (f.stocks[code] && f.stocks[code].shares) || 0;
      var preShares = pre && pre.stocks ? (pre.stocks[code] || 0) : 0;
      if (held > preShares) jointStocks += (f.mkt[code] || 0) * (held - preShares);
    }
    jointStocks = Math.round(jointStocks);
    var jointBiz = 0;
    if (s.biz) {
      var bizVal = G.bizEquityValue(s);
      jointBiz = (pre && pre.bizFoundedYear && pre.bizFoundedYear < marryYear)
        ? Math.max(0, bizVal - (pre.bizEquityValue || 0)) : bizVal;
    }
    var jointDebt = (f.loans || []).filter(function (l) {
      if (pre && pre.loanIds) return pre.loanIds.indexOf(l.id) < 0;
      return !marryYear || (l.year || marryYear) >= marryYear;
    }).reduce(function (sum, l) { return sum + (l.balance || 0); }, 0);
    var jointNet = jointCash + jointHouses + jointCars + jointStocks + jointBiz - jointDebt;
    var spouseShare = Math.round(jointNet / 2);
    /* 短期婚姻彩礼返还:婚龄<24个月时,未共同生活消耗的彩礼按比例返还给付方,
       与共同财产对半叠加后,闪婚闪离套彩礼无利可图(女玩家返还/男玩家获返还) */
    var marryMk = typeof m.marryMonthKey === 'number' ? m.marryMonthKey : (marryYear ? marryYear * 12 + 1 : monthKeyOf(s));
    var marriageMonths = Math.max(0, monthKeyOf(s) - marryMk);
    var brideRefund = 0;
    if ((m.bridePrice || 0) > 0 && marriageMonths < 24) {
      brideRefund = Math.round(m.bridePrice * 0.5 * (1 - marriageMonths / 24));
      if (s.gender === '女') s.st.money = Math.round((s.st.money || 0) - brideRefund);
      else s.st.money = Math.round((s.st.money || 0) + brideRefund);
    }
    s.st.money = Math.round((s.st.money || 0) - spouseShare); /* 现金找平：对方得共同净额一半，本人保留资产与债务 */
    trackPeak(s);
    ensureV4(s).divorces++;
    ensureV4(s).lastSpouseName = name;
    recordMarriageEnd(s, name, 'divorce');
    s.marriage = null;
    s.affair = null;
    s.flags.divorced = true;
    s.st.stress = U.clamp(s.st.stress + 15, 0, 100);
    addLog(s, 'family', '你和' + name + '离婚了。夫妻共同财产净额约 ' + U.money(jointNet) + ' 元（婚后现金增量 ' + U.money(jointCash) +
      ' + 房产 ' + U.money(jointHouses) + ' + 车辆 ' + U.money(jointCars) + ' + 股票 ' + U.money(jointStocks) +
      ' + 公司股权 ' + U.money(jointBiz) + ' - 共同债务 ' + U.money(jointDebt) + '），对半分割，对方分得约 ' + U.money(spouseShare) +
      ' 元以现金找平，房产车辆股票公司与债务保留在你名下' + (pre ? '，婚前财产未分割' : '（旧存档无婚前快照，按共同财产处理）') +
      (brideRefund ? '。婚姻仅持续 ' + marriageMonths + ' 个月，未共同消耗的彩礼按比例' + (s.gender === '女' ? '返还男方 ' : '由女方返还你 ') + U.money(brideRefund) + ' 元' : '') + '。元气大伤。', true);
    return { jointNet: jointNet, spouseShare: spouseShare, jointCash: jointCash, jointHouses: jointHouses,
      jointCars: jointCars, jointStocks: jointStocks, jointBiz: jointBiz, jointDebt: jointDebt,
      brideRefund: brideRefund, marriageMonths: marriageMonths };
  };

  /* ==========================================================
     党派系统：共青团 / 入党 / 民主党派 / 党支部 / 势力看板
     ========================================================== */
  /* 竞选市长（厅局级正职）直至国家主席所需的本党派支持度 */
  G.civilPartySupportNeed = function (posI) {
    return posI >= 9 ? 75 : posI >= 8 ? 68 : posI >= 7 ? 62 : posI >= 6 ? 56 : 50;
  };

  function partySupportOf(s) {
    return (s.partyInfo && typeof s.partyInfo.support === 'number') ? s.partyInfo.support : 0;
  }
  G.partySupportOf = partySupportOf;

  /* ================= 扩展党派体系：青年团、入党条件、转党、党内地区选举与政策 ================= */
  function newPolitics(baseYear) {
    var pw = {}, cred = {}, app = {};
    G.PARTIES.forEach(function (p) {
      pw[p.k] = p.power;
      cred[p.k] = p.cred != null ? p.cred : 60;
      app[p.k] = p.approval != null ? p.approval : 4;
    });
    return {
      powers: pw, cred: cred, approval: app, ruling: 'ccp', satisfaction: (G.POLITICS && G.POLITICS.satisfactionStart) || 55,
      coups: 0, history: [], policies: [], betrayals: [], elections: [], lastPolicyYear: {},
      lastElectionYear: typeof baseYear === 'number' ? baseYear : 0, lastVoteYear: 0, leaders: {}, nextPolicyId: 1
    };
  }

  function ensurePartyData(s) {
    if (!s) return;
    if (!s.partyInfo) s.partyInfo = {};
    var pi = s.partyInfo;
    if (pi.party === '共青团') {
      pi.party = 'youth'; pi.youthKey = pi.youthKey || 'cyl';
      pi.youthName = pi.youthName || '中国共产主义青年团'; pi.youthParent = pi.youthParent || 'ccp';
    }
    if (!pi.party) pi.party = '群众';
    if (pi.party === 'youth') {
      var y = G.youthByKey(pi.youthKey || 'cyl') || G.YOUTH_LEAGUES[0];
      pi.youthKey = y.k; pi.youthParent = y.parent; if (!pi.youthName) pi.youthName = y.n; pi.youth = true;
    } else if (pi.party !== '群众' && !G.partyByKey(pi.party)) {
      pi.party = '群众';
    }
    if (pi.branch == null) pi.branch = null;
    if (!('application' in pi)) pi.application = null; /* v7 入党申请进度 {key,stage,sinceYear,stageSinceYear} */
    if (pi.application && !G.partyByKey(pi.application.key)) pi.application = null;
    if (!pi.role) pi.role = '';
    ['branchScore', 'support', 'activities', 'lastActivityYear', 'lastLobbyYear', 'partyPos', 'regionYears'].forEach(function (k) {
      if (typeof pi[k] !== 'number') pi[k] = k === 'partyPos' ? -1 : 0;
    });
    if (typeof pi.delegateLevel !== 'number') pi.delegateLevel = -1;
    /* v22 旧存档迁移:旧6级虚构阶梯按职务映射到真实序列,旧发言代表只映射全国代表不送总书记 */
    if (pi.partyPosVersion !== 2) {
      var oldPos = (typeof pi.partyPos === 'number') ? pi.partyPos : -1;
      if (oldPos >= 0 && pi.party !== '群众' && pi.party !== 'youth') {
        pi.delegateLevel = Math.min(oldPos, 3);
        pi.partyPos = [0, 1, 2, 3, 4, 4][Math.min(oldPos, 5)];
        if (pi.region && pi.region.prov) s.workLoc = { prov: pi.region.prov, city: pi.region.city, county: pi.region.county };
      }
      pi.partyPosVersion = 2;
    }
    if (pi.party === '群众' || pi.party === 'youth') { pi.partyPos = -1; pi.delegate = false; pi.delegateLevel = -1; pi.region = null; pi.regionSince = null; pi.regionTitle = ''; }
    pi.delegate = pi.delegateLevel >= 0;
    if (!s.workLoc && s.loc) s.workLoc = { prov: s.loc.prov, city: s.loc.city, county: s.loc.county };
    if (G.syncPartyIdentity) G.syncPartyIdentity(s, false);
    if (!pi.regionHistory) pi.regionHistory = [];
    if (!('region' in pi)) pi.region = null;
    if (!('regionSince' in pi)) pi.regionSince = null;
    if (!('regionTitle' in pi)) pi.regionTitle = '';
    if (!('youth' in pi)) pi.youth = pi.party === 'youth';
    if (!s.politics) s.politics = newPolitics(s.date ? s.date.y : 0);
    var pol = s.politics;
    if (!pol.powers || typeof pol.powers !== 'object') pol.powers = {};
    if (!pol.cred || typeof pol.cred !== 'object') pol.cred = {};
    if (!pol.approval || typeof pol.approval !== 'object') pol.approval = {};
    G.PARTIES.forEach(function (p) {
      if (pol.powers[p.k] == null) pol.powers[p.k] = p.power;
      if (pol.cred[p.k] == null) pol.cred[p.k] = p.cred != null ? p.cred : 60;
      if (pol.approval[p.k] == null) pol.approval[p.k] = p.approval != null ? p.approval : 4;
    });
    if (!pol.ruling || !G.partyByKey(pol.ruling)) pol.ruling = 'ccp';
    if (typeof pol.satisfaction !== 'number') pol.satisfaction = (G.POLITICS && G.POLITICS.satisfactionStart) || 55;
    if (typeof pol.coups !== 'number') pol.coups = 0;
    if (!pol.history) pol.history = [];
    if (!pol.policies) pol.policies = [];
    if (!pol.betrayals) pol.betrayals = [];
    if (!pol.elections) pol.elections = [];
    if (!pol.votes) pol.votes = [];
    if (!pol.lastPolicyYear) pol.lastPolicyYear = {};
    if (typeof pol.lastElectionYear !== 'number') pol.lastElectionYear = s.date ? s.date.y : 0;
    if (typeof pol.lastVoteYear !== 'number') pol.lastVoteYear = 0;
    if (!pol.leaders) pol.leaders = {};
    if (typeof pol.nextPolicyId !== 'number') pol.nextPolicyId = 1;
  }
  G.ensurePartyData = ensurePartyData;

  function partyNameOf(s) {
    if (!s.partyInfo) return '群众';
    var app0 = s.partyInfo.application;
    if (app0 && app0.stage === 'probationary' && G.partyByKey(app0.key)) return G.partyByKey(app0.key).n + '预备党员';
    if (s.partyInfo.party === '群众') return app0 ? '群众（入党积极分子）' : '群众';
    if (s.partyInfo.party === 'youth' || s.partyInfo.party === '共青团') {
      var y = G.youthByKey(s.partyInfo.youthKey || 'cyl');
      if (y && y.k === 'cyl') return '共青团员';
      return (y ? y.n : (s.partyInfo.youthName || '青年团组织')) + '成员';
    }
    var p = G.partyByKey(s.partyInfo.party);
    return p ? p.n + '党员' : '群众';
  }
  G.partyNameOf = partyNameOf;

  function isPartyMember(s) {
    return !!(s && s.partyInfo && s.partyInfo.party && s.partyInfo.party !== '群众' && s.partyInfo.party !== 'youth' && s.partyInfo.party !== '共青团' && G.partyByKey(s.partyInfo.party));
  }
  G.isPartyMember = isPartyMember;
  function isYouthMember(s) {
    return !!(s && s.partyInfo && (s.partyInfo.party === 'youth' || s.partyInfo.party === '共青团'));
  }
  G.isYouthMember = isYouthMember;

  function effectiveEduRank(s) {
    var r = G.eduRank(s);
    if (s.phase === 'college') r = Math.max(r, 4);
    else if (s.phase === 'grad') r = Math.max(r, 6);
    else if (s.phase === 'high' || s.phase === 'vocational' || s.phase === 'tech') r = Math.max(r, 3);
    return r;
  }

  function partyJoinCheck(s, key) {
    var info = G.partyJoinReq(key);
    var r = (info && info.req) || {};
    var unmet = [];
    if (!s || !info || !info.party) return { ok: false, unmet: ['党派不存在'], chance: 0 };
    /* v7 用户规则：党员18岁以后都可以申请，只要条件符合。各党派年龄下限统一18岁。 */
    if (s.age < 18) unmet.push('年龄需满18岁（当前' + s.age + '岁，还差' + (18 - s.age) + '年；满18岁后条件符合即可申请）');
    if (s.job && s.job.cat === 'military' && key !== 'ccp') unmet.push('现役军人政治面貌锁定，只能加入中国共产党（转业退役后可申请民主党派）');
    var edu = effectiveEduRank(s);
    var eduOk = edu >= (r.edu || 0);
    if (!eduOk) {
      if (key === 'mge' && (s.st.rep || 0) >= 10) eduOk = true;
      else if (key === 'mml' && s.attrs.int >= 55) eduOk = true;
      else if (key === 'mjd' && ((s.st.money || 0) >= 80000 || s.biz)) eduOk = true;
      else if (key === 'mj' && s.attrs.int >= 52) eduOk = true;
      else if (key === 'ngd' && s.attrs.con >= 52) eduOk = true;
      else if (key === 'jss' && s.attrs.int >= 62) eduOk = true;
    }
    if (!eduOk && (r.edu || 0) > 0) {
      var needName = { 3: '高中/中专', 4: '大专', 5: '本科' }[r.edu] || '相应学历';
      var alt = { mge: '（或声誉≥10）', mml: '（或智力≥55）', mjd: '（或现金≥8万/在营企业）', mj: '（或智力≥52）', ngd: '（或体质≥52）', jss: '（或智力≥62）' }[key] || '';
      unmet.push('学历需' + needName + '及以上' + alt + '（可通过升学、自考成人大学、专升本补齐）');
    }
    var LBL = { mor: '品德', int: '智力', eq: '情商', cha: '魅力', con: '体质', luck: '运气' };
    var HOW = { mor: '可通过志愿服务、诚信选择、支部活动提升', int: '可通过学习、读书、培训提升', eq: '可通过社交、经营关系提升', cha: '可通过形象管理、社交历练提升', con: '可通过锻炼、体能训练提升', luck: '可通过日常积累与机遇提升' };
    ['mor', 'int', 'eq', 'cha', 'con', 'luck'].forEach(function (k) {
      if (r[k] && s.attrs[k] < r[k]) unmet.push(LBL[k] + '需≥' + r[k] + '（当前' + Math.round(s.attrs[k]) + '，还差' + Math.ceil(r[k] - s.attrs[k]) + '点，' + HOW[k] + '）');
    });
    if (r.repMin != null && (s.st.rep || 0) < r.repMin) unmet.push('声誉需≥' + r.repMin + '（当前' + Math.round(s.st.rep || 0) + '，可通过公益、支部活动、诚信履职提升）');
    /* v7：条件符合即受理，不再掷通过率。流程为积极分子考察1年→预备党员1年→转正。 */
    var chance = unmet.length ? 0 : 1;
    return { ok: !unmet.length, unmet: unmet, chance: chance, req: r, party: info.party, cred: info.cred, approval: info.approval, ideology: info.ideology };
  }
  G.partyJoinCheck = partyJoinCheck;

  /* ---------- 青年团组织（初中阶段不只共青团） ---------- */
  function youthReqText(y) {
    var LBL = { mor: '品德', int: '智力', eq: '情商', cha: '魅力', con: '体质', luck: '运气' };
    var arr = [];
    ['mor', 'int', 'eq', 'cha', 'con', 'luck'].forEach(function (k) { if (y.req && y.req[k]) arr.push(LBL[k] + '≥' + y.req[k]); });
    return arr.join('、') || '无附加要求';
  }
  function evalYouth(s, y) {
    var unmet = [];
    if (!s || !y) return { ok: false, unmet: ['无效组织'], chance: 0 };
    if (s.partyInfo && s.partyInfo.party !== '群众') unmet.push('你已有政治面貌');
    if (s.age < 13 || s.age > 15) unmet.push('仅13—15岁初中阶段可申请');
    var LBL = { mor: '品德', int: '智力', eq: '情商', cha: '魅力', con: '体质', luck: '运气' };
    ['mor', 'int', 'eq', 'cha', 'con', 'luck'].forEach(function (k) {
      if (y.req && y.req[k] && s.attrs[k] < y.req[k]) unmet.push(LBL[k] + '需≥' + y.req[k] + '（当前' + Math.round(s.attrs[k]) + '）');
    });
    var chance = 0;
    if (!unmet.length) chance = U.clamp(0.78 + s.attrs.mor / 500 /* v9 青年团通过率上调 */ + s.attrs.eq / 600 + (s.attrs.int + s.attrs.cha) / 1200, 0.35, 0.95);
    return { ok: !unmet.length, unmet: unmet, chance: chance };
  }
  G.openYouthLeagues = function (s) {
    s = s || G.state;
    if (!s) return;
    if (s.partyInfo.party !== '群众') { if (G.toast) G.toast('你已经有政治面貌，如需更改请先退出或转党。'); return; }
    if (!(s.age >= 13 && s.age <= 15 && (s.phase === 'junior' || G.isStudent(s)))) { if (G.toast) G.toast('初中阶段（13—15岁）才可申请加入青年团组织。', 'bad'); return; }
    if (s.flags.youthTriedYear === s.date.y || s.flags.leagueTriedYear === s.date.y) { if (G.toast) G.toast('今年已经申请过青年团组织了，明年再试。'); return; }
    var opts = G.YOUTH_LEAGUES.map(function (y) {
      var c = evalYouth(s, y);
      return {
        t: y.n + '（' + y.short + '）',
        d: y.desc + ' ｜ 要求：' + youthReqText(y) + ' ｜ ' + (c.ok ? '符合条件（通过率约 ' + Math.round(c.chance * 100) + '%）' : '不符合：' + c.unmet.join('、')),
        note: c.ok ? '可申请' : '不符合', disabled: !c.ok, disabledReason: c.ok ? '' : '不符合：' + c.unmet.join('、'), yKey: y.k
      };
    });
    opts.push({ t: '← 暂不申请', d: '保持群众身份', back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消申请', eyebrow: '青 年 团 组 织', title: '选择要加入的青年团组织（共' + G.YOUTH_LEAGUES.length + '个）',
      desc: '初中阶段不只共青团——各党派都设有青年团组织，各有不同条件与特色。加入青年团后，年满18岁申请对应党派会更有优势。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return;
        var y = G.youthByKey(opt.yKey), c = evalYouth(s, y);
        if (!c.ok) {
          if (G.toast) G.toast('不符合条件：' + c.unmet.join('、'), 'bad');
          addLog(s, 'edu', '青年团申请条件未达标：' + c.unmet.join('、') + '。补齐条件后再申请。');
          return; /* C3 不重开弹窗，避免死循环 */
        }
        attemptYouthJoin(s, y);
      }
    };
  };

  function attemptYouthJoin(s, y) {
    if (!y) return;
    if (s.flags.youthTriedYear === s.date.y || s.flags.leagueTriedYear === s.date.y) { if (G.toast) G.toast('今年已经申请过青年团组织了。'); return; }
    s.flags.youthTriedYear = s.date.y; s.flags.leagueTriedYear = s.date.y;
    var c = evalYouth(s, y);
    if (!c.ok) { if (G.toast) G.toast('不符合条件：' + c.unmet.join('、'), 'bad'); return; }
    if (U.chance(c.chance)) {
      var pi = s.partyInfo;
      pi.party = 'youth'; pi.youth = true; pi.youthKey = y.k; pi.youthName = y.n; pi.youthParent = y.parent;
      pi.joinedYear = s.date.y; pi.branch = null; pi.role = ''; pi.branchScore = 0; pi.support = 0; pi.activities = 0;
      pi.partyPos = -1; pi.delegateLevel = -1; pi.region = null; pi.regionSince = null; pi.regionTitle = ''; pi.delegate = false; pi.regionHistory = [];
      s.st.rep = U.clamp(s.st.rep + 1, -50, 100);
      addLog(s, 'edu', '你光荣加入「' + y.n + '」（' + y.short + '），成为一名青年团组织成员。', true);
      if (G.toast) G.toast('已加入' + y.short, 'good');
    } else {
      addLog(s, 'edu', '你向「' + y.n + '」递交了申请，但这次没有通过，明年可以再申请。');
      if (G.toast) G.toast('青年团申请未通过', 'bad');
    }
  }

  G.joinLeague = function (s) {
    s = s || G.state;
    if (!s) return;
    if (s.partyInfo.party !== '群众') { if (G.toast) G.toast('你已经有政治面貌了。'); return; }
    if (!(s.age >= 13 && s.age <= 15 && (s.phase === 'junior' || G.isStudent(s)))) { if (G.toast) G.toast('初中阶段（13—15岁）才可申请加入共青团。', 'bad'); return; }
    attemptYouthJoin(s, G.youthByKey('cyl'));
  };

  /* ---------- 申请加入所有党派（v7：18岁后条件符合即可申请） ----------
     流程：递交申请 → 入党积极分子考察1年 → 预备党员1年 → 转正。
     条件符合即受理，不再掷通过率、失败不积累的旧机制已取消；
     考察期内条件倒退只延长考察并明确提示缺什么，不无理由驳回。 */
  function partyAppStageText(s) {
    var app = s && s.partyInfo && s.partyInfo.application;
    if (!app) return '';
    var p = G.partyByKey(app.key);
    var nm = p ? p.short : '党派';
    if (app.stage === 'activist') return '已向' + nm + '递交入党申请，现为入党积极分子考察期（' + app.sinceYear + '年申请，预计' + (app.stageSinceYear + 1) + '年列为预备党员）';
    if (app.stage === 'probationary') return nm + '预备党员预备期（' + app.stageSinceYear + '年入党，预计' + (app.stageSinceYear + 1) + '年转正）';
    return '';
  }
  G.partyAppStageText = partyAppStageText;

  /* 当前可申请状态摘要，供行动按钮/档案标注：可申请几个党派，或最接近的还差什么 */
  G.partyApplyStatus = function (s) {
    s = s || G.state;
    if (!s) return { state: 'none', text: '' };
    ensurePartyData(s);
    if (isPartyMember(s)) {
      var app = s.partyInfo.application;
      if (app && app.stage === 'probationary') return { state: 'probationary', text: partyAppStageText(s) };
      return { state: 'member', text: '已是' + partyNameOf(s) };
    }
    if (s.partyInfo.application) return { state: 'activist', text: partyAppStageText(s) };
    if (s.age < 18) return { state: 'young', text: '年满18岁可申请入党（还差' + (18 - s.age) + '年），条件符合即可' };
    var okList = [], best = null;
    G.PARTIES.forEach(function (pp) {
      var c = partyJoinCheck(s, pp.k);
      if (c.ok) okList.push(pp.short);
      else if (!best || c.unmet.length < best.c.unmet.length) best = { p: pp, c: c };
    });
    if (okList.length) return { state: 'ready', okList: okList, text: '年满18岁 · 条件符合：' + okList.join('、') + '可直接申请（考察1年→预备1年→转正）' };
    return { state: 'unmet', best: best, text: '年满18岁可申请 · 暂无党派条件全符合，最接近的' + (best ? best.p.short : '') + '还差：' + (best ? best.c.unmet.join('；') : '') };
  };

  G.applyParty = function (s) {
    s = s || G.state;
    if (!s) return;
    ensurePartyData(s);
    if (isPartyMember(s) && !(s.partyInfo.application && s.partyInfo.application.stage === 'probationary')) { return G.openSwitchParty(s); }
    if (s.partyInfo.application) {
      if (G.toast) G.toast(partyAppStageText(s));
      addLog(s, 'edu', '入党申请进度：' + partyAppStageText(s) + '。考察期内保持条件符合即可按期推进，不需要重复申请。');
      return;
    }
    if (s.age < 18) {
      if (G.toast) G.toast('年满18岁才可申请入党（还差' + (18 - s.age) + '年）；满18岁后只要条件符合即可申请。', 'bad');
      addLog(s, 'edu', '入党申请需年满18岁，你现在' + s.age + '岁，还差' + (18 - s.age) + '年。' + (s.age >= 13 && s.age <= 15 ? '初中阶段可先申请青年团组织。' : '可以先提升品德、学历等条件，满18岁后条件符合即可申请。'));
      return;
    }
    var opts = G.PARTIES.map(function (p) {
      var c = partyJoinCheck(s, p.k);
      return {
        t: p.n + '（' + p.short + '）',
        d: (p.ideology || '') + ' ｜ 条件：' + (p.joinReq.desc || '') + ' ｜ ' + (c.ok ? '条件符合，可直接申请：积极分子考察1年→预备党员1年→转正' : '还差：' + c.unmet.join('；')),
        note: c.ok ? '可申请' : '还差条件', disabled: !c.ok, disabledReason: c.ok ? '' : '还差：' + c.unmet.join('；'), partyKey: p.k
      };
    });
    opts.push({ t: '← 暂不加入', d: '保持当前政治面貌', back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消申请', eyebrow: '申 请 入 党', title: '选择要申请加入的党派（共' + G.PARTIES.length + '个）',
      desc: '年满18岁、条件符合即可申请，受理后按流程推进：入党积极分子考察1年 → 预备党员1年 → 转正，不再有随机驳回。当前政治面貌：' + partyNameOf(s) + '。条件不符合的党派会逐项写明还差什么、怎么补。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return;
        var c = partyJoinCheck(s, opt.partyKey);
        if (!c.ok) {
          if (G.toast) G.toast('还差：' + c.unmet.join('；'), 'bad');
          addLog(s, 'edu', '你想申请加入' + G.partyByKey(opt.partyKey).n + '，目前还差：' + c.unmet.join('；') + '。补齐后满18岁即可申请，本次不消耗任何次数。');
          return; /* C3 关闭弹窗，不无限重开 */
        }
        attemptPartyJoinFull(s, opt.partyKey);
      }
    };
  };

  /* 支部归属随身份走:在校为学校支部,入职后为所在单位支部(公务员按机关单位,企业按公司) */
  function partyBranchBase(s) {
    if (G.isStudent(s) && s.edu.uni) return s.edu.uni;
    if (s.job && (s.job.org || s.job.company)) return s.job.org || s.job.company;
    return null; /* 无单位时不强行变更,保留原支部 */
  }
  function partyBranchName(s, key) {
    var p = G.partyByKey(key);
    var baseName = partyBranchBase(s) || (s.loc.city + (s.loc.county || '') + '单位');
    return baseName + (key === 'ccp' ? '党支部' : (p ? p.short : '') + '支部');
  }
  function partyBranchFor(s, key) {
    return {
      name: partyBranchName(s, key),
      members: U.int(15, 60), role: '党员', secretary: G.randomName(U.chance(0.5) ? '男' : '女')
    };
  }
  /* 组织关系转接:单位变化后支部同步更新,不再长期停留在学校支部 */
  G.syncPartyBranch = function (s, logIt) {
    if (!s || !s.partyInfo || !s.partyInfo.branch || !s.partyInfo.party) return;
    if (!partyBranchBase(s)) return;
    var want = partyBranchName(s, s.partyInfo.party);
    if (s.partyInfo.branch.name === want) return;
    var old = s.partyInfo.branch.name;
    s.partyInfo.branch.name = want;
    s.partyInfo.branch.members = U.int(15, 60);
    s.partyInfo.branch.secretary = G.randomName(U.chance(0.5) ? '男' : '女');
    if (s.partyInfo.role === '党支部书记') { s.partyInfo.role = ''; s.partyInfo.branch.role = '党员'; }
    if (logIt !== false) addLog(s, 'edu', '你的党组织关系由「' + old + '」转入「' + want + '」，今后在所在单位支部参加组织生活。', true);
  };

  /* 条件符合即受理：进入积极分子考察期 */
  function attemptPartyJoinFull(s, key) {
    ensurePartyData(s);
    if (s.partyInfo.application) { if (G.toast) G.toast(partyAppStageText(s)); return; }
    var c = partyJoinCheck(s, key);
    if (!c.ok) { if (G.toast) G.toast('还差：' + c.unmet.join('；'), 'bad'); return; }
    var p = G.partyByKey(key);
    s.partyInfo.application = { key: key, stage: 'activist', sinceYear: s.date.y, stageSinceYear: s.date.y, appliedAge: s.age };
    addLog(s, 'edu', '你向' + p.n + '递交了入党申请书，组织审查确认你年满18岁且条件符合，申请已受理。你被列为入党积极分子，进入为期1年的考察期；考察期满、条件保持符合，即列为预备党员。', true);
    if (G.toast) G.toast('申请已受理：入党积极分子考察期', 'good');
  }
  G.attemptPartyJoin = attemptPartyJoinFull;

  /* 年度推进申请流程：考察1年→预备，预备1年→转正。条件倒退只延长并提示。 */
  G.partyApplicationYearly = function (s) {
    if (!s || s.dead || !s.partyInfo) return;
    ensurePartyData(s);
    var app = s.partyInfo.application;
    if (!app) return;
    if (s.date.y <= app.stageSinceYear) return;
    var p = G.partyByKey(app.key);
    if (!p) { s.partyInfo.application = null; return; }
    if (app.stage === 'activist') {
      var c = partyJoinCheck(s, app.key);
      /* 年龄条件此时必然满足；军旅锁定变化时给出明确出路 */
      var hard = c.unmet.filter(function (u) { return /现役军人/.test(u); });
      if (hard.length) {
        if (app.key !== 'ccp') {
          app.key = 'ccp';
          addLog(s, 'edu', '你已入伍，现役军人政治面貌锁定，你的入党申请已转入中国共产党继续考察，进度保留。', true);
          return;
        }
      }
      if (!c.ok) {
        app.stageSinceYear = s.date.y;
        addLog(s, 'edu', '入党积极分子考察期延长1年：目前还差' + c.unmet.join('；') + '。补齐并保持条件符合，下一年即可列为预备党员，不需要重新申请。', true);
        return;
      }
      var pi = s.partyInfo;
      var youthParent = isYouthMember(s) ? pi.youthParent : '';
      var prevYouthKey = pi.youthKey || null;
      app.stage = 'probationary'; app.stageSinceYear = s.date.y;
      pi.party = app.key; pi.youth = false; pi.joinedYear = s.date.y;
      pi.support = app.key === 'ccp' ? 12 : 15; pi.lastLobbyYear = 0; pi.lastActivityYear = 0; pi.activities = 0;
      pi.branch = partyBranchFor(s, app.key); pi.branchScore = 10; pi.role = '';
      pi.partyPos = -1; pi.delegateLevel = -1; pi.region = null; pi.regionSince = null; pi.regionTitle = ''; pi.delegate = false; pi.regionHistory = [];
      if (prevYouthKey) pi.prevYouthKey = prevYouthKey;
      s.st.rep = U.clamp(s.st.rep + (app.key === 'ccp' ? 4 : 2), -50, 100);
      addLog(s, 'edu', '考察期满，组织确认你条件符合，你光荣加入' + p.n + '，成为一名' + p.short + '预备党员，编入「' + pi.branch.name + '」，预备期1年，期满转正。' + (youthParent === app.key ? '（青年团组织经历获得认可）' : ''), true);
      if (G.toast) G.toast('已成为' + p.short + '预备党员', 'good');
    } else if (app.stage === 'probationary') {
      var key = app.key;
      s.partyInfo.application = null;
      s.partyInfo.fullYear = s.date.y;
      addLog(s, 'edu', '预备期满，你按期转为' + p.n + '正式党员。', true);
      if (G.toast) G.toast('已转正：' + p.short + '正式党员', 'good');
      if (G.checkAchievements) G.checkAchievements(s);
    }
  };

  /* ---------- 退党 ---------- */
  G.leaveParty = function (s) {
    s = s || G.state;
    if (!s || !s.partyInfo || (s.partyInfo.party === '群众' && !s.partyInfo.application)) { if (G.toast) G.toast('你目前没有党派、青年团身份或进行中的入党申请。', 'bad'); return; }
    var pi = s.partyInfo;
    var wasFull = isPartyMember(s), key = pi.party, oldLabel = pi.application && pi.application.stage === 'activist' ? '入党申请（积极分子考察期）' : partyNameOf(s);
    var oldP = G.partyByKey(key);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消退出', eyebrow: '退 党 / 退 团', title: '确认退出' + oldLabel + '？',
      desc: '退出后将失去党内职务、地区辖区、所属党派支持与参加政策投票的资格，声誉略降；' + (wasFull ? '原党派公信力也会下降 2 点。' : '青年团身份将一并放弃。'),
      options: [
        { t: '确认退出', d: '回到群众身份', confirmLeave: true },
        { t: '留在党内', d: '继续保留身份', back: true }
      ],
      onPick: function (i, opt) {
        if (opt.back) return;
        if (wasFull) {
          s.politics.cred[key] = U.clamp((s.politics.cred[key] || 60) - 2, 0, 100);
          s.politics.approval[key] = U.clamp((s.politics.approval[key] || 4) - 1, 0, 100);
          s.politics.history.push({ year: s.date.y, party: key, change: 0, text: s.name + '宣布退出' + oldP.n + '，引发舆论关注' });
        }
        s.st.rep = U.clamp(s.st.rep - (wasFull ? 2 : 1), -50, 100);
        pi.party = '群众'; pi.youth = false; pi.youthKey = null; pi.youthName = ''; pi.youthParent = ''; pi.application = null;
        pi.joinedYear = 0; pi.branch = null; pi.role = ''; pi.branchScore = 0; pi.support = 0; pi.activities = 0;
        pi.partyPos = -1; pi.delegateLevel = -1; pi.region = null; pi.regionSince = null; pi.regionTitle = ''; pi.delegate = false; pi.regionHistory = [];
        addLog(s, 'edu', '你宣布退出' + oldLabel + '，重新成为群众。', true);
        if (G.toast) G.toast('已退出' + (oldP ? oldP.short : '青年团组织'), 'good');
      }
    };
  };

  /* ---------- 转到其他党派：表达忠心 + 出卖原党派丑事 ---------- */
  G.openSwitchParty = function (s) {
    s = s || G.state;
    if (!s) return;
    if (!isPartyMember(s)) { return G.applyParty(s); }
    if (s.age < 18) { if (G.toast) G.toast('年满18岁后才能转党。', 'bad'); return; }
    if (s.flags.partySwitchYear === s.date.y) { if (G.toast) G.toast('今年已经转过党了，明年再考虑。'); return; }
    var cur = s.partyInfo.party, curP = G.partyByKey(cur);
    var opts = G.PARTIES.filter(function (p) { return p.k !== cur; }).map(function (p) {
      var c = partyJoinCheck(s, p.k);
      return {
        t: '转入' + p.n + '（' + p.short + '）',
        d: (p.ideology || '') + ' ｜ 条件：' + (p.joinReq.desc || '') + ' ｜ ' + (c.ok ? '符合转入条件' : '不符合：' + c.unmet.join('、')),
        note: c.ok ? '可转入' : '不符合', disabled: !c.ok, disabledReason: c.ok ? '' : '不符合：' + c.unmet.join('、'), targetKey: p.k
      };
    });
    opts.push({ t: '← 暂不转党', d: '留在' + (curP ? curP.short : '本党'), back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消转党', eyebrow: '转 党', title: '选择要转入的党派',
      desc: '你目前是' + partyNameOf(s) + '。转入其他党派必须满足目标党派条件，并缴纳「投名状」：公开表达忠心，同时出卖原党派「' + (curP ? curP.short : '') + '」的丑事。被出卖的党派公信力会下降，若其执政且公信力跌破 ' + G.POLITICS.credElectionThreshold + '，群众将投票改选执政党。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return;
        var c = partyJoinCheck(s, opt.targetKey);
        if (!c.ok) {
          if (G.toast) G.toast('不符合条件：' + c.unmet.join('、'), 'bad');
          addLog(s, 'edu', '转党条件未达标：' + c.unmet.join('、') + '。');
          return; /* C3 关闭弹窗 */
        }
        openSwitchLoyalty(s, opt.targetKey);
      }
    };
  };
  G.switchParty = G.openSwitchParty;

  function openSwitchLoyalty(s, targetKey) {
    if (s.flags.partySwitchYear === s.date.y) { if (G.toast) G.toast('今年已经转过党了。'); return; }
    var curP = G.partyByKey(s.partyInfo.party), tarP = G.partyByKey(targetKey);
    if (!curP || !tarP || curP.k === tarP.k) return;
    var opts = G.BETRAYAL_OPTIONS.map(function (b) {
      return { t: b.t, d: b.d + ' ｜ ' + b.desc, note: '旧党公信力 -' + b.credDrop, betrayal: b.k };
    });
    opts.push({ t: '← 再想想', d: '暂不转党', back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消转党', eyebrow: '转 党 投 名 状', title: '向' + tarP.short + '表达忠心，并出卖' + curP.short + '丑事',
      desc: '转党不是换个名字：你必须向' + tarP.n + '表达忠心，还要出卖原党派' + curP.n + '的丑事。你选择的投名状越重磅，新党越信任你，但旧党公信力下跌越多，也可能立刻引发执政党改选。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return;
        executePartySwitch(s, targetKey, opt.betrayal);
      }
    };
  }

  function executePartySwitch(s, targetKey, betrayalKey) {
    if (!isPartyMember(s) || s.flags.partySwitchYear === s.date.y) { if (G.toast) G.toast('今年已经转过党了。'); return; }
    var oldKey = s.partyInfo.party;
    if (oldKey === targetKey) return;
    var oldP = G.partyByKey(oldKey), newP = G.partyByKey(targetKey);
    var b = null;
    for (var i = 0; i < G.BETRAYAL_OPTIONS.length; i++) if (G.BETRAYAL_OPTIONS[i].k === betrayalKey) b = G.BETRAYAL_OPTIONS[i];
    if (!b || !oldP || !newP) return;
    var c = partyJoinCheck(s, targetKey);
    if (!c.ok) { if (G.toast) G.toast('不符合转入条件：' + c.unmet.join('、'), 'bad'); return; }
    s.flags.partySwitchYear = s.date.y;
    var pol = s.politics;
    pol.cred[oldKey] = U.clamp((pol.cred[oldKey] || 60) - b.credDrop, 0, 100);
    pol.approval[oldKey] = U.clamp((pol.approval[oldKey] || 4) - b.approvalDrop, 0, 100);
    pol.powers[oldKey] = U.clamp((pol.powers[oldKey] || 0) - b.powerDrop, 0, 100);
    pol.satisfaction = U.clamp(pol.satisfaction - Math.round(b.credDrop * 0.25), 0, 100);
    pol.betrayals.push({
      year: s.date.y, from: oldKey, to: targetKey, option: b.k,
      title: b.t, credDrop: b.credDrop,
      text: s.name + '向' + newP.short + '表达忠心，并' + b.t + '，公开揭露' + oldP.n + '丑事，导致' + oldP.short + '公信力下降 ' + b.credDrop + ' 点。'
    });
    pol.history.push({ year: s.date.y, party: oldKey, change: -b.powerDrop, text: pol.betrayals[pol.betrayals.length - 1].text });
    var pi = s.partyInfo;
    var prevParty = oldKey;
    pi.party = targetKey; pi.youth = false; pi.joinedYear = s.date.y;
    pi.support = U.clamp(10 + b.loyalty, 0, 100); pi.lastLobbyYear = 0; pi.lastActivityYear = 0; pi.activities = 0;
    pi.branch = partyBranchFor(s, targetKey); pi.branchScore = 8; pi.role = '';
    pi.partyPos = -1; pi.delegateLevel = -1; pi.region = null; pi.regionSince = null; pi.regionTitle = ''; pi.delegate = false; pi.regionHistory = [];
    pi.prevParty = prevParty; pi.application = null;
    s.st.rep = U.clamp((s.st.rep || 0) + b.rep, -50, 100);
    addLog(s, 'edu', '你公开向' + newP.n + '表达忠心，并' + b.t + '，出卖原党派' + oldP.n + '的丑事。' + oldP.short + '公信力下降 ' + b.credDrop + ' 点（现为 ' + Math.round(pol.cred[oldKey]) + '）。你正式转入' + newP.n + '，新党支持度 ' + Math.round(pi.support) + '。', true);
    if (pol.ruling === oldKey) {
      addLog(s, 'event', '【政坛震动】执政党' + oldP.short + '因丑闻公信力跌至 ' + Math.round(pol.cred[oldKey]) + '（改选门槛 ' + G.POLITICS.credElectionThreshold + '）。', true);
      checkRulingElection(s, '丑闻冲击导致执政党公信力大跌');
    }
    if (G.toast) G.toast('已转入' + newP.short + '（旧党公信力 -' + b.credDrop + '）', 'good');
  }

  /* ---------- 支部活动与支部书记 ---------- */
  function ensureBranch(s) {
    if (!s.partyInfo.branch) {
      var key = s.partyInfo.party;
      s.partyInfo.branch = partyBranchFor(s, key);
    } else G.syncPartyBranch(s);
    return s.partyInfo.branch;
  }

  G.branchActivity = function (s) {
    s = s || G.state;
    if (!s || !isPartyMember(s)) { if (G.toast) G.toast('你目前不是正式党派成员，无法参加支部活动。', 'bad'); return; }
    ensureBranch(s);
    if (s.partyInfo.lastActivityYear === s.date.y) { if (G.toast) G.toast('今年已经参加过支部活动了。'); return; }
    s.partyInfo.lastActivityYear = s.date.y;
    s.partyInfo.activities++;
    var gain = U.int(4, 10);
    s.partyInfo.branchScore += gain;
    s.partyInfo.support = U.clamp(partySupportOf(s) + U.int(3, 6), 0, 100);
    s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
    var pp = G.partyByKey(s.partyInfo.party);
    addLog(s, 'edu', '你参加「' + s.partyInfo.branch.name + '」组织活动与志愿服务，支部评价上升（支部贡献 ' + s.partyInfo.branchScore + '），' + (pp ? pp.short : '所属党派') + '支持度升至 ' + Math.round(s.partyInfo.support) + '，声誉 +2。', true);
    if (G.toast) G.toast('参加支部活动，支部贡献 +' + gain + '，党派支持上升', 'good');
  };

  G.runBranchElection = function (s) {
    s = s || G.state;
    if (s && s.partyInfo && s.partyInfo.branch) G.syncPartyBranch(s);
    if (!s || s.partyInfo.party !== 'ccp' || !s.partyInfo.branch) { if (G.toast) G.toast('只有编入党支部的中共党员才能竞选党支部书记。', 'bad'); return; }
    if (s.partyInfo.role === '党支部书记') { if (G.toast) G.toast('你已经是党支部书记。'); return; }
    if (s.flags.branchTriedYear === s.date.y) { if (G.toast) G.toast('今年已经参加过支部书记选举。'); return; }
    s.flags.branchTriedYear = s.date.y;
    var p = U.clamp(0.12 + s.st.rep / 320 + s.attrs.eq / 420 + s.attrs.mor / 600 + s.partyInfo.branchScore / 240 + s.partyInfo.activities * 0.03, 0.05, 0.8);
    if (U.chance(p)) {
      s.partyInfo.role = '党支部书记';
      s.partyInfo.partyPos = Math.max(s.partyInfo.partyPos || -1, 0);
      s.partyInfo.branch.role = '党支部书记';
      s.partyInfo.support = U.clamp(partySupportOf(s) + 10, 0, 100);
      s.st.rep = U.clamp(s.st.rep + 8, -50, 100);
      s.honors.push({ name: s.partyInfo.branch.name + '党支部书记', year: s.date.y, age: s.age });
      addLog(s, 'edu', '在「' + s.partyInfo.branch.name + '」党员大会上，你当选为党支部书记，成为支部负责人。', true);
      if (G.toast) G.toast('当选党支部书记！', 'good');
    } else {
      addLog(s, 'edu', '你参加了党支部书记竞选，但票数不敌对手，暂未当选。');
      if (G.toast) G.toast('未能当选支部书记', 'bad');
    }
  };

  /* 争取所属党派支持 */
  G.lobbyParty = function (s) {
    s = s || G.state;
    if (!s || !isPartyMember(s)) { if (G.toast) G.toast('你目前没有正式党派身份，无法争取党派支持。', 'bad'); return; }
    var pi = s.partyInfo;
    if (pi.lastLobbyYear === s.date.y) { if (G.toast) G.toast('今年已经为党派奔走过了，明年再继续。'); return; }
    pi.lastLobbyYear = s.date.y;
    var pp = G.partyByKey(pi.party);
    var pname = pp ? pp.short : partyNameOf(s);
    var cur = Math.round(partySupportOf(s));
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '争 取 党 派 支 持', title: '如何争取' + pname + '的支持',
      desc: '竞选市长（厅局级正职）直至国家主席，都需要获得所属党派的提名与支持。当前所属党派支持度：' + cur + '/100。',
      options: [
        { t: '参加党派调研与建言献策', d: '不花钱，靠智力与品德获得党内认可', lobbyK: 'research' },
        { t: '为党派联谊活动出资出力', d: '花费 ¥20,000，积累党内人脉', lobbyK: 'donate' },
        { t: '依托党支部业绩表现', d: '需党支部，靠支部贡献与书记身份', lobbyK: 'branch' }
      ],
      onPick: function (i, opt) {
        var gain = 0, p = 0;
        if (opt.lobbyK === 'research') {
          p = U.clamp(0.45 + s.attrs.int / 300 + s.attrs.mor / 300, 0.15, 0.95);
          if (U.chance(p)) gain = U.int(6, 10);
        } else if (opt.lobbyK === 'donate') {
          if (s.st.money < 20000) { if (G.toast) G.toast('现金不足 2 万元。', 'bad'); return; }
          s.st.money -= 20000; gain = U.int(8, 14);
        } else {
          var hasB = !!pi.branch;
          p = hasB ? U.clamp(0.4 + pi.branchScore / 150 + (pi.role === '党支部书记' ? 0.2 : 0), 0.1, 0.95) : 0.1;
          if (U.chance(p)) gain = U.int(7, 12);
        }
        if (gain > 0) {
          pi.support = U.clamp(partySupportOf(s) + gain, 0, 100);
          addLog(s, 'edu', '你通过「' + opt.t + '」为' + pname + '积极奔走，所属党派支持度提升 ' + gain + '，现为 ' + Math.round(pi.support) + '/100。', true);
          if (G.toast) G.toast('所属党派支持度 +' + gain, 'good');
        } else {
          addLog(s, 'edu', '你尝试为' + pname + '奔走，但这次没能获得明显认可，所属党派支持度未变。');
          if (G.toast) G.toast('未能争取到更多支持', 'bad');
        }
      }
    };
  };

  /* 党派势力博弈：其他党派夺权/扩张影响力 */
  function politicsCoup(s) {
    if (!s.politics) return;
    var others = G.PARTIES.filter(function (p) { return p.k !== 'ccp'; });
    var p = U.pick(others);
    var change = U.int(2, 6);
    s.politics.powers[p.k] = (s.politics.powers[p.k] || 0) + change;
    s.politics.powers.ccp = Math.max(20, (s.politics.powers.ccp || 68) - change);
    s.politics.coups++;
    var desc = p.n + '联合部分无党派人士发起「夺权」攻势，在地方与议会席位中扩张势力，中共影响力暂时下降 ' + change + ' 点。';
    s.pending = {
      kind: 'choice', eyebrow: '党 派 势 力 博 弈', title: p.short + '发起夺权攻势',
      desc: desc + '（当前中共影响力 ' + s.politics.powers.ccp + '，' + p.short + ' ' + s.politics.powers[p.k] + '）',
      options: [
        { t: '坚决维护党的领导', d: '依靠组织与群众稳住局面', ccp: true, rep: 4 },
        { t: '居中调和，推动协商', d: '平衡各方，提升个人声望', eq: true, rep: 2 },
        { t: '静观其变', d: '不站队，不得罪任何一方', neutral: true }
      ],
      onPick: function (i, opt) {
        if (opt.ccp) {
          var back = U.int(2, 5);
          s.politics.powers.ccp = Math.min(95, s.politics.powers.ccp + back);
          s.politics.powers[p.k] = Math.max(0, s.politics.powers[p.k] - Math.min(back, s.politics.powers[p.k]));
          s.st.rep = U.clamp(s.st.rep + 4, -50, 100);
          if (s.partyInfo.party === 'ccp' && s.partyInfo.branch) s.partyInfo.branchScore += 4;
          addLog(s, 'event', '你坚决维护党的领导，在关键时刻站稳立场，中共影响力回升 ' + back + ' 点，你的声誉提升。', true);
        } else if (opt.eq) {
          s.politics.powers.ccp += 1;
          s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
          addLog(s, 'event', '你居中斡旋，促成各方对话，赢得了' + p.short + '与中共方面的认可。', true);
        } else {
          s.politics.powers.ccp = Math.max(20, s.politics.powers.ccp - 1);
          addLog(s, 'event', '你选择静观其变，党派势力的此消彼长仍在继续。');
        }
        s.politics.history.push({ year: s.date.y, party: p.k, change: change, text: desc });
      }
    };
  }
  G.politicsCoup = politicsCoup;

  /* ==========================================================
     党内地区选举、地区细分、政策发布与执政党改选
     ========================================================== */
  function partyServeYears(s) {
    var pi = s && s.partyInfo;
    if (!pi || typeof pi.partyPos !== 'number' || pi.partyPos < 0) return 0;
    if (pi.regionSince != null) return Math.max(0, s.date.y - pi.regionSince);
    return pi.regionYears || 0;
  }
  G.partyServeYears = partyServeYears;

  /* 户籍地：出生地 s.loc 即户籍地（s.hukou 迁户字段优先）。v22 起党代会代表按工作地选举，
     主官异地交流任职，户籍地只作身份背景，不再决定竞选地。 */
  G.partyHukou = function (s) {
    var h = (s && s.hukou) || (s && s.loc) || {};
    return regionOf(h.prov || h.province, h.city, h.county);
  };
  function regionOf(provName, cityName, countyName) {
    var prov = provName ? G.getProvince(provName) : null;
    if (!prov) return null;
    var cities = prov.cities || [];
    var cityObj = null;
    for (var i = 0; i < cities.length; i++) if (cities[i].name === cityName) { cityObj = cities[i]; break; }
    if (!cityObj) {
      for (var j = 0; j < cities.length && !cityObj; j++) {
        if ((cities[j].counties || []).indexOf(countyName) >= 0) cityObj = cities[j];
      }
    }
    if (!cityObj) cityObj = cities[0] || { name: cityName || prov.name, counties: [] };
    var counties = cityObj.counties || [];
    var county = counties.indexOf(countyName) >= 0 ? countyName : (counties[0] || countyName || cityObj.name);
    return { prov: prov.name, city: cityObj.name, county: county,
      path: [prov.name, cityObj.name, county].filter(function (x, idx, a) { return x && a.indexOf(x) === idx; }).join(' · ') };
  }
  /* 工作地：默认与户籍地相同，任领导机关职务时异地交流到非户籍地区 */
  G.workLocOf = function (s) {
    if (!s) return null;
    if (!s.workLoc && s.loc) s.workLoc = { prov: s.loc.prov, city: s.loc.city, county: s.loc.county };
    var w = s.workLoc || {};
    return regionOf(w.prov || w.province, w.city, w.county) || G.partyHukou(s);
  };
  G.assignWorkLoc = function (s, orgLevel) {
    if (!s || !G.REGIONS || !G.REGIONS.length) return null;
    var hk = G.partyHukou(s);
    if (orgLevel >= 5) { /* 中央机关在京工作 */
      s.workLoc = { prov: '北京市', city: '北京市', county: '东城区' };
      return G.workLocOf(s);
    }
    var pool = G.REGIONS.filter(function (r) { return !hk || r.name !== hk.prov; });
    if (!pool.length) return null;
    var prov = U.pick(pool);
    var city = U.pick(prov.cities || [{ name: prov.name, counties: [] }]);
    var county = (city.counties && city.counties.length) ? U.pick(city.counties) : city.name;
    s.workLoc = { prov: prov.name, city: city.name, county: county };
    return G.workLocOf(s);
  };

  /* v22 职务决定党内身份下限（中共）：县长自动县委副书记（常委）、县委书记自动书记、
     市委书记自动省委委员（身份记书记档）、省委书记/省长/部长自动中央委员、
     国务委员政治局委员、总理政治局常委、总书记为终点。民主党派按其机关职务映射。 */
  G.partyIdentityFloor = function (s) {
    if (!s || !isPartyMember(s)) return -1;
    var pi = s.partyInfo, job = s.job;
    var floor = pi.role === '党支部书记' ? 0 : -1;
    if (!job || job.special !== 'civil' || typeof job.posI !== 'number' || job.posI < 0) return floor;
    var posI = job.posI, type = job.orgType || 'gov', lv = job.orgLevel || 2;
    var leading = G.civilIsLeadingPost ? G.civilIsLeadingPost(job) : false;
    if (pi.party !== 'ccp') {
      /* 民主党派成员在任何机关任领导职务都同步党派内身份，不再长期 partyPos=-1；
         民主党派机关职务映射更高一档 */
      if (type === 'democratic') return Math.max(floor, posI >= 7 ? 6 : posI >= 5 ? 3 : posI >= 4 ? 2 : posI >= 2 ? 1 : posI >= 0 ? 0 : floor);
      return Math.max(floor, posI >= 7 ? 3 : posI >= 5 ? 2 : posI >= 3 ? 1 : posI >= 1 ? 0 : floor);
    }
    if (posI >= 9) return type === 'party' ? 9 : (type === 'gov' || type === 'npc' || type === 'cppcc') ? 8 : 7;
    if (posI >= 8) return type === 'party' ? 8 : 7;
    if (posI >= 7) return 6; /* 省部正自动中央委员 */
    if (posI === 6) return type === 'party' ? 2 : 1; /* 省委副书记/常委分工；副省长省政府党组成员 */
    if (posI === 5) return type === 'party' ? 3 : 2; /* 市委书记；市长兼市委副书记 */
    if (posI === 4) return type === 'party' ? 2 : 1;
    if (posI === 3) return type === 'party' ? 3 : (leading ? 2 : 1); /* 县委书记；县长兼县委副书记 */
    if (posI === 2) return type === 'party' ? 2 : 1;
    if (posI === 1) return type === 'party' ? 3 : (leading ? 1 : 0); /* 乡镇党委书记；镇长兼党委副书记 */
    if (posI === 0) return leading || type === 'party' ? 1 : 0;
    return floor;
  };
  /* 党内身份同步：只升不降；logIt 时记录中央委员以上身份获得 */
  G.syncPartyIdentity = function (s, logIt) {
    if (!s || !s.partyInfo || !isPartyMember(s)) return;
    var pi = s.partyInfo;
    if (typeof pi.partyPos !== 'number') pi.partyPos = -1;
    var floor = G.partyIdentityFloor(s);
    if (floor > pi.partyPos) {
      var old = pi.partyPos;
      pi.partyPos = floor;
      pi.regionSince = s.date ? s.date.y : pi.regionSince;
      var def = G.PARTY_POSITIONS[floor];
      if (def) pi.regionTitle = def.title;
      if (floor >= 9) s.politics && (s.politics.leaders[pi.party] = s.name);
      if (logIt && def && floor >= 4) {
        addLog(s, 'edu', '【党内身份】你当选/增补为' + def.title + '（' + def.how + '）。', true);
        if (G.toast) G.toast('党内身份：' + def.title, 'good');
      } else if (logIt && def && old < 2 && floor >= 2) {
        addLog(s, 'edu', '【党内身份】你进入党委常委会班子，任' + def.title + '。', true);
      }
    }
    if (pi.partyPos >= 4 && (pi.delegateLevel == null || pi.delegateLevel < 3)) pi.delegateLevel = 3;
    pi.delegate = typeof pi.delegateLevel === 'number' && pi.delegateLevel >= 0; /* v22修复:县代表level=0不能被||吞掉 */
    /* 总书记/中央主席与现职对齐：当选后职务同步为党中央最高职务，不再党内身份与职务脱钩 */
    if (pi.partyPos >= 9 && s.job && s.job.special === 'civil' && !s.flags.retired) {
      var isCcp = pi.party === 'ccp';
      var topTitle = isCcp ? '中共中央总书记' : ((G.partyByKey(pi.party) || {}).short || '') + '中央主席';
      if (s.job.posTitle !== topTitle) {
        s.job.orgType = isCcp ? 'party' : 'democratic';
        s.job.orgLevel = 5;
        s.job.org = isCcp ? '中共中央' : ((G.partyByKey(pi.party) || {}).n || '民主党派中央');
        s.job.posI = Math.max(s.job.posI || 0, 9);
        s.job.posMonths = s.job.posMonths || 0;
        s.job.concurrent = [];
        refreshCivilJob(s.job);
        s.job.posTitle = topTitle;
        s.job.rankName = topTitle;
        if (logIt) addLog(s, 'work', '你当选' + topTitle + '，职务同步调整为' + s.job.org + '·' + topTitle + '，党内身份与职务一致。', true);
      }
      if (s.politics) s.politics.leaders[pi.party] = s.name;
    }
  };
  G.partyPosTitle = function (s, idx) {
    var pi = s && s.partyInfo;
    if (idx == null) idx = pi ? pi.partyPos : -1;
    if (typeof idx !== 'number' || idx < 0 || !G.PARTY_POSITIONS[idx]) return pi && isPartyMember(s) ? '普通党员' : '—';
    if (pi && pi.party !== 'ccp') {
      return ['基层支部主委', '市委会委员', '市委会常委', '市委会主委', '全国代表大会代表', '中央候补委员', '中央委员', '中央副主席', '中央副主席', '中央主席'][idx] || G.PARTY_POSITIONS[idx].title;
    }
    return G.PARTY_POSITIONS[idx].title;
  };

  /* 政策发布挂主官职务：乡镇/县/市/省主官在本辖区发布，总书记/总理/常委全国；
     无主官职务的党员（含仅代表身份）不能发布政策。 */
  G.policyScopeOf = function (s) {
    if (!s || !isPartyMember(s)) return null;
    var pi = s.partyInfo, job = s.job, wl = G.workLocOf(s);
    if (pi.party === 'ccp' && pi.partyPos >= 8) return { scope: '全国', level: 5, title: G.partyPosTitle(s) };
    if (!job || job.special !== 'civil' || typeof job.posI !== 'number') return null;
    var posI = job.posI, lv = job.orgLevel || 2, type = job.orgType || 'gov';
    if (type === 'democratic' && posI >= 4) {
      return { scope: lv >= 5 ? '全国' : lv === 4 ? (wl ? wl.prov : '本省') : (wl ? wl.city : '本市'), level: lv, title: job.posTitle || '民主党派主委' };
    }
    if (pi.party !== 'ccp') return null;
    var leading = G.civilIsLeadingPost ? G.civilIsLeadingPost(job) : false;
    if (!leading) return null;
    if (lv === 1 && posI >= 1) return { scope: wl ? wl.county : '本乡镇', level: 1, title: job.posTitle };
    if (lv === 2 && posI >= 3) return { scope: wl ? wl.county : '本县', level: 2, title: job.posTitle };
    if (lv === 3 && posI >= 5) return { scope: wl ? wl.city : '本市', level: 3, title: job.posTitle };
    if (lv === 4 && posI >= 7) return { scope: wl ? wl.prov : '本省', level: 4, title: job.posTitle };
    if (lv === 5 && posI >= 8) return { scope: '全国', level: 5, title: job.posTitle };
    return null;
  };

  /* 代表竞选地区：按工作地逐级（县→市→省→全国工作地代表团），不再按户籍地 */
  G.partyRegionChoices = function (s, level) {
    if (!s) return [];
    var wl = G.workLocOf(s);
    if (!wl) return [];
    function regPath(parts) {
      var seen = {}, arr = [];
      parts.forEach(function (p) { if (p && !seen[p]) { seen[p] = 1; arr.push(p); } });
      return arr.join(' · ');
    }
    function base(lv, name, path) {
      return { level: lv, regionLevel: lv, levelName: (G.PARTY_DELEGATE_LEVELS[lv] || {}).n || '', name: name, path: path,
        prov: wl.prov, city: wl.city, county: wl.county, town: '', workLoc: wl.path };
    }
    if (level <= 0) return [base(0, wl.county, regPath([wl.prov, wl.city, wl.county]))];
    if (level === 1) return [base(1, wl.city, regPath([wl.prov, wl.city]))];
    if (level === 2) return [base(2, wl.prov, wl.prov)];
    return [{ level: 3, regionLevel: 4, levelName: '全国党代会代表', name: '全国', path: '全国（' + wl.prov + '工作地代表团）',
      prov: wl.prov, city: wl.city, county: wl.county, town: '', workLoc: wl.path }];
  };

  /* 下一竞选目标：先逐级当选党代会代表（工作地），全国代表后逐级中央候补委员→
     政治局委员→常委→总书记（中央委员随省部正自动获得，不单独竞选） */
  G.partyElectionCheck = function (s) {
    s = s || G.state;
    if (!s) return { ok: false, reason: '无游戏状态' };
    if (!isPartyMember(s)) return { ok: false, reason: '只有正式党派成员才能参加党内选举；请先加入党派（青年团成员年满18后可申请）。' };
    var pi = s.partyInfo;
    if (G.syncPartyIdentity) G.syncPartyIdentity(s, false);
    var unmet = [], pos = null, kind = '', nextIdx = -1, delegateLevel = -1;
    var jobPosI = (s.job && s.job.special === 'civil' && typeof s.job.posI === 'number') ? s.job.posI : -1;
    if (pi.party === 'ccp' && pi.partyPos >= 9) {
      return { ok: false, done: true, reason: '你已担任中共中央总书记，到达党内职务最高峰。' };
    }
    if (pi.party === 'ccp' && pi.partyPos >= 4) {
      kind = 'central';
      nextIdx = pi.partyPos === 4 ? 5 : pi.partyPos === 5 ? 7 : pi.partyPos + 1;
      if (nextIdx === 7 && jobPosI < 7) unmet.push('政治局委员须先任省部正职并当选中央委员（当前职务层次不足）');
      pos = G.PARTY_POSITIONS[nextIdx];
      if (pos.needPosI != null && jobPosI < pos.needPosI) unmet.push('须任' + G.CIVIL_POSITIONS[pos.needPosI].n + '以上领导职务（当前' + (jobPosI >= 0 ? G.CIVIL_POSITIONS[jobPosI].n : '无领导职务') + '）');
      if (nextIdx >= 8 && !(s.job && (s.job.orgType === 'party' || s.job.orgType === 'gov'))) unmet.push('政治局常委/总书记须在党委或政府系统任职');
      var serve = partyServeYears(s);
      if (pos.serveYears && serve < pos.serveYears) unmet.push('上一党内身份需满' + pos.serveYears + '年（已满 ' + serve + ' 年）');
    } else {
      kind = 'delegate';
      delegateLevel = (typeof pi.delegateLevel === 'number' ? pi.delegateLevel : -1) + 1;
      if (delegateLevel > 3) return { ok: false, done: true, reason: '你已当选全国代表大会代表。' };
      pos = G.PARTY_DELEGATE_LEVELS[delegateLevel];
      nextIdx = delegateLevel;
    }
    if (s.age < pos.ageMin) unmet.push('年龄需满' + pos.ageMin + '岁（当前' + s.age + '岁）');
    if (partySupportOf(s) < pos.needSupport) unmet.push('所属党派支持需≥' + pos.needSupport + '（当前' + Math.round(partySupportOf(s)) + '）');
    if ((s.st.rep || 0) < pos.needRep) unmet.push('声誉需≥' + pos.needRep + '（当前' + Math.round(s.st.rep || 0) + '）');
    return { ok: !unmet.length, kind: kind, nextIdx: nextIdx, delegateLevel: delegateLevel, pos: pos, unmet: unmet };
  };

  function partyElectionChance(s, pos) {
    var p = pos.baseWin + Math.max(0, s.st.rep || 0) / 320 + (s.attrs.eq || 0) / 420 + partySupportOf(s) / 420 +
      (s.partyInfo.activities || 0) * 0.015 + (s.partyInfo.branchScore || 0) / 400 + (s.attrs.cha || 0) / 600;
    return U.clamp(p, 0.05, 0.88);
  }

  G.runPartyElection = function (s) {
    s = s || G.state;
    if (!s) return;
    var chk = G.partyElectionCheck(s);
    if (!chk.ok) {
      if (chk.done) { if (G.toast) G.toast(chk.reason); return; }
      s.pending = {
        kind: 'choice', cancellable: true, cancelLabel: '取消竞选', eyebrow: '党 内 选 举', title: chk.pos ? ('暂不符合：' + chk.pos.n) : '暂不符合竞选条件',
        desc: (chk.reason ? chk.reason : ('目标：' + chk.pos.title + '\n未满足条件：' + chk.unmet.join('；'))) +
          '\n提升途径：参加支部活动、争取所属党派支持、积累声誉与支部贡献。党代会代表按工作地逐级选举（县→市→省→全国）；党委委员/常委/书记与中央委员随领导职务自动获得。',
        options: [{ t: '知道了', d: '继续积累资历', back: true }]
      };
      return;
    }
    var choices = chk.kind === 'delegate' ? G.partyRegionChoices(s, chk.delegateLevel)
      : [{ name: '全国', path: '全国（中央全会/全国党代会选举）', prov: '', city: '', county: '' }];
    var p = partyElectionChance(s, chk.pos);
    var opts = choices.map(function (reg) {
      return { t: reg.name, d: '选举单位：' + reg.path + ' ｜ 预计胜率约 ' + Math.round(p * 100) + '%', note: chk.pos.n, reg: reg };
    });
    opts.push({ t: '← 暂不竞选', d: '继续积累支持度与资历', back: true });
    var wl = G.workLocOf(s), hk = G.partyHukou(s);
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消竞选', eyebrow: '党 内 选 举', title: '竞选' + chk.pos.n,
      desc: '目标：' + chk.pos.title + (chk.pos.how ? '（' + chk.pos.how + '）' : '（按工作地选举）') +
        '\n你的党派：' + partyNameOf(s) + ' ｜ 所属党派支持：' + Math.round(partySupportOf(s)) + '/100 ｜ 当前党内身份：' + G.partyPosTitle(s) +
        '。\n工作地：' + (wl ? wl.path : '—') + '（户籍地：' + (hk ? hk.path : '—') + '）。党代会代表按工作地选举，主官异地交流任职。',
      options: opts,
      onPick: function (i, opt) { if (opt.back) return; attemptPartyElection(s, chk, opt.reg); }
    };
  };

  function attemptPartyElection(s, chk, reg) {
    if (s.flags.partyElectionYear === s.date.y) { if (G.toast) G.toast('今年已经参加过党内选举了，明年再试。'); return; }
    var now = G.partyElectionCheck(s);
    if (!now.ok || now.kind !== chk.kind || now.nextIdx !== chk.nextIdx) { if (G.toast) G.toast(now.reason || ('暂不符合条件：' + now.unmet.join('、')), 'bad'); return; }
    s.flags.partyElectionYear = s.date.y;
    var pos = now.pos, p = partyElectionChance(s, pos);
    var pi = s.partyInfo, pp = G.partyByKey(pi.party);
    if (U.chance(p)) {
      pi.region = reg; pi.regionYears = 0; pi.regionSince = s.date.y;
      pi.regionHistory = pi.regionHistory || [];
      var gain = 6;
      if (now.kind === 'delegate') {
        pi.delegateLevel = now.delegateLevel; pi.delegate = true;
        if (now.delegateLevel >= 3 && pi.party === 'ccp') pi.partyPos = Math.max(pi.partyPos, 4);
        if (pi.party !== 'ccp') pi.partyPos = Math.max(pi.partyPos, [0, 1, 2, 4][now.delegateLevel] || 0); /* 民主党派代表逐级同步党内身份 */
        pi.regionTitle = pos.title;
        pi.regionHistory.push({ year: s.date.y, pos: pi.partyPos, title: pos.title, region: reg.path });
        gain = 4 + now.delegateLevel * 3;
        addLog(s, 'edu', '在' + reg.path + '党代会上，你当选为' + pos.title + '（按工作地选举），可作为代表参加政策投票。', true);
        if (G.toast) G.toast('当选' + pos.n + '！', 'good');
      } else {
        pi.partyPos = now.nextIdx; pi.delegateLevel = 3; pi.delegate = true; pi.regionTitle = pos.title;
        if (G.syncPartyIdentity) G.syncPartyIdentity(s, false); /* 总书记当选即同步职务 */
        pi.regionHistory.push({ year: s.date.y, pos: now.nextIdx, title: pos.title, region: reg.path });
        gain = 4 + now.nextIdx * 2;
        if (pos.isLeader) s.politics.leaders[pi.party] = s.name;
        addLog(s, 'edu', '【党内身份】你当选为' + pos.title + '（' + pos.how + '），成为' + (pp ? pp.n : '本党') + '核心领导层一员。', true);
        if (G.toast) G.toast('当选' + pos.n + '！', 'good');
      }
      pi.support = U.clamp(partySupportOf(s) + gain, 0, 100);
      s.st.rep = U.clamp((s.st.rep || 0) + 4 + gain / 2, -50, 100);
      s.honors.push({ name: (pp ? pp.short : '') + pos.title, year: s.date.y, age: s.age });
      s.politics.history.push({ year: s.date.y, party: pi.party, change: gain, text: s.name + '当选' + pos.title + '，所属党派支持度上升 ' + gain + ' 点' });
    } else {
      pi.support = U.clamp(partySupportOf(s) + 1, 0, 100);
      addLog(s, 'edu', '你参加了' + pos.n + '选举，但票数不敌对手，未能当选。');
      if (G.toast) G.toast('竞选未成功，继续积累支持', 'bad');
    }
  }

  /* ---------- 政策效果与年度自动发布 ---------- */
  function estimatePolicyQuality(s, ag, pos) {
    var q = ag.base + Math.round((s.attrs.int - 40) / 4 + (s.attrs.eq - 40) / 5 + (s.attrs.mor - 40) / 8 + (partySupportOf(s) - 30) / 12 + (pos ? (pos.isLeader ? 8 : pos.regionLevel * 1.5) : 0));
    return U.clamp(Math.round(q), 0, 100);
  }

  function applyPolicyRecord(s, partyKey, ag, opt) {
    opt = opt || {};
    var pol = s.politics, p = G.partyByKey(partyKey);
    var q = typeof opt.quality === 'number' ? U.clamp(Math.round(opt.quality), 0, 100) :
      Math.round(U.clamp(ag.base + U.rand(-ag.risk, ag.risk) + ((pol.cred[partyKey] || 60) - 55) * 0.08 + (pol.approval[partyKey] || 5) * 0.04, 0, 100));
    var good = q >= G.POLITICS.policyGood, bad = q <= G.POLITICS.policyBad;
    var dsat = 0, dcred = 0, dapp = 0, dpow = 0;
    if (q >= 68) { dsat = U.int(1, 3); dcred = U.int(1, 3); dapp = U.int(1, 3); dpow = 1; }
    else if (good) { dsat = U.int(0, 1); dcred = U.int(0, 1); dapp = U.int(0, 2); }
    else if (bad) { dsat = -U.int(2, 5); dcred = -U.int(3, 6); dapp = -U.int(2, 4); dpow = -U.int(0, 2); }
    pol.satisfaction = U.clamp(pol.satisfaction + dsat, 0, 100);
    pol.cred[partyKey] = U.clamp((pol.cred[partyKey] || 60) + dcred, 0, 100);
    pol.approval[partyKey] = U.clamp((pol.approval[partyKey] || 4) + dapp, 0, 100);
    pol.powers[partyKey] = U.clamp((pol.powers[partyKey] || 4) + dpow, 0, 100);
    var rec = {
      id: pol.nextPolicyId++, year: opt.year || s.date.y, party: partyKey, policyKey: ag.k,
      title: ag.n, area: ag.area, quality: q, good: good, bad: bad,
      region: opt.region || '全国', byPlayer: !!opt.byPlayer,
      effect: { sat: dsat, cred: dcred, approval: dapp, power: dpow }
    };
    pol.policies.push(rec);
    if (pol.policies.length > 100) pol.policies.shift();
    pol.lastPolicyYear[partyKey] = rec.year;
    var short = p ? p.short : '党派';
    var tail = good ? '群众反响良好，满意度与公信力上升。' : bad ? '政策落实不佳，群众不满，满意度与公信力下降。' : '社会反响较为平淡。';
    if (!opt.quietLog && (rec.byPlayer || bad || (partyKey === pol.ruling && s.date.y % 3 === 0))) {
      addLog(s, 'event', (rec.byPlayer ? '你代表' + short : short) + '在' + rec.region + '发布政策「' + ag.n + '」（质量 ' + q + ' 分）：' + tail, !!rec.byPlayer);
    }
    return rec;
  }

  function yearlyAutoPolicies(s) {
    var pol = s.politics;
    /* 降频:执政党每年发布,其他党派每三年轮换发布一次,不再九党同年刷屏;
       玩家本人有发布资格时,本党当年留给玩家亲自发布,不被自动政策占满 */
    var playerParty = (isPartyMember(s) && G.policyScopeOf && G.policyScopeOf(s)) ? s.partyInfo.party : null;
    G.PARTIES.forEach(function (p, idx) {
      if (pol.lastPolicyYear[p.k] === s.date.y) return;
      if (p.k === playerParty) return;
      if (p.k !== pol.ruling && (idx + s.date.y) % 3 !== 0) return;
      var ag = U.pick(G.POLICY_AGENDA);
      var q = ag.base + U.rand(-ag.risk, ag.risk) + ((pol.cred[p.k] || 60) - 55) * 0.08 + (pol.approval[p.k] || 5) * 0.04;
      if (pol.leaders[p.k] === s.name) q += 4;
      applyPolicyRecord(s, p.k, ag, { year: s.date.y, region: '全国', quality: U.clamp(q, 0, 100), byPlayer: false });
    });
  }

  G.yearlyAutoPolicies = yearlyAutoPolicies;

  G.publishPolicy = function (s) {
    s = s || G.state;
    if (!s) return;
    if (!isPartyMember(s)) { if (G.toast) G.toast('只有正式党派成员才能发布政策。', 'bad'); return; }
    if (s.age < 18) { if (G.toast) G.toast('年满18岁后才能发布政策。', 'bad'); return; }
    var pi = s.partyInfo, pol = s.politics;
    var ps = G.policyScopeOf(s);
    if (!ps) {
      if (G.toast) G.toast('政策发布须任主官职务（乡镇/县/市/省党委书记或行政首长），代表身份不能发布政策。', 'bad');
      addLog(s, 'edu', '你想发布政策，但现任职务不是主官（党委书记/行政首长），无权以辖区名义发布政策。党代会代表可参加政策投票。');
      return;
    }
    if (pol.lastPolicyYear[pi.party] === s.date.y) { if (G.toast) G.toast('本党今年已经发布过政策了，明年再发布。'); return; }
    var pos = { title: ps.title, regionLevel: ps.level, isLeader: pi.partyPos >= 8 };
    var scope = ps.scope;
    var opts = G.POLICY_AGENDA.map(function (ag) {
      var est = estimatePolicyQuality(s, ag, pos);
      return {
        t: ag.n + '（' + ag.area + '）',
        d: ag.desc + ' ｜ 预计质量约 ' + est + ' 分 · 执行偏差±' + ag.risk + (ag.base < 45 ? ' ｜ 低质量政策易引发群众不满' : ''),
        note: ag.base >= 58 ? '民生务实' : (ag.base <= 42 ? '高风险' : '一般'),
        policyKey: ag.k
      };
    });
    opts.push({ t: '← 暂不发布', d: '交由本党按惯例在年内自动发布', back: true });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消发布', eyebrow: '发 布 政 策', title: '以' + G.partyByKey(pi.party).short + '名义在「' + scope + '」发布政策',
      desc: '你当前主官职务：' + pos.title + '（管辖范围：' + scope + '，工作地辖区）。政策质量取决于你的智力、情商、品德、所属党派支持和职务层级；好政策会提升群众满意度与党派公信力，差政策会让群众不满、拖累公信力。本党每年必须持续发布政策，你亲自发布后本党当年不再自动发布。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.back) return;
        var ag = G.policyByKey(opt.policyKey);
        if (!ag) return;
        if (s.politics.lastPolicyYear[pi.party] === s.date.y) { if (G.toast) G.toast('本党今年已经发布过政策了。'); return; }
        var q = estimatePolicyQuality(s, ag, pos) + Math.round(U.rand(-ag.risk, ag.risk));
        q = U.clamp(q, 0, 100);
        var rec = applyPolicyRecord(s, pi.party, ag, { year: s.date.y, region: scope, quality: q, byPlayer: true });
        if (rec.good) s.st.rep = U.clamp((s.st.rep || 0) + 1, -50, 100);
        else if (rec.bad) s.st.rep = U.clamp((s.st.rep || 0) - 1, -50, 100);
        if (G.toast) G.toast('政策已发布：质量 ' + q + ' 分' + (rec.bad ? '，群众不满！' : rec.good ? '，广受好评' : ''), rec.bad ? 'bad' : 'good');
        checkRulingElection(s, '政策效果影响公信力');
      }
    };
  };

  /* ---------- 地区代表政策投票 ---------- */
  G.partyVote = function (s) {
    s = s || G.state;
    if (!s) return;
    var pi = s.partyInfo;
    if (!isPartyMember(s)) { if (G.toast) G.toast('只有正式党派成员才能参加政策投票。', 'bad'); return; }
    if (!pi.delegate) { if (G.toast) G.toast('需先当选党代会代表（按工作地逐级选举）后才能参加政策投票。', 'bad'); return; }
    var pol = s.politics;
    if (pol.lastVoteYear === s.date.y) { if (G.toast) G.toast('今年已经参加过政策投票了。'); return; }
    var others = G.PARTIES.filter(function (p) { return p.k !== pi.party; });
    var sponsor = U.pick(others);
    var ag = U.pick(G.POLICY_AGENDA);
    var q = Math.round(U.clamp(ag.base + U.rand(-ag.risk, ag.risk) + ((pol.cred[sponsor.k] || 60) - 55) * 0.08 + (pol.approval[sponsor.k] || 4) * 0.04, 0, 100));
    var pos = { title: (pi.delegateLevel >= 0 ? G.PARTY_DELEGATE_LEVELS[pi.delegateLevel].title : G.partyPosTitle(s)) };
    var judge = q >= G.POLITICS.policyGood ? '较受群众欢迎' : (q <= G.POLITICS.policyBad ? '质量堪忧，可能引发群众不满' : '效果一般');
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消投票', eyebrow: '政 策 投 票', title: sponsor.short + '提出「' + ag.n + '」',
      desc: '提案党：' + sponsor.n + ' ｜ 覆盖地区：全国 ｜ 预估质量：' + q + ' 分（' + judge + '）。你作为' + (pos ? pos.title : '地区代表') + '可参加政策投票，请选择立场：',
      options: [
        { t: '赞成', d: '支持该政策落地', vote: 'yes' },
        { t: '反对', d: '阻止或修正该政策', vote: 'no' },
        { t: '弃权', d: '不表态', vote: 'abstain' }
      ],
      onPick: function (i, opt) { if (opt.vote) executePartyVote(s, pi, sponsor, ag, q, opt.vote); }
    };
  };

  function executePartyVote(s, pi, sponsor, ag, q, vote) {
    var pol = s.politics;
    pol.lastVoteYear = s.date.y;
    var ownKey = pi.party, ownP = G.partyByKey(ownKey);
    var good = q >= G.POLITICS.policyGood, bad = q <= G.POLITICS.policyBad;
    var influence = U.clamp(0.25 + (s.st.rep || 0) / 160 + partySupportOf(s) / 220 + ((pi.partyPos || 0) * 0.04) + (pol.powers[ownKey] || 0) / 300 + s.attrs.eq / 600, 0.15, 0.92);
    var text = '';
    if (vote === 'yes') {
      var passYes = U.chance(U.clamp(0.4 + influence, 0.2, 0.95));
      if (passYes) {
        if (good) { pol.satisfaction = U.clamp(pol.satisfaction + 2, 0, 100); pol.cred[sponsor.k] = U.clamp((pol.cred[sponsor.k] || 60) + 1, 0, 100); pol.approval[sponsor.k] = U.clamp((pol.approval[sponsor.k] || 4) + 2, 0, 100); pol.approval[ownKey] = U.clamp((pol.approval[ownKey] || 4) + 1, 0, 100); s.st.rep = U.clamp((s.st.rep || 0) + 1, -50, 100);
          text = '你投赞成票，惠民政策顺利通过，群众满意度上升，你的履职获得认可。'; }
        else if (bad) { pol.satisfaction = U.clamp(pol.satisfaction - 2, 0, 100); pol.cred[sponsor.k] = U.clamp((pol.cred[sponsor.k] || 60) - 2, 0, 100); pol.approval[sponsor.k] = U.clamp((pol.approval[sponsor.k] || 4) - 2, 0, 100); pol.approval[ownKey] = U.clamp((pol.approval[ownKey] || 4) - 1, 0, 100); s.st.rep = U.clamp((s.st.rep || 0) - 1, -50, 100);
          text = '你投赞成票，争议政策强行通过，群众十分不满，也连累你所在党派的民意。'; }
        else { text = '你投赞成票，政策获得通过，社会反响一般。'; }
      } else { text = '你投赞成票，但票数不足，政策未获通过。'; }
    } else if (vote === 'no') {
      if (bad) {
        var stopBad = influence >= 0.38 && U.chance(U.clamp(influence + 0.15, 0.2, 0.9));
        if (stopBad) { pol.satisfaction = U.clamp(pol.satisfaction + 2, 0, 100); pol.cred[sponsor.k] = U.clamp((pol.cred[sponsor.k] || 60) - 1, 0, 100); pol.approval[ownKey] = U.clamp((pol.approval[ownKey] || 4) + 2, 0, 100); s.st.rep = U.clamp((s.st.rep || 0) + 2, -50, 100);
          text = '你投反对票并联合其他代表否决了争议政策，群众点赞，你所在党派支持度上升。'; }
        else { pol.satisfaction = U.clamp(pol.satisfaction - 1, 0, 100); pol.cred[sponsor.k] = U.clamp((pol.cred[sponsor.k] || 60) - 2, 0, 100); pol.approval[sponsor.k] = U.clamp((pol.approval[sponsor.k] || 4) - 1, 0, 100); pol.approval[ownKey] = U.clamp((pol.approval[ownKey] || 4) + 1, 0, 100); s.st.rep = U.clamp((s.st.rep || 0) + 1, -50, 100);
          text = '你投反对票但未能阻止争议政策通过，群众不满，不过你的反对立场得到部分选民认可。'; }
      } else if (good) {
        var passGood = U.chance(U.clamp(0.55 + influence, 0.3, 0.95));
        if (passGood) { pol.satisfaction = U.clamp(pol.satisfaction + 1, 0, 100); pol.approval[ownKey] = U.clamp((pol.approval[ownKey] || 4) - 1, 0, 100); s.st.rep = U.clamp((s.st.rep || 0) - 1, -50, 100);
          text = '你投反对票，但惠民政策仍获通过，选民对你的立场感到失望。'; }
        else { pol.cred[sponsor.k] = U.clamp((pol.cred[sponsor.k] || 60) - 1, 0, 100); text = '你投反对票，惠民政策意外搁浅，部分群众表示遗憾。'; }
      } else { text = '你投反对票，政策最终通过，社会反响平淡。'; }
    } else { text = '你投弃权票，未对结果产生明显影响。'; }
    pol.votes = pol.votes || [];
    pol.votes.push({ year: s.date.y, sponsor: sponsor.k, policy: ag.n, quality: q, vote: vote, result: text });
    pol.history.push({ year: s.date.y, party: ownKey, change: 0, text: s.name + '作为地区代表，对' + sponsor.short + '「' + ag.n + '」投' + (vote === 'yes' ? '赞成' : vote === 'no' ? '反对' : '弃权') + '票：' + text });
    addLog(s, 'edu', '【政策投票】' + sponsor.short + '提出「' + ag.n + '」（质量 ' + q + ' 分），你投' + (vote === 'yes' ? '赞成' : vote === 'no' ? '反对' : '弃权') + '票。' + text, true);
    if (G.toast) G.toast('已投票：' + (vote === 'yes' ? '赞成' : vote === 'no' ? '反对' : '弃权'), 'good');
    checkRulingElection(s, '政策投票与民意变化');
  }

  /* ---------- 执政党选举：公信力过低时群众投票改选 ---------- */
  function partyElectionScore(s, k, pol) {
    var cred = pol.cred[k] != null ? pol.cred[k] : 60;
    var app = pol.approval[k] != null ? pol.approval[k] : 4;
    var pw = pol.powers[k] || 0;
    var score = cred * 0.52 + app * 0.48 + pw * 0.18;
    if (isPartyMember(s) && s.partyInfo.party === k) score += partySupportOf(s) * 0.06 + ((s.partyInfo.partyPos || -1) >= 0 ? 3 : 0);
    if (pol.leaders && pol.leaders[k] === s.name) score += 5;
    /* 执政党公信力跌破门槛时，选民信任崩塌，连任支持大幅缩水，给其他党派改选机会 */
    if (k === (pol.ruling || 'ccp') && cred < G.POLITICS.credElectionThreshold) {
      score *= 0.55 + (cred / G.POLITICS.credElectionThreshold) * 0.2;
    }
    return U.clamp(score, 0, 100);
  }

  function holdNationalElection(s, reason) {
    var pol = s.politics;
    var prev = pol.ruling || 'ccp';
    var ranked = G.PARTIES.map(function (p) {
      return { k: p.k, n: p.n, short: p.short, score: Math.round(partyElectionScore(s, p.k, pol) * 10) / 10 };
    }).sort(function (a, b) { return b.score - a.score; });
    var winner = ranked[0];
    pol.ruling = winner.k;
    pol.lastElectionYear = s.date.y;
    pol.elections.push({
      year: s.date.y, reason: reason || '定期大选', before: prev, after: winner.k,
      winnerName: winner.n, scores: ranked.slice(0, 4)
    });
    if (pol.elections.length > 20) pol.elections.shift();
    var prevP = G.partyByKey(prev), winP = G.partyByKey(winner.k);
    var text = '【执政党选举】' + (reason || '定期大选') + '，群众投票结果：' + winner.short + '以 ' + winner.score + ' 分领先' +
      (winner.k !== prev ? '，取代' + (prevP ? prevP.short : prev) + '成为新的执政党！' : '，' + (prevP ? prevP.short : prev) + '保住执政地位。');
    if (winner.k !== prev) pol.cred[winner.k] = U.clamp((pol.cred[winner.k] || 60) + 3, 0, 100);
    pol.history.push({ year: s.date.y, party: winner.k, change: 0, text: text });
    addLog(s, 'event', text, true);
    if (pol.leaders && pol.leaders[winner.k] === s.name) addLog(s, 'event', '你作为' + winP.short + '的党内领导人，带领本党赢得执政地位，政治声望大增。', true);
    if (G.toast) G.toast(winner.short + (winner.k !== prev ? '成为新的执政党' : '继续执政'), winner.k !== prev ? 'good' : '');
    return winner;
  }
  G.holdNationalElection = holdNationalElection;

  function checkRulingElection(s, reason) {
    if (!s || !s.politics) return false;
    var pol = s.politics, y = s.date ? s.date.y : 0;
    var ruling = pol.ruling || 'ccp';
    var cred = pol.cred[ruling] != null ? pol.cred[ruling] : 60;
    var last = pol.lastElectionYear != null ? pol.lastElectionYear : y;
    if (cred < G.POLITICS.credElectionThreshold && (y - last) >= 2) {
      holdNationalElection(s, reason || ('执政党公信力跌至 ' + Math.round(cred) + '（低于改选门槛 ' + G.POLITICS.credElectionThreshold + '），群众要求提前改选'));
      return true;
    }
    if (y - last >= G.POLITICS.regularElectionYears) {
      holdNationalElection(s, '五年一度全国大选');
      return true;
    }
    return false;
  }
  G.checkRulingElection = checkRulingElection;

  /* ==========================================================
     婚外情 / 出轨与净身出户
     ========================================================== */
  G.openAffair = function (s) {
    s = s || G.state;
    if (!s || !s.marriage) { if (G.toast) G.toast('还没有结婚，无法触发婚外情。'); return; }
    if (s.affair) { if (G.toast) G.toast('你已经在婚外情中，先结束当前关系。'); return; }
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '婚 外 情', title: '越过那条线？',
      desc: '婚姻之外出现了一段暧昧。一旦被发现，出轨方将净身出户。',
      options: [
        { t: '与同事暧昧', d: '日常接触多，风险中等', risk: 0.45 },
        { t: '网络交友', d: '隐蔽性较高，但长久易暴露', risk: 0.30 },
        { t: '旧情复燃', d: '感情投入深，风险最高', risk: 0.70 },
        { t: '及时刹车', d: '守住底线，回归家庭', stop: true }
      ],
      onPick: function (i, opt) {
        if (opt.stop) {
          s.marriage.rel = U.clamp(s.marriage.rel + 5, 0, 100);
          addLog(s, 'family', '你最终克制住了自己，没有越过婚姻的底线。');
          return;
        }
        s.affair = { type: opt.t, startYear: s.date.y, months: 0, risk: opt.risk };
        s.st.stress = U.clamp(s.st.stress + 4, 0, 100);
        addLog(s, 'family', '你在婚姻之外开始了「' + opt.t + '」，心里既刺激又忐忑。', true);
      }
    };
  };

  G.endAffair = function (s) {
    s = s || G.state;
    if (!s || !s.affair) return;
    if (U.chance(0.12)) {
      addLog(s, 'family', '你试图结束婚外情，但对方不依不饶，事情还是传到了配偶耳中。', true);
      exposeAffair(s, true);
      return;
    }
    s.affair = null;
    addLog(s, 'family', '你给了对方一笔分手费，结束了这段婚外情，回归家庭。');
    s.st.money -= 5000;
  };

  function exposeAffair(s, playerCaught) {
    if (!s.marriage) { s.affair = null; return; }
    var spouseName = s.marriage.name;
    if (playerCaught) {
      /* 玩家出轨被发现：净身出户，全部夫妻共同财产归配偶 */
      s.st.money = 0;
      s.finance.houses = [];
      s.finance.cars = [];
      s.finance.stocks = {};
      trackLongestMarriage(s);
      trackPeak(s);
      ensureV4(s).divorces++;
      ensureV4(s).lastSpouseName = spouseName;
      recordMarriageEnd(s, spouseName, 'divorce');
      s.marriage = null;
      s.affair = null;
      s.st.stress = U.clamp(s.st.stress + 30, 0, 100);
      s.st.rep = U.clamp(s.st.rep - 10, -50, 100);
      s.flags.divorced = true;
      addLog(s, 'family', '你婚内出轨被' + spouseName + '发现！对方提出离婚并要求你净身出户。你失去了全部房产、车辆、股票与存款，婚姻结束。', true);
      if (G.toast) G.toast('出轨被发现，你净身出户！', 'bad');
    } else {
      /* 配偶出轨被发现：感情深厚时可能原谅一次，否则离婚且对方净身出户 */
      var v4e = ensureV4(s);
      if ((s.marriage.rel || 0) >= 55 && v4e.forgivenCheat < 1 && U.chance(0.40)) { /* v10 */
        v4e.forgivenCheat++;
        s.marriage.cheat = null;
        s.marriage.rel = U.clamp(s.marriage.rel - 26, 0, 100);
        s.st.stress = U.clamp(s.st.stress + 14, 0, 100);
        addLog(s, 'family', '你发现' + spouseName + '在外面有人。对方痛哭流涕、断绝了往来。看在多年感情的份上，你选择原谅这一次，但信任的裂痕需要很久才能愈合。', true);
        if (G.toast) G.toast('你原谅了配偶这一次，感情大受打击', 'bad');
        return;
      }
      trackLongestMarriage(s);
      trackPeak(s);
      v4e.divorces++;
      v4e.lastSpouseName = spouseName;
      recordMarriageEnd(s, spouseName, 'divorce');
      s.marriage = null;
      s.st.stress = U.clamp(s.st.stress + 12, 0, 100);
      s.flags.divorced = true;
      addLog(s, 'family', '你发现' + spouseName + '在外面有人。对方承认出轨并同意净身出户，家庭财产全部留给你。', true);
      if (G.toast) G.toast('配偶出轨被你发现，对方净身出户', 'good');
    }
  }
  G.exposeAffair = exposeAffair;

  /* ==========================================================
     遗产继承与继承税
     ========================================================== */
  G.inheritanceTax = function (estate) {
    estate = Math.max(0, Math.round(estate || 0));
    var tax = 0;
    var t1 = Math.min(estate, 1000000);
    tax += t1 * 0.10;
    if (estate > 1000000) tax += (Math.min(estate, 5000000) - 1000000) * 0.20;
    if (estate > 5000000) tax += (estate - 5000000) * 0.30;
    return Math.round(tax);
  };

  function inheritFromParent(s, who) {
    var p = s.fam && s.fam[who];
    if (!p || p.inherited) return;
    p.inherited = true;
    var other = who === 'father' ? s.fam.mother : s.fam.father;
    var otherAlive = !!(other && other.alive);
    if (typeof s.fam.estateLeft !== 'number') s.fam.estateLeft = Math.max(0, s.fam.wealth || 0);
    var sibN = (s.fam.siblings || []).length;
    var estate = Math.round(s.fam.estateLeft * (otherAlive ? 0.5 : 1) / (1 + sibN)); /* 批次5 遗产与兄弟姐妹均分 */
    if (estate <= 0) return;
    s.fam.estateLeft = Math.max(0, s.fam.estateLeft - estate);
    var tax = G.inheritanceTax(estate);
    var net = estate - tax;
    p.estate = estate; p.inheritTax = tax;
    s.st.money += net;
    addLog(s, 'family', (who === 'father' ? '父亲' : '母亲') + '去世，留下遗产约 ' + U.money(estate) + ' 元。你依法缴纳继承税 ' + U.money(tax) + ' 元（10%—30% 超额累进），实际继承 ' + U.money(net) + ' 元，已存入个人账户。', true);
  }
  G.inheritFromParent = inheritFromParent;

  /* 遗产份额归一化：不存在的受益人（无配偶/无子女）份额归剩余受益人，绝不蒸发；
     无遗嘱配偶与子女均分（第一顺序继承人），无子女配偶可全额继承（捐赠份额除外）。 */
  G.estateShares = function (prev) {
    var pv = ensureV4(prev);
    var nKids = (prev.children || []).length;
    var hasSpouse = !!prev.marriage;
    var spouse = 0, childrenTotal = 0, donate = 0, perChild = [], grandchildren = 0;
    var nGrand = (prev.children || []).reduce(function (a, c) { return a + ((c.adult && c.adult.kids) || 0); }, 0);
    if (pv.will) {
      spouse = Math.max(0, (pv.will.spouse || 0) / 100);
      childrenTotal = Math.max(0, (pv.will.children || 0) / 100);
      donate = Math.max(0, (pv.will.donate || 0) / 100);
      grandchildren = Math.max(0, (pv.will.grandchildren || 0) / 100);
      if (!nGrand && grandchildren > 0) { if (nKids) childrenTotal += grandchildren; else if (hasSpouse) spouse += grandchildren; else donate += grandchildren; grandchildren = 0; }
      if (!hasSpouse && spouse > 0) { if (nKids) childrenTotal += spouse; else donate += spouse; spouse = 0; }
      if (!nKids && childrenTotal > 0) { if (hasSpouse) spouse += childrenTotal; else donate += childrenTotal; childrenTotal = 0; }
      var total = spouse + childrenTotal + donate + grandchildren;
      if (total <= 0) { donate = 1; total = 1; }
      spouse /= total; childrenTotal /= total; donate /= total; grandchildren /= total;
      if (nKids) {
        if (pv.will.favoredIdx >= 0 && pv.will.favoredIdx < nKids && nKids > 1) {
          var fav = Math.min(childrenTotal, 0.50);
          var rest = (childrenTotal - fav) / (nKids - 1);
          for (var i = 0; i < nKids; i++) perChild.push(i === pv.will.favoredIdx ? fav : rest);
        } else {
          for (var j = 0; j < nKids; j++) perChild.push(childrenTotal / nKids);
        }
      }
    } else {
      var heirs = nKids + (hasSpouse ? 1 : 0);
      if (!heirs) donate = 1;
      else {
        spouse = hasSpouse ? 1 / heirs : 0;
        childrenTotal = nKids / heirs;
        for (var k = 0; k < nKids; k++) perChild.push(1 / heirs);
      }
    }
    return { spouse: spouse, childrenTotal: childrenTotal, donate: donate, grandchildren: grandchildren, perChild: perChild, hasSpouse: hasSpouse, nKids: nKids, nGrand: nGrand };
  };

  /* ==========================================================
     世代传承：继承子女继续游玩
     ========================================================== */
  G.nextGeneration = function (prev, idx) {
    prev = prev || G.state;
    if (!prev || !prev.children || !prev.children[idx]) return null;
    var c = prev.children[idx];
    var ns = G.newGame({
      gender: c.gender, name: c.name, birthYear: c.birthYear,
      province: prev.loc.prov, city: prev.loc.city, county: prev.loc.county,
      clsKey: prev.fam.clsKey, structKey: 'both', generation: (prev.generation || 1) + 1
    });
    ns.date = { y: prev.date.y, m: prev.date.m, d: prev.date.d };
    ns.age = Math.max(0, prev.date.y - c.birthYear);
    ns.generation = (prev.generation || 1) + 1;
    ns.ancestors = (prev.ancestors || []).concat([{
      name: prev.name, gender: prev.gender, age: prev.age, year: prev.date.y,
      job: prev.job ? prev.job.rankName : (prev.biz ? '经营' + prev.biz.typeName : (prev.flags.retired ? '退休' : '无')),
      estate: Math.max(0, G.netWorth(prev))
    }]);
    var fatherName = prev.gender === '男' ? prev.name : (prev.marriage ? prev.marriage.name : '不详');
    var motherName = prev.gender === '女' ? prev.name : (prev.marriage ? prev.marriage.name : '不详');
    ns.fam.father = { name: fatherName, job: prev.gender === '男' ? '已故（' + (prev.job ? prev.job.rankName : '一生操劳') + '）' : (prev.marriage ? prev.marriage.job : '不详'), alive: prev.gender !== '男', inherited: true };
    ns.fam.mother = { name: motherName, job: prev.gender === '女' ? '已故（' + (prev.job ? prev.job.rankName : '一生操劳') + '）' : (prev.marriage ? prev.marriage.job : '不详'), alive: prev.gender !== '女', inherited: true };
    ns.fam.clsKey = prev.fam.clsKey; ns.fam.clsName = prev.fam.clsName;
    ns.fam.structName = '继承家庭'; ns.fam.wealth = 0; ns.fam.income = 0; ns.fam.estateLeft = 0;
    ns.fam.siblings = []; ns.fam.missing = null;
    ns.fam.father.alive = prev.gender !== '男';
    ns.fam.mother.alive = prev.gender !== '女';
    /* 继承遗产并缴纳继承税：有遗嘱按遗嘱分配（捐赠/配偶份额不归子女），
       无遗嘱多子女均分；被选中的孩子只拿到自己那一份 */
    var estateAll = Math.max(0, G.netWorth(prev)); /* 含公司股权估值，带公司去世不蒸发 */
    var pv = ensureV4(prev);
    var nKids = Math.max(1, prev.children.length);
    var shares = G.estateShares(prev);
    var shareRatio = shares.perChild[idx] || 0;
    var estate = Math.round(estateAll * shareRatio);
    var tax = G.inheritanceTax(estate);
    var net = estate - tax;
    ns.st.money = net;
    ns.social = newSocial();
    ns.honors = [];
    /* 按子女年龄重建学业/人生阶段 */
    if (ns.age < 3) { ns.phase = 'infant'; ns.edu.level = '无'; ns.edu.degree = '无'; }
    else if (ns.age < 6) { ns.phase = 'preschool'; ns.edu.level = '幼儿园'; ns.edu.degree = '无'; }
    else if (ns.age < 12) {
      ns.phase = 'primary'; ns.edu.level = '小学'; ns.edu.degree = '小学';
      ns.edu.stageStart = ns.date.y - (ns.age - 6); ns.edu.tier = 1;
      ns.edu.school = G.makeSchoolName('primary', ns.loc.county, 1); ns.edu.stage = 'primary';
    } else if (ns.age < 15) {
      ns.phase = 'junior'; ns.edu.level = '初中'; ns.edu.degree = '初中';
      ns.edu.stageStart = ns.date.y - (ns.age - 12); ns.edu.tier = 1;
      ns.edu.school = G.makeSchoolName('junior', ns.loc.county, 1); ns.edu.stage = 'junior';
    } else if (ns.age < 18) {
      ns.phase = 'high'; ns.edu.level = '高中'; ns.edu.degree = '初中';
      ns.edu.stageStart = ns.date.y - (ns.age - 15); ns.edu.tier = 1;
      ns.edu.school = G.makeSchoolName('high', ns.loc.county, 1); ns.edu.track = '理科'; ns.edu.trackName = '理科';
      ns.flags.decided16 = true;
    } else {
      ns.phase = 'work'; ns.flags.decided16 = true; ns.flags.gaokaoDone = true; ns.flags.adult = true;
      ns.edu.degree = ns.age >= 22 ? '本科' : '高中'; ns.edu.level = ns.edu.degree;
      ns.edu.gradYear = c.birthYear + 22; ns.flags.gradBizUsed = false;
    }
    /* 天赋影响继承时的基础属性 */
    var bonus = Math.max(0, Math.round((c.talentScore || 60) / 25));
    ns.attrs.int = U.clamp(ns.attrs.int + bonus, 1, 100);
    ns.attrs.eq = U.clamp(ns.attrs.eq + Math.round(bonus / 2), 1, 100);
    ns.pending = null;
    ns.dead = false;
    addLog(ns, 'family', '你以' + c.name + '（' + ns.age + '岁）的身份继续' + prev.name + '未能走完的人生。' + prev.name + '享年' + prev.age + '岁，留下遗产约 ' + U.money(estateAll) + ' 元' +
      (prev.biz ? '（含公司股权估值约 ' + U.money(Math.max(0, G.bizEquityValue(prev))) + ' 元）' : '') +
      (pv.will ? '，按遗嘱「' + pv.will.label + '」分配（实际份额：捐赠' + Math.round(shares.donate * 100) + '%、配偶' + Math.round(shares.spouse * 100) + '%、子女共' + Math.round(shares.childrenTotal * 100) + '%、孙辈共' + Math.round((shares.grandchildren || 0) * 100) + '%，不存在的受益人份额已归剩余受益人）'
               : '，无遗嘱由' + (shares.hasSpouse ? '配偶与' : '') + nKids + '名子女均分') +
      '，你分得约 ' + U.money(estate) + ' 元，缴纳继承税 ' + U.money(tax) + ' 元后实际继承 ' + U.money(net) + ' 元。', true);
    ns.honors.push({ name: '第' + ns.generation + '代 · 继承' + prev.name + '家业', year: ns.date.y, age: ns.age });
    G.state = ns;
    return ns;
  };

  /* 无子女时配偶继承继续游玩：份额按 estateShares（无遗嘱全额，有遗嘱不存在子女份额归配偶） */
  G.inheritAsSpouse = function (prev) {
    prev = prev || G.state;
    if (!prev || !prev.marriage) return null;
    var sp = prev.marriage;
    var spAge = Math.max(18, sp.age || prev.age || 40);
    var ns = G.newGame({
      gender: sp.gender || (prev.gender === '男' ? '女' : '男'), name: sp.name,
      birthYear: prev.date.y - spAge,
      province: prev.loc.prov, city: prev.loc.city, county: prev.loc.county,
      clsKey: prev.fam.clsKey, structKey: 'both', generation: prev.generation || 1
    });
    ns.date = { y: prev.date.y, m: prev.date.m, d: prev.date.d };
    ns.age = spAge;
    ns.generation = prev.generation || 1;
    ns.ancestors = (prev.ancestors || []).concat([{
      name: prev.name, gender: prev.gender, age: prev.age, year: prev.date.y,
      job: prev.job ? prev.job.rankName : (prev.biz ? '经营' + prev.biz.typeName : (prev.flags.retired ? '退休' : '无')),
      estate: Math.max(0, G.netWorth(prev))
    }]);
    var estateAll = Math.max(0, G.netWorth(prev));
    var shares = G.estateShares(prev);
    var estate = Math.round(estateAll * shares.spouse);
    var tax = G.inheritanceTax(estate);
    ns.st.money = estate - tax;
    ns.social = newSocial();
    ns.honors = [];
    ns.children = prev.children || [];
    ns.marriage = null;
    ns.edu.degree = sp.edu || '本科'; ns.edu.level = ns.edu.degree; ns.edu.stage = 'none';
    ns.phase = spAge >= 60 ? 'retired' : 'work';
    ns.flags.retired = spAge >= 60;
    ns.flags.decided16 = true; ns.flags.gaokaoDone = true; ns.flags.adult = true;
    var nv = ensureV4(ns);
    nv.marriages = 1; nv.widowed = 1; nv.lastSpouseName = prev.name;
    nv.longestSpouseName = prev.name; nv.maxMarriageYears = marriageYears(prev);
    ns.pending = null; ns.dead = false;
    addLog(ns, 'family', '你以配偶' + sp.name + '（' + spAge + '岁）的身份继续人生。' + prev.name + '享年' + prev.age + '岁，留下遗产约 ' + U.money(estateAll) + ' 元' +
      (prev.biz ? '（含公司股权估值约 ' + U.money(Math.max(0, G.bizEquityValue(prev))) + ' 元）' : '') +
      '，你作为配偶继承约 ' + U.money(estate) + ' 元（份额 ' + Math.round(shares.spouse * 100) + '%），缴纳继承税 ' + U.money(tax) + ' 元后实际继承 ' + U.money(estate - tax) + ' 元。', true);
    ns.honors.push({ name: '继承配偶' + prev.name + '家业', year: ns.date.y, age: ns.age });
    G.state = ns;
    return ns;
  };

  G.openInheritChoice = function (prev) {
    prev = prev || G.state;
    if (!prev || ((!prev.children || !prev.children.length) && !prev.marriage)) { if (G.toast) G.toast('没有子女或配偶可以继承。'); return; }
    if (!prev.children || !prev.children.length) {
      var ns0 = G.inheritAsSpouse(prev);
      if (G.toast && ns0) G.toast('你继承了配偶 ' + ns0.name + ' 的人生', 'good');
      return ns0;
    }
    if (prev.children.length === 1) {
      var ns = G.nextGeneration(prev, 0);
      if (G.toast) G.toast('你继承了子女 ' + ns.name + ' 的人生', 'good');
      return ns;
    }
    prev.pending = {
      kind: 'choice', eyebrow: '家 族 传 承', title: '选择继承哪一个孩子',
      desc: '你离开后，家业由子女继承。选择一个孩子继续这个家族的人生。',
      options: prev.children.map(function (c, i) {
        return { t: c.name + '（' + c.age + '岁 · ' + c.gender + '）', d: '天赋：' + G.childTalent(c.talentKey).n + ' · 天赋值 ' + c.talentScore + ' · 培养等级 ' + c.talentLv + ' · 亲子关系 ' + Math.round(c.bond), childIdx: i };
      }),
      onPick: function (i, opt) {
        var ns = G.nextGeneration(prev, opt.childIdx);
        if (G.toast && ns) G.toast('你继承 ' + ns.name + ' 的人生', 'good');
      }
    };
  };

  /* ==========================================================
     金融系统：银行/贷款/股票/房产/车辆/消费
     ========================================================== */
  function creditScore(s) {
    var v = 55;
    if (s.st.money > 0) v += 8;
    if (s.st.money > 200000) v += 8;
    if (s.job) v += 15;
    if (s.biz) v += 8;
    v += s.st.rep / 6;
    v -= s.st.corr / 2;
    if (s.marriage) v += 5;
    if (s.age < 20) v -= 15;
    return U.clamp(v, 0, 100);
  }
  G.creditScore = creditScore;

  function monthlyIncome(s) {
    var inc = (s.job && s.job.special !== 'biz' ? s.job.salary : 0) + (s.pension || 0);
    if (s.biz) inc += Math.max(0, Math.round(s.biz.rev * 0.2 * U.clamp(U.finite(s.biz.equity, 100), 0, 100) / 100)); /* 分红口径按持股 */
    return inc;
  }
  G.monthlyIncome = monthlyIncome;

  function loanMax(s, product) {
    var base = product.k === 'consumer' ? G.FIN.creditLimitBase : product.maxAmount;
    var m = Math.max(monthlyIncome(s), Math.max(0, s.st.money) * 0.05, 4000);
    var lim = Math.min(product.maxAmount, Math.max(base * 0.5, m * (product.k === 'consumer' ? 40 : 120)));
    return Math.round(lim / 10000) * 10000;
  }
  G.loanMax = loanMax;

  var fin = G.fin = {};
  /* 财务年龄门：未满18周岁不能贷款/买房/买车/炒股（卖出退出不受限） */
  function finAgeGate(s) {
    return (s && typeof s.age === 'number' && s.age < 18) ? '未满18周岁，不能办理贷款、购房、购车或股票交易' : '';
  }
  G.finAgeGate = finAgeGate;

  /* 家庭月收入(偿付能力口径):本人+配偶并入+出租租金 */
  function householdIncome(s) {
    var inc = monthlyIncome(s);
    if (s.marriage) inc += Math.max(0, Math.round((s.marriage.income || 0) * 0.65));
    ((s.finance && s.finance.houses) || []).forEach(function (h) { if (h.rented) inc += Math.round((h.value || 0) * G.FIN.rentYield / 12); });
    return inc;
  }
  G.householdIncome = householdIncome;
  G.DEBT_SERVICE_CAP = 0.65; /* 全部月供/家庭月收入上限 */

  fin.addLoan = function (s, type, amount, years, customName, opts) {
    opts = opts || {};
    var ageMsg = finAgeGate(s); if (ageMsg) return { ok: false, msg: ageMsg };
    var product = G.LOAN_PRODUCTS[type];
    if (!product) return { ok: false, msg: '未知贷款产品' };
    amount = Math.round(U.finite(amount, 0));
    years = Math.floor(U.finite(years, 0));
    if (amount <= 0) return { ok: false, msg: '金额无效' };
    if (years < 1 || years > 30) return { ok: false, msg: '贷款期限无效' };
    if (amount > product.maxAmount) return { ok: false, msg: '超过该产品最高额度 ' + U.money(product.maxAmount) + ' 元' };
    var cs = creditScore(s);
    if (cs < 35) return { ok: false, msg: '信用评分不足（' + Math.round(cs) + '），银行拒绝放贷' };
    if (!s.job && !s.biz && s.age < 60 && s.st.money < amount * 0.5) return { ok: false, msg: '没有稳定收入来源，银行拒绝放贷' };
    if (cs < 55 && amount > loanMax(s, product)) return { ok: false, msg: '超出可贷额度（' + U.money(loanMax(s, product)) + ' 元），请提高信用或减少金额' };
    if ((type === 'house' || type === 'car') && !opts.payToSeller) return { ok: false, msg: '房贷/车贷由银行直接支付卖方，不能提现到个人账户' };
    var rate = product.rate + (cs < 60 ? 0.015 : cs > 80 ? -0.004 : 0) - (amount >= 300000 ? 0.002 : 0);
    rate = Math.max(0.025, Math.round(rate * 10000) / 10000);
    var months = years * 12;
    var monthly = Math.round(G.monthlyPayment(amount, rate, months));
    /* 偿付能力审批:全部月供(含存量)不得超过家庭月收入65%;大额现金可作补充偿付证明 */
    var existMonthly = (s.finance.loans || []).reduce(function (a, l) { return a + U.finite(l.monthly, 0); }, 0);
    var incomeForDebt = Math.max(householdIncome(s), Math.min(Math.max(0, s.st.money), amount) / 120);
    if (existMonthly + monthly > incomeForDebt * G.DEBT_SERVICE_CAP) {
      return { ok: false, msg: '偿付能力不足：月供合计 ¥' + U.money(existMonthly + monthly) + ' 超过家庭月收入 ¥' + U.money(incomeForDebt) + ' 的65%上限，银行拒绝放贷' };
    }
    var loan = {
      id: 'L' + (s.finance.loanSeq++), type: type, name: customName || product.n,
      rate: rate, principal: amount, balance: amount, monthly: monthly,
      monthsLeft: months, totalMonths: months, year: s.date.y
    };
    s.finance.loans.push(loan);
    if (!opts.payToSeller) s.st.money += amount; /* 按揭本金直付卖方,不进个人现金,杜绝即买即卖套现 */
    if (!opts.quiet) addLog(s, 'family', '你向银行申请了' + loan.name + ' ' + U.money(amount) + ' 元，期限 ' + years + ' 年，年利率 ' + (rate * 100).toFixed(2) + '%，月供 ' + U.money(monthly) + ' 元' + (opts.payToSeller ? '（贷款由银行直接支付卖方）' : '') + '。', true);
    return { ok: true, loan: loan };
  };

  fin.takeLoan = function (s, type, amount, years, customName, opts) {
    return fin.addLoan(s, type, amount, years, customName, opts);
  };

  G.takeLoan = function (type, amount, years) {
    var s = G.state;
    if (!s || s.dead) return;
    var r = fin.addLoan(s, type, amount, years);
    G.toast(r.ok ? '贷款已到账 ' + U.money(amount) + ' 元' : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.repayLoan = function (s, loanId) {
    var idx = -1;
    for (var i = 0; i < s.finance.loans.length; i++) if (s.finance.loans[i].id === loanId) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '贷款不存在' };
    var loan = s.finance.loans[idx];
    var pay = Math.round(loan.balance * 1.003);
    if (s.st.money < pay) return { ok: false, msg: '现金不足，提前结清需 ' + U.money(pay) + ' 元' };
    s.st.money -= pay;
    s.finance.loans.splice(idx, 1);
    addLog(s, 'family', '你提前结清了' + loan.name + '，共还款 ' + U.money(pay) + ' 元。');
    return { ok: true };
  };
  G.repayLoan = function (loanId) {
    var s = G.state; if (!s) return;
    var r = fin.repayLoan(s, loanId);
    G.toast(r.ok ? '已提前结清' : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.buyStock = function (s, code, lots) {
    var ageMsg = finAgeGate(s); if (ageMsg) return { ok: false, msg: ageMsg };
    lots = Math.floor(U.finite(lots, 0));
    if (lots <= 0) return { ok: false, msg: '买入数量必须为正整数手' }; /* 负手数刷钱拦截 */
    var price = s.finance.mkt[code];
    var st = G.stockByCode(code);
    if (!price || !st) return { ok: false, msg: '股票不存在' };
    var shares = lots * G.FIN.stockLot;
    var cost = Math.round(price * shares * (1 + G.FIN.stockFee));
    if (s.st.money < cost) return { ok: false, msg: '现金不足，需 ' + U.money(cost) + ' 元' };
    s.st.money -= cost;
    var h = s.finance.stocks[code] || { shares: 0, cost: 0 };
    h.shares += shares; h.cost += cost;
    s.finance.stocks[code] = h;
    return { ok: true, cost: cost, shares: shares };
  };
  G.buyStock = function (code, lots) {
    var s = G.state; if (!s) return;
    var r = fin.buyStock(s, code, lots || 1);
    G.toast(r.ok ? '买入 ' + G.stockByCode(code).name + ' ' + (lots || 1) + ' 手，花费 ' + U.money(r.cost) + ' 元' : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.sellStock = function (s, code, lots) {
    lots = Math.floor(U.finite(lots, 0));
    if (lots <= 0) return { ok: false, msg: '卖出数量必须为正整数手' };
    var h = s.finance.stocks[code];
    if (!h || h.shares <= 0) return { ok: false, msg: '你没有持有这只股票' };
    var lotsAvail = Math.floor(h.shares / G.FIN.stockLot);
    lots = Math.min(lots || 1, lotsAvail);
    if (lots <= 0) return { ok: false, msg: '可卖数量不足一手' };
    var price = s.finance.mkt[code] || 0;
    var shares = lots * G.FIN.stockLot;
    var gain = Math.round(price * shares * (1 - G.FIN.stockFee));
    var costPart = Math.round(h.cost * shares / h.shares);
    h.shares -= shares; h.cost -= costPart;
    if (h.shares <= 0) delete s.finance.stocks[code];
    s.st.money += gain;
    return { ok: true, gain: gain, profit: gain - costPart };
  };
  G.sellStock = function (code, lots) {
    var s = G.state; if (!s) return;
    var r = fin.sellStock(s, code, lots || 1);
    G.toast(r.ok ? '卖出，到账 ' + U.money(r.gain) + ' 元（' + (r.profit >= 0 ? '盈利 ' : '亏损 ') + U.money(Math.abs(r.profit)) + '）' : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.buyHouse = function (s, area, mode) {
    var ageMsg = finAgeGate(s); if (ageMsg) return { ok: false, msg: ageMsg };
    area = U.finite(area, 0);
    if (area <= 0 || area > 1000) return { ok: false, msg: '购房面积无效' };
    var unit = G.houseUnitPrice(s.loc.tier);
    var total = Math.round(unit * area);
    var tax = Math.round(total * 0.015);
    var down = mode === 'loan' ? Math.round(total * 0.3) : total;
    var need = down + tax;
    if (s.st.money < need) return { ok: false, msg: '首付+税费需 ' + U.money(need) + ' 元，现金不足' };
    var house = {
      id: 'H' + (s.finance.houseSeq++), name: s.loc.city + ' · ' + area + '㎡', city: s.loc.city, tier: s.loc.tier,
      area: area, buyPrice: total, value: total, buyYear: s.date.y, rented: false, loanId: null, rent: Math.round(total * G.FIN.rentYield / 12)
    };
    if (mode === 'loan') {
      var r = fin.addLoan(s, 'house', total - down, 30, '住房按揭贷款', { payToSeller: true, quiet: true });
      if (!r.ok) return r; /* 审批不过不扣首付 */
      house.loanId = r.loan.id;
    }
    s.st.money -= down + tax;
    s.finance.houses.push(house);
    s.assets.house = s.finance.houses.length;
    s.flags.house = true;
    legacyPrompt(s, '购置房产');
    addLog(s, 'family', '你在' + s.loc.city + '购买了 ' + area + '㎡ 住房，总价 ' + U.money(total) + ' 元，' +
      (mode === 'loan' ? '首付 ' + U.money(down) + ' 元，贷款 ' + U.money(total - down) + ' 元（30年）' : '全款付清') + '，另付税费 ' + U.money(tax) + ' 元。', true);
    return { ok: true, house: house };
  };
  G.buyHouse = function (area, mode) {
    var s = G.state; if (!s) return;
    var r = fin.buyHouse(s, area, mode || 'loan');
    G.toast(r.ok ? '购房成功：' + r.house.name : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.sellHouse = function (s, idx) {
    var h = s.finance.houses[idx];
    if (!h) return { ok: false, msg: '房产不存在' };
    var proceeds = h.value;
    var repay = 0;
    if (h.loanId) {
      for (var i = 0; i < s.finance.loans.length; i++) {
        if (s.finance.loans[i].id === h.loanId) {
          repay = Math.round(s.finance.loans[i].balance);
          s.finance.loans.splice(i, 1);
          break;
        }
      }
    }
    s.st.money += proceeds - repay;
    s.finance.houses.splice(idx, 1);
    s.assets.house = s.finance.houses.length;
    s.flags.house = s.finance.houses.length > 0;
    addLog(s, 'family', '你出售了' + h.name + '，成交 ' + U.money(proceeds) + ' 元' + (repay ? '，先偿还剩余房贷 ' + U.money(repay) + ' 元' : '') + '，净到手 ' + U.money(proceeds - repay) + ' 元。', true);
    return { ok: true };
  };
  G.sellHouse = function (idx) {
    var s = G.state; if (!s) return;
    var r = fin.sellHouse(s, idx);
    G.toast(r.ok ? '房产已出售' : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.toggleRent = function (s, idx) {
    var h = s.finance.houses[idx];
    if (!h) return { ok: false, msg: '房产不存在' };
    h.rented = !h.rented;
    var selfHome = s.finance.houses.some(function (x) { return !x.rented; });
    addLog(s, 'family', h.rented
      ? '你将' + h.name + '出租，每月租金约 ' + U.money(h.rent) + ' 元。' + (selfHome ? '' : '这是你唯一的住房，出租后你需另行租房居住并支付房租（自住与出租互斥）。')
      : '你收回了' + h.name + '，不再出租。');
    return { ok: true, rented: h.rented, selfOccupied: selfHome };
  };
  G.toggleRent = function (idx) { var s = G.state; if (!s) return; fin.toggleRent(s, idx); };

  fin.buyCar = function (s, carId, mode) {
    var ageMsg = finAgeGate(s); if (ageMsg) return { ok: false, msg: ageMsg };
    var def = null;
    for (var i = 0; i < G.CARS.length; i++) if (G.CARS[i].id === carId) def = G.CARS[i];
    if (!def) return { ok: false, msg: '车型不存在' };
    var tax = Math.round(def.price * 0.085);
    var down = mode === 'loan' ? Math.round(def.price * 0.3) : def.price;
    var need = down + tax;
    if (s.st.money < need) return { ok: false, msg: '需支付 ' + U.money(need) + ' 元，现金不足' };
    var car = { id: 'C' + (s.finance.carSeq++), name: def.name, level: def.level, buyPrice: def.price, value: Math.round(def.price * 0.86), buyYear: s.date.y, upkeep: def.upkeep, loanId: null };
    if (mode === 'loan') {
      var r = fin.addLoan(s, 'car', def.price - down, 3, '汽车消费贷', { payToSeller: true, quiet: true });
      if (!r.ok) return r;
      car.loanId = r.loan.id;
    }
    s.st.money -= need;
    s.finance.cars.push(car);
    s.assets.car = s.finance.cars.length;
    s.st.rep = U.clamp(s.st.rep + (def.price >= 300000 ? 2 : 0.5), -50, 100);
    addLog(s, 'family', '你购买了' + def.name + '，车价 ' + U.money(def.price) + ' 元' + (mode === 'loan' ? '（首付三成，贷款3年）' : '（全款）') + '，购置税等 ' + U.money(tax) + ' 元。', true);
    return { ok: true, car: car };
  };
  G.buyCar = function (carId, mode) {
    var s = G.state; if (!s) return;
    var r = fin.buyCar(s, carId, mode || 'full');
    G.toast(r.ok ? '购车成功：' + r.car.name : r.msg, r.ok ? 'good' : 'bad');
  };

  fin.sellCar = function (s, idx) {
    var c = s.finance.cars[idx];
    if (!c) return { ok: false, msg: '车辆不存在' };
    var repay = 0;
    if (c.loanId) {
      for (var i = 0; i < s.finance.loans.length; i++) {
        if (s.finance.loans[i].id === c.loanId) { repay = Math.round(s.finance.loans[i].balance); s.finance.loans.splice(i, 1); break; }
      }
    }
    s.st.money += c.value - repay;
    s.finance.cars.splice(idx, 1);
    s.assets.car = s.finance.cars.length;
    addLog(s, 'family', '你卖掉了' + c.name + '，二手价 ' + U.money(c.value) + ' 元' + (repay ? '，还清车贷 ' + U.money(repay) + ' 元' : '') + '。', true);
    return { ok: true };
  };
  G.sellCar = function (idx) {
    var s = G.state; if (!s) return;
    var r = fin.sellCar(s, idx);
    G.toast(r.ok ? '车辆已出售' : r.msg, r.ok ? 'good' : 'bad');
  };

  G.consumeCooldown = function (s, key) {
    var item = null;
    for (var i = 0; i < G.CONSUMPTION.length; i++) if (G.CONSUMPTION[i].k === key) item = G.CONSUMPTION[i];
    if (!item || !item.cd) return 0;
    var last = s.finance && s.finance.consumeLast ? s.finance.consumeLast[key] : null;
    if (last == null) return 0;
    return Math.max(0, item.cd - (monthKeyOf(s) - last));
  };
  fin.consume = function (s, key) {
    var item = null;
    for (var i = 0; i < G.CONSUMPTION.length; i++) if (G.CONSUMPTION[i].k === key) item = G.CONSUMPTION[i];
    if (!item) return { ok: false, msg: '消费项目不存在' };
    var cdLeft = G.consumeCooldown(s, key);
    if (cdLeft > 0) return { ok: false, cooldown: cdLeft, msg: '「' + item.n + '」效果仍在持续/冷却中，还需 ' + cdLeft + ' 个月才能再次购买（年卡/体检/换新等不能连点叠加）' };
    var cost = Math.round(item.cost * (s.loc.tier <= 2 ? 1.2 : s.loc.tier >= 5 ? 0.8 : 1));
    if (s.st.money < cost) return { ok: false, msg: '现金不足，需要 ' + U.money(cost) + ' 元' };
    s.st.money -= cost;
    applyFx(s, item.fx);
    if (!s.finance.consumeLast || typeof s.finance.consumeLast !== 'object') s.finance.consumeLast = {};
    s.finance.consumeLast[key] = monthKeyOf(s);
    if (!s.finance.consumed || typeof s.finance.consumed !== 'object') s.finance.consumed = {};
    s.finance.consumed[key] = (s.finance.consumed[key] || 0) + 1;
    addLog(s, 'family', '你在「' + item.n + '」上消费了 ' + U.money(cost) + ' 元。' + (item.fx.stress ? '心情舒畅了不少。' : ''));
    return { ok: true, cost: cost };
  };
  G.consume = function (key) {
    var s = G.state; if (!s) return;
    var r = fin.consume(s, key);
    if (r.ok && key === 'checkup') ensureV4(s).lastCheckupYear = s.date.y;
    if (r.ok && key === 'gift' && s.marriage) ensureV4(s).coupleBoost = Math.min(6, /* v10 */ (ensureV4(s).coupleBoost || 0) + 3);
    G.toast(r.ok ? '已消费 ' + U.money(r.cost) + ' 元' : r.msg, r.ok ? 'good' : 'bad');
  };

  /* 公司股权价值：估值×持股比例，公司负现金（债务）按持股比例扣减；去世/离婚/净资产共用同一口径 */
  G.bizEquityValue = function (s) {
    if (!s || !s.biz) return 0;
    var b = s.biz;
    var equity = U.clamp(U.finite(b.equity, 100), 0, 100) / 100;
    return Math.round((Math.max(0, U.finite(b.val, 0)) + Math.min(0, U.finite(b.cash, 0))) * equity);
  };
  G.netWorth = function (s) {
    if (!s) return 0;
    var v = s.st.money;
    var f = s.finance || { stocks: {}, mkt: {}, houses: [], cars: [], loans: [] };
    for (var code in f.stocks) {
      var h = f.stocks[code];
      if (h && h.shares > 0) v += (f.mkt[code] || 0) * h.shares;
    }
    f.houses.forEach(function (h) { v += h.value; });
    f.cars.forEach(function (c) { v += c.value; });
    f.loans.forEach(function (l) { v -= l.balance; });
    if (s.social) v += (s.social.fund || 0); /* 养老/医疗个人账户不计入可支配净资产，住房公积金计入 */
    v += G.bizEquityValue(s); /* 公司股权计入净资产/遗产，带公司去世不蒸发 */
    return Math.round(v);
  };

  /* ==========================================================
     晋升（非公务员序列）
     ========================================================== */
  function tryPromote(s) {
    var job = s.job;
    if (job && job.probation) return; /* 试用期未转正，不参与晋升 */
    if (!job) return;
    if (G.isCadet && G.isCadet(s)) return; /* 军校学员在校不晋升士官/军衔，毕业统一授少尉 */
    if (job.cat === 'military' && job.id === 'soldier' && job.rankI === 1 && (job.months || 0) >= 12) {
      offerConscriptChoice(s); /* 期满先抉择，禁止自动晋下士抢先 */
      return;
    }
    if (job.special === 'civil') { tryCivilPromote(s, job); return; }
    if (job.special === 'biz') return;
    var ladder = job.ladder;
    if (job.rankI >= ladder.length - 1) return;
    var cur = ladder[job.rankI];
    var needMonths = (cur.y || 2) * 12;
    if (job.months < needMonths) {
      /* v8 重大任务破格晋升:上校以上、差2年满年限、军功卓著,极低概率触发,一生一次 */
      if (job.cat === 'military' && job.special === 'officer' && job.rankI >= 5 && !job.milBreakUsed &&
          job.months >= needMonths - 24 && job.months >= 24 && (ensureV4(s).milHonors || 0) >= 5 &&
          !s.pending && job.lastMilBreakYear !== s.date.y) {
        job.lastMilBreakYear = s.date.y; /* 每年只掷一次,v9 年触发率5% */
        if (U.chance(0.05)) {
        var breakNext = ladder[job.rankI + 1];
        var taskP = U.clamp(0.35 + ((job.perf || 60) / 600) + (s.attrs.con / 1500), 0.1, 0.8);
        s.pending = { kind: 'choice', eyebrow: '重 大 任 务', title: '临危受命',
          desc: '边境突发重大险情/抢险救灾一线急需指挥员，上级点名由你带队处置。任务艰巨危险，但若圆满完成，将破格晋升' + breakNext.n + '，跳过任满年限。',
          options: [
            { t: '临危受命，带队处置', d: '成则破格晋升，败则负伤记过', mode: 'accept' },
            { t: '婉拒，推荐他人', d: '稳妥为上，机会保留', mode: 'decline' } ],
          onPick: function (i, opt) {
            if (opt.mode !== 'accept') { addLog(s, 'work', '你婉拒了重大任务，推荐了更合适的同志。', true); return; }
            job.milBreakUsed = true;
            if (U.chance(taskP)) {
              ensureV4(s).milBreakPromoted++;
              s.honors.push({ name: '一等功', year: s.date.y, age: s.age });
              ensureV4(s).milHonors = (ensureV4(s).milHonors || 0) + 3;
              addLog(s, 'work', '【重大任务】你临危受命、处置得当，荣立一等功，军委批准破格晋升！', true);
              doPromote(s, job, breakNext);
            } else {
              s.st.hp = U.clamp(s.st.hp - 12, 1, 100);
              addLog(s, 'work', '【重大任务】处置中你负伤，任务虽完成但破格晋升未获批准，组织记嘉奖一次。', true);
              s.honors.push({ name: '嘉奖', year: s.date.y, age: s.age });
            }
          } };
        }
      }
      return;
    }
    if (job.lastPromoYear === s.date.y) return;
    job.lastPromoYear = s.date.y;

    var next = ladder[job.rankI + 1];
    if (cur.mode === 'auto') {
      /* 批次5 资历晋升看绩效:优秀快、平平慢、躺平停滞 */
      var pa = (job.perf || 60) >= 80 ? 0.86 : (job.perf || 60) >= 65 ? 0.68 : (job.perf || 60) >= 50 ? 0.42 : 0.16;
      if (s.age >= 50) pa *= 0.65;
      if (U.chance(pa)) doPromote(s, job, next);
    } else if (cur.mode === 'exam') {
      job.examPending = true;
      beginQuiz(s, {
        title: '晋升考试 · ' + next.n, eyebrow: '考 核', cat: cur.exam || 'general', count: 5, pass: 0.6,
        abilityBonus: G.examAbilityBonus(s, 0),
        cancellable: true, cancelLabel: '暂不参加考核',
        onCancel: function () { job.examPending = false; addLog(s, 'work', '你暂缓参加晋升' + next.n + '的资格考核，明年再考。'); },
        desc: '晋升' + next.n + '需要通过资格考核，共 5 题正确率达 60% 过线；过线后还有岗位名额竞争，绩效越好名额越稳。',
        onDone: function (r) {
          job.examPending = false;
          if (!r.ok) { addLog(s, 'work', '晋升' + next.n + '的考核没有通过，明年再考。'); return; }
          /* 批次5 过线≠晋升:名额竞争,层级越高名额越少 */
          var quotaP = U.clamp((0.42 + ((job.perf || 60) - 60) / 160 + (s.st.rep || 0) / 600)
            * Math.max(0.42, 1 - job.rankI * 0.09), 0.12, 0.94);
          if (U.chance(quotaP)) doPromote(s, job, next);
          else addLog(s, 'work', '晋升' + next.n + '考核过线，但今年名额被同事拿走，明年再争。');
        }
      });
    } else {
      var p = 0.06 + s.st.rep / 620 + s.attrs.eq / 760 + ((job.perf || 60) - 60) / 380 + (s.attrs.mor > 60 ? 0.03 : 0); /* 批次5 评审晋升基准下调 */
      if (job.cat === 'military') {
        p += 0.10; /* 军衔晋升基准不随企业下调,上将通道保持极稀有可达 */
        if (job.milTrack === 'cmd') p += 0.05;
        if (job.milTrack === 'pol') p += 0.025;
        if (job.milTrack === 'insp' && s.st.corr < 20) p += 0.03;
        p += ((job.perf || 60) - 60) / 300 + Math.min(0.06, (ensureV4(s).milHonors || 0) * 0.008);
        p += Math.min(0.06, (s.certs || []).length * 0.02); /* 证书晋升考核加分 */
        /* v9 军衔名额乘数全线+顶端上调(100万次蒙特卡洛校准,最优培养口径):校官以下名额乘数上调约1.3-1.5倍,
           少将约11.8%/中将约2.0%/上将约0.16%;士兵线同步上调 */
        var quota = job.special === 'officer' ? [1, 0.95, 0.75, 0.60, 0.45, 0.24, 0.14, 0.09, 0.11][job.rankI]
          : [1, 0.97, 0.90, 0.80, 0.62, 0.45, 0.30, 0.16][job.rankI];
        p *= quota != null ? quota : 0.05;
      }
      if (job.cat !== 'military') {
        /* 批次5 名额竞争随层级递减:越往上坑越少,登顶不再人人有份 */
        var quota = [1, 0.82, 0.60, 0.42, 0.30, 0.20, 0.13, 0.09][job.rankI];
        p *= quota != null ? quota : 0.10;
        if (job.cat === 'public' && job.rankI >= 3) p *= 0.55; /* 事业单位高级职称名额(副高/正高)稀缺 */
        if (job.cat === 'public' && job.rankI >= 4) p *= 0.6;
        if (['actor', 'singer', 'streamer', 'athlete'].indexOf(job.id) >= 0) {
          /* 明星靠魅力/天赋吃饭:魅力平平者很难登顶,一线名额极少 */
          p *= U.clamp((s.attrs.cha - 32) / 48, 0.06, 1.2);
          if (job.rankI >= ladder.length - 2) p *= s.attrs.cha >= 72 ? 0.55 : 0.22;
        }
        if ((job.perf || 60) < 50) p *= 0.4;
        if ((job.perf || 60) >= 85) p *= 1.45;
        if (s.age >= 48 && job.cat !== 'public') p *= 0.6; /* 企业高龄晋升窗口收窄(职称可晚评) */
        if (s.age >= 57 && job.cat !== 'public') p *= 0.6;
      }
      p *= Math.max(0.12, 1 - job.rankI * 0.04);
      /* v8 高级军衔取消3%概率下限,否则上将概率被下限灌水 */
      var pFloor = (job.cat === 'military' && job.special === 'officer' && job.rankI >= 6) ? 0.001 : 0.03;
      if (U.chance(U.clamp(p, pFloor, 0.55))) doPromote(s, job, next);
    }
  }

  function doPromote(s, job, next) {
    var oldSalary = job.salary || 0;
    job.rankI++;
    job.rankName = next.n;
    job.months = 0;
    s.stat.promotions++;
    if (job.cat === 'military') {
      if (job.special === 'officer' && next.post) job.rankName = next.n + '（' + next.post + '）';
      if (job.special === 'soldier') job.rankName = next.n + ' · ' + (job.branch || '') + '兵';
      job.salary = Math.round(next.pay * (job.milTrack === 'tech' ? 1.08 : 1));
    } else {
      job.salary = Math.round(next.pay * G.wageFactor(s.loc.tier));
    }
    /* 晋升绝不降薪：职级表算出的新薪若低于现薪，至少在现薪基础上上浮 5% */
    if (oldSalary > 0) job.salary = Math.max(job.salary, Math.round(oldSalary * 1.02)); /* 批次5 保底上浮2%,抑制工资通胀 */
    job.leader = isLeaderTitle(next.n);
    addLog(s, 'work', '你晋升为' + job.rankName + '，月薪 ' + U.money(job.salary) + ' 元。', true);
    s.jobHistory.push({ year: s.date.y, text: '晋升：' + job.rankName });
    if (job.cat === 'military' && job.special === 'officer') {
      ensureV4(s).maxMilRankI = Math.max(ensureV4(s).maxMilRankI, job.rankI);
      if (job.rankI >= 9) addLog(s, 'work', '【共和国上将】中央军委授予你上将军衔，任军委副主席——将星之巅，退休年龄延至68岁。', true);
      else if (job.rankI >= 8) addLog(s, 'work', '【中将】你晋升中将，任战区正职，步入高级将领行列，退休年龄延至63岁。', true);
      else if (job.rankI >= 7) addLog(s, 'work', '【将军】你晋升少将，肩扛将星，成为共和国将军，退休年龄延至60岁。', true);
    }
  }

  /* 在校家庭支持（元/月）：大学/研究生阶段家里每月补贴生活费，
     按家庭收入分档；孤儿院长大则有助学金兜底。 */
  G.studentSupport = function (s) {
    if (!s) return 0;
    var cost = G.livingCost(s.loc.tier);
    /* v17 基础教育在校（小学/初中/高中/中专/技校）生活教育费由家庭全额承担，
       成年后仍在校也不再无收入每月扣费背巨债 */
    if (['primary', 'junior', 'high', 'vocational', 'tech'].indexOf(s.phase) >= 0) return cost;
    if (s.phase !== 'college' && s.phase !== 'grad') return 0;
    if (s.fam && s.fam.structKey === 'orphan') return Math.round(cost * 0.5);
    var inc = (s.fam && s.fam.income) || 0;
    /* 批次5 出身差异:富裕家庭生活费全额+零花,贫困家庭助学金兜底但覆盖不足一半 */
    var ratio = inc >= 400000 ? 1.15 : inc >= 150000 ? 0.85 : inc >= 60000 ? 0.6 : inc >= 30000 ? 0.42 : 0.3;
    var aid = inc < 30000 ? Math.round(cost * 0.18) : 0; /* 国家助学金 */
    return Math.round(cost * ratio) + aid;
  };

  /* ==========================================================
     月度结算
     ========================================================== */
  function monthlySettle(s) {
    s.st.money = U.finite(s.st.money, 0); /* NaN 现金先清洗,不毒化全账 */
    var cost = G.livingCost(s.loc.tier);
    if (!s.social) s.social = newSocial();
    var income = s.pension || 0;
    if (s.flags.retired && s.social && s.social.fund > 0) { /* v10 公积金退休后按月提取摊销,不再只进不出 */
      var fundDraw = Math.min(s.social.fund, Math.round(s.social.fund / 360) + 1);
      s.social.fund -= fundDraw; income += fundDraw;
    }
    if (s.job) {
      G.snapshotJob(s); /* v10 */
      if (s.job.special !== 'biz') {
        var gross = s.job.salary || 0;
        if (gross > 0) {
          var insured = s.job.insured !== false && s.job.special !== 'biz';
          var pay = G.payroll(gross);
          if (insured) {
            income += pay.net;
            s.social.pension += pay.employee.pension + pay.employer.pension;
            s.social.medical += pay.employee.medical + pay.employer.medical;
            s.social.unemployment += pay.employee.unemp + pay.employer.unemp;
            s.social.fund += pay.employee.fund + pay.employer.fund;
            s.social.months++;
            s.social.totalTax += pay.tax;
            s.social.lastPay = {
              year: s.date.y, month: s.date.m, insured: true,
              gross: pay.gross, employee: pay.employee, employer: pay.employer,
              taxable: pay.taxable, tax: pay.tax, net: pay.net
            };
          } else {
            var net2 = Math.round(gross * 0.94);
            income += net2;
            s.social.lastPay = { year: s.date.y, month: s.date.m, insured: false, gross: gross, employee: null, employer: null, taxable: 0, tax: 0, net: net2 };
          }
        }
      }
      s.job.months++;
      s.job.totalMonths = (s.job.totalMonths || 0) + 1; /* 本公司累计月数，辞退补偿n的口径 */
      if (s.job.special === 'civil' || (s.job.org && s.job.leader)) s.job.posMonths++;
      if (s.job.special === 'civil') G.civilMonthlyTick(s, s.job); /* v15 试用期/基层锻炼/级别年限 */
      s.stat.yearsWorked += 1 / 12;
      if (s.job.probation) updateProbation(s, s.job);
      else if (s.job) updatePerformanceImprovement(s, s.job); /* v16 绩效改进期按月考核 */
      if (s.job) stopUnemploymentOnJob(s);
    }
    /* v16 待业月数：成年、无工作无公司、非在校非退休时累计，就业清零（兜底渠道判定） */
    if (!s.flags) s.flags = {};
    if (s.job || s.biz) s.flags.unemployedMonths = 0;
    else if (s.age >= 18 && !G.isStudent(s) && !s.flags.retired) {
      s.flags.unemployedMonths = (s.flags.unemployedMonths || 0) + 1;
      if (s.flags.unemployedMonths === 6) {
        addLog(s, 'work', '你已待业满 6 个月，基础就业渠道已开放：可在「主动行动」选择零工/劳务/社区岗位先就业。' + G.eduUpgradeHint(s), true);
      }
    }
    /* ---- 夫妻共同财产：婚后配偶收入并入家庭账户 ---- */
    if (s.marriage) {
      var spInc = Math.max(0, Math.round((s.marriage.income || 0) * 0.58)); /* 批次5 配偶收入部分留作其个人/父母支出 */ /* 配偶收入扣社保个税后并入 */
      if (spInc > 0) {
        income += spInc;
        s.marriage.jointTotal = (s.marriage.jointTotal || 0) + spInc;
      }
    }
    /* 在校家庭支持并入当月收入（基础教育由家庭直接承担开支，不计个人现金收入） */
    if (s.phase === 'college' || s.phase === 'grad') income += G.studentSupport(s);
    /* B2 转业差额补贴：3年逐年递减（100%/70%/40%） */
    if (s.job && s.job.transferSubsidy && s.job.transferSubsidyMonths > 0) {
      var subYear = 3 - Math.ceil(s.job.transferSubsidyMonths / 12);
      var subF = subYear <= 0 ? 1 : subYear === 1 ? 0.7 : 0.4;
      income += Math.round(s.job.transferSubsidy * subF);
      s.job.transferSubsidyMonths--;
      if (s.job.transferSubsidyMonths === 0) addLog(s, 'work', '转业差额补贴三年期满，今后按地方工资标准领取。');
    }
    if (s.transferPension && s.transferPensionMonths > 0) {
      income += s.transferPension;
      s.transferPensionMonths--;
      if (s.transferPensionMonths === 0) addLog(s, 'work', '自主择业退役金五年期满。');
    }
    /* 存款边际收益递减：100万内1.5%，100万-1000万0.8%，1000万以上0.3%（年化） */
    var cashPos = Math.max(0, s.st.money);
    var interest = Math.round((Math.min(cashPos, 1000000) * 0.011 +
      Math.min(Math.max(cashPos - 1000000, 0), 9000000) * 0.005 +
      Math.max(cashPos - 10000000, 0) * 0.002) / 12); /* 批次5 低利率环境 */
    s.st.money += income + interest;

    /* ---- 创业经营 ---- */
    if (s.biz) settleBiz(s);

    /* ---- 贷款月供 ---- */
    for (var i = s.finance.loans.length - 1; i >= 0; i--) {
      var loan = s.finance.loans[i];
      s.st.money -= loan.monthly;
      var interestPart = loan.balance * loan.rate / 12;
      var principalPart = Math.max(0, loan.monthly - interestPart);
      loan.balance = Math.max(0, loan.balance - principalPart);
      loan.monthsLeft--;
      if (loan.monthsLeft <= 0 || loan.balance <= 1) {
        s.finance.loans.splice(i, 1);
        addLog(s, 'family', '你的' + loan.name + '已还清。');
      }
    }

    /* ---- 股票市场：牛熊/股灾周期 + 长期均值回归 ----
       长期均值约年化 2%-4%（含个股漂移），不再单边暴富；
       股灾期连续数月大跌，价格远高于长期锚点时被向下拉回。 */
    var v4m = ensureV4(s);
    v4m.regimeMonths++;
    if (v4m.regime === 'crash') {
      if (v4m.regimeMonths >= 3) { v4m.regime = 'bear'; v4m.regimeMonths = 0; }
    } else if (v4m.regime === 'bull' || v4m.regime === 'bear') {
      if (v4m.regimeMonths >= 12 && U.chance(0.10)) { v4m.regime = 'normal'; v4m.regimeMonths = 0; }
      else if (U.chance(0.003)) { v4m.regime = 'crash'; v4m.regimeMonths = 0; v4m.crashes++; if (s.age >= 18) addLog(s, 'event', '【股灾】市场恐慌蔓延，指数连续暴跌，持仓市值大幅缩水。', true); }
    } else {
      var roll = Math.random();
      if (roll < 0.0045) { v4m.regime = 'crash'; v4m.regimeMonths = 0; v4m.crashes++; if (s.age >= 18) addLog(s, 'event', '【股灾】黑天鹅事件冲击市场，股市连续大跌，散户哀鸿遍野。', true); }
      else if (roll < 0.0245) { v4m.regime = 'bull'; v4m.regimeMonths = 0; if (s.age >= 18 && stockValue(s) > 0) addLog(s, 'event', '股市走出一波牛市行情，持仓市值水涨船高。'); }
      else if (roll < 0.0445) { v4m.regime = 'bear'; v4m.regimeMonths = 0; if (s.age >= 18 && stockValue(s) > 0) addLog(s, 'event', '股市进入熊市阴跌，账户绿油油一片。'); }
    }
    var regimeMean = v4m.regime === 'crash' ? -0.085 : v4m.regime === 'bull' ? 0.013 : v4m.regime === 'bear' ? -0.010 : -0.0012;
    var mktRet = regimeMean + (U.rand(-0.055, 0.055) + U.rand(-0.055, 0.055)) / 2;
    G.STOCKS.forEach(function (st) {
      var price = s.finance.mkt[st.code] || st.price;
      /* 均值回归锚点：初始价按年化2%增长，偏离越远拉力越强 */
      var anchor = st.price * Math.pow(1.02, Math.max(0, s.age - 22));
      var revert = U.clamp(-0.005 * Math.log(Math.max(0.05, price / anchor)), -0.022, 0.022);
      var ret = mktRet * (0.7 + st.vol * 2) + U.rand(-1, 1) * st.vol * 0.65 + st.drift / 24 + revert;
      ret = U.clamp(ret, -0.38, 0.40);
      price = Math.max(0.5, Math.round(price * (1 + ret) * 100) / 100);
      s.finance.mkt[st.code] = price;
      s.finance.mktChg[st.code] = ret;
    });

    /* ---- 房产维护/租金 ---- */
    s.finance.houses.forEach(function (h) {
      var op = Math.round(h.value * G.FIN.houseMaintainRate / 12);
      var rent = h.rented ? Math.round(h.value * G.FIN.rentYield / 12) : 0;
      s.st.money += rent - op;
      h.rent = Math.round(h.value * G.FIN.rentYield / 12);
    });
    /* ---- 车辆养护 ---- */
    s.finance.cars.forEach(function (c) { s.st.money -= Math.round(c.upkeep / 12); });

    /* ---- 生活开支 ---- */
    if (s.job && s.job.cat === 'military') cost = Math.round(cost * (s.job.id === 'soldier' ? 0.25 : 0.55)); /* 部队包吃住 */
    var familyCost = s.marriage ? cost * 0.65 : 0;
    var childCost = (s.children || []).filter(function (c) { return c.age < 22; }).length * cost * 0.58; /* v10 子女成本真实化 */
    /* 无自住房成年人的房租（自住与出租互斥:唯一住房出租后仍需租房,不能双吃） */
    if (s.age >= 22 && !G.isStudent(s) && !(s.finance.houses || []).some(function (h) { return !h.rented; }) && !(s.job && s.job.cat === 'military')) childCost += cost * ({ 1: 1.35, 2: 1.1, 3: 0.92, 4: 0.75, 5: 0.6 }[s.loc.tier] || 0.85); /* v10 房租按城市分档 */
    /* 富裕家庭生活方式成本：资产越大日常开销越高（边际收益递减的一部分） */
    if (s.age >= 18 && s.st.money > 1200000) childCost += Math.min(150000, (s.st.money - 1200000) * 0.0065); /* 批次5 富裕生活方式成本提前触发 */
    /* v7 消费升级:家庭支出随收入增长,储蓄率不再结构性过高 */
    if (s.age >= 22 && income > 0) childCost += Math.max(0, income * 0.47 - (cost + familyCost + childCost)) * 0.88; /* 批次5 消费随收入升级,储蓄率回归现实 */
    if ((s.age < 18 || ['primary', 'junior', 'high', 'vocational', 'tech'].indexOf(s.phase) >= 0) && !s.job && !s.biz && !s.marriage) {
      /* 未成年/基础教育在校：生活开支由家庭账户承担，个人现金不扣成负数 */
      s.fam.childCostTotal = (s.fam.childCostTotal || 0) + cost;
      if (s.st.money < 0) s.st.money = 0;
    } else {
      s.st.money -= (cost + familyCost + childCost);
    }

    /* ---- 健康与压力：随工作/学业/年龄真实变化，不再恒定 100/0 ---- */
    var age = s.age;
    var stressDelta = -1.6;
    if (s.biz) stressDelta += 2.0;
    else if (s.job) stressDelta += age > 30 ? 1.75 : 1.65;
    else if (s.phase === 'college' || s.phase === 'grad') stressDelta += 1.4;
    else if (G.isStudent(s)) stressDelta += 0.5; /* v17 在校学业压力,不按成年待业计 */
    else if (age >= 18 && !s.flags.retired) stressDelta += 1.3;
    if (s.flags.retired) stressDelta -= 1.2;
    if (s.st.money < 0) stressDelta += 0.4;
    /* 压力越高自我调节越强，避免单调冲到 100 把人压垮 */
    if (s.st.stress > 60) stressDelta -= (s.st.stress - 60) * 0.02;
    s.st.stress = U.clamp(s.st.stress + stressDelta, 0, 100);
    var hpHit = age > 50 ? (age - 50) * 0.011 : 0;
    if (s.st.stress > 70) hpHit += (s.st.stress - 70) * 0.009;
    if (s.attrs.con < 35) hpHit += 0.06;
    if (s.attrs.con > 72) hpHit *= 0.7;
    var hpGain = (s.st.stress < 40 ? 0.5 : s.st.stress < 70 ? 0.32 : 0.15) * (age < 45 ? 1.2 : age < 65 ? 0.8 : 0.5);
    s.st.hp = (s.flags && s.flags.martyr) ? 0 : U.clamp(s.st.hp - hpHit + hpGain, 0, 100); /* 烈士不回血复活 */

    /* ---- 婚外情风险 ---- */
    if (s.affair) {
      s.affair.months++;
      var affairP = 0.035 + (s.affair.risk || 0.4) * 0.06 + s.affair.months * 0.004 + ((s.marriage && s.marriage.rel < 45) ? 0.04 : 0);
      if (s.marriage && U.chance(affairP)) exposeAffair(s, true);
    }
    /* ---- 婚姻关系 ---- */
    if (s.marriage) {
      /* 感情均值回归：长期相处有惯性，经营（陪伴/旅行/沟通）可把均衡点抬高 */
      var mYears = marriageYears(s);
      var relEq = 50 + /* v10 均衡点拉开:优质配偶稳,差配偶有真实波折 */ ((s.marriage.mor || 55) - 50) * 0.28 + ((s.marriage.eq || 55) - 50) * 0.18 +
        Math.min(6, mYears * 0.22) - Math.max(0, s.st.stress - 55) * 0.16 + (s.marriage.compat || 0) + (ensureV4(s).coupleBoost || 0);
      s.marriage.rel = U.clamp(s.marriage.rel + (relEq - s.marriage.rel) * 0.045 + U.rand(-2.2, 2.2), 0, 100);
      if (ensureV4(s).coupleBoost) ensureV4(s).coupleBoost = Math.max(0, ensureV4(s).coupleBoost - 0.15); /* v10 经营婚姻降噪 */
      /* 配偶出轨：概率大幅降低，且与感情/年龄/品德强挂钩（感情好时近乎不会发生） */
      var spAge = s.marriage.age || s.age;
      var cheatP = s.marriage.rel >= 70 ? 0.0004 : s.marriage.rel >= 55 ? 0.0012 :
        s.marriage.rel >= 40 ? 0.004 : s.marriage.rel >= 25 ? 0.010 : 0.020; /* v10 */
      cheatP *= spAge < 30 ? 1.2 : spAge < 45 ? 1 : spAge < 60 ? 0.55 : spAge < 75 ? 0.22 : 0.08;
      cheatP *= (s.marriage.mor || 55) >= 75 ? 0.45 : (s.marriage.mor || 55) < 40 ? 1.9 : 1;
      if ((s.marriage.cha || 50) > 86) cheatP *= 1.35;
      if (!s.marriage.cheat && U.chance(cheatP)) {
        s.marriage.cheat = { startYear: s.date.y, months: 0 };
        addLog(s, 'family', '你隐约感觉' + s.marriage.name + '最近行踪有些反常，但还没有确凿证据。');
      }
      if (s.marriage && s.marriage.cheat) {
        s.marriage.cheat.months++;
        if (s.marriage.cheat.months > 6 && U.chance(0.09)) {
          /* 对方悄悄结束了关系，你始终被蒙在鼓里，只是感情淡了一点 */
          s.marriage.cheat = null;
          s.marriage.rel = U.clamp(s.marriage.rel - 5, 0, 100);
        } else if (U.chance(0.065)) exposeAffair(s, false);
      }
      if (s.marriage && s.marriage.rel < 32 && !s.pending && (ensureV4(s).lastCrisisYear || 0) <= s.date.y - 2 && U.chance(0.03)) { /* v10 */
        ensureV4(s).lastCrisisYear = s.date.y;
        s.pending = {
          kind: 'choice', eyebrow: '婚 姻 危 机', title: '走到尽头了吗',
          desc: '你们已经很久没有好好说过话了。',
          options: [
            { t: '努力挽回', d: '再试一次', fx: { rel: 12, stress: 8, mor: 1 }, res: '你们认真地谈了一晚上，决定再试试。' },
            { t: '离婚', d: '财产对半分', res: '你们办理了离婚手续。', special: 'divorce' }
          ],
          onPick: function (i, opt) { if (opt.special === 'divorce') G.divorce(); }
        };
      }
    }

    /* ---- 贪污值过高：纪委 ---- */
    if (s.st.corr >= 70 && !(s.job && s.job.special === 'civil') && U.chance(0.06)) { /* v15 公务员统一走年度纪检,避免双套叠加 */
      var loss = Math.round(Math.max(0, s.st.money) * 0.7);
      s.st.money -= loss;
      s.st.corr = U.clamp(s.st.corr - 40, 0, 100);
      s.st.rep -= 30;
      if (s.job && s.job.cat === 'gov') {
        addLog(s, 'corruption', '纪委立案审查，你被开除党籍和公职，违法所得被追缴 ' + U.money(loss) + ' 元。', true);
        s.job = null;
        s.phase = 'work';
        s.flags.expelled = true;
      } else {
        addLog(s, 'corruption', '你被立案调查，退赔 ' + U.money(loss) + ' 元。', true);
      }
    }

    /* 批次5 出身差异:父母首付资助——家庭财富决定能否啃老上车,贫困家庭无此选项 */
    if (!s.flags.parentHouseAid && s.age >= 25 && s.age <= 34 && s.fam && s.fam.father && s.fam.mother
        && (s.fam.father.alive || s.fam.mother.alive) && !(s.finance.houses || []).length
        && (s.fam.wealth || 0) >= 600000 && !s.pending) {
      s.flags.parentHouseAid = true;
      var aidAmt = Math.round(Math.min(800000, s.fam.wealth * 0.3) / 10000) * 10000;
      s.fam.wealth -= aidAmt;
      if (typeof s.fam.estateLeft === 'number') s.fam.estateLeft = Math.max(0, s.fam.estateLeft - aidAmt);
      s.st.money += aidAmt;
      addLog(s, 'family', '父母拿出积蓄资助你买房首付 ¥' + U.money(aidAmt) + '（' + (s.fam.clsName || '家庭') + '的底子，很多人没有）。', true);
    }
    /* ---- 晋升判定 ---- */
    if (s.job && !s.pending) tryPromote(s);

    /* ---- 债务 ---- */
    if (s.st.money < 0) s.st.money = Math.round(s.st.money * 1.004); /* v10 负现金计息,负债有代价 */
    if (s.st.money < -500000) s.st.money = -500000; /* v10 个人债务下限(创业者个人账户同样封底,公司现金独立) */
    if (s.st.money < -200000) {
      s.st.stress = U.clamp(s.st.stress + 10, 0, 100);
    }
    lifeMonthly(s); /* 批次3：自媒体/赡养月付/纠纷/保费/子女年度/迁居后果 */
    trackPeak(s);
    if (s.date.m === 1) G.checkAchievements(s);
  }

  /* 各行业月营收天花板（市场规模上限）：上市后放宽到 3 倍 */
  var BIZ_REV_CAP = { /* v10 抬高低赛道天花板，多数行业头部可达上市营收门槛 */
    catering: 650000, tea: 550000, ecom: 1100000, mcn: 1000000, software: 1800000,
    training: 700000, fitness: 450000, design: 600000, farm: 550000, logistics: 1100000,
    homestay: 550000, cafe: 450000, tech: 2500000
  };
  function bizRevCap(b) {
    var cap = BIZ_REV_CAP[b.typeKey] || 500000;
    return b.listed ? cap * 3 : cap;
  }
  G.bizRevCap = bizRevCap;
  function bizSaturation(b) {
    return U.clamp(1 - b.rev / bizRevCap(b), 0, 1);
  }

  function settleBiz(s) {
    var b = s.biz, t = G.bizByKey(b.typeKey);
    if (!b.employees) b.employees = [];
    if (!b.lastOps) b.lastOps = {};
    /* v13 金额兜底：旧档/异常值不得毒化工资、利润与个人现金 */
    b.rev = Math.max(3000, U.finite(b.rev, 3000)); b.cash = U.finite(b.cash, 0);
    b.totalProfit = U.finite(b.totalProfit, 0); b.val = Math.max(0, U.finite(b.val, 0));
    s.st.money = U.finite(s.st.money, 0);
    b.months++;
    var attr = (s.attrs[t.attr] - 40) / 120;
    var eqb = (s.attrs.eq - 40) / 240;

    /* 员工与部门贡献 */
    var staffGrowth = 0, staffMargin = 0, payroll = 0, corpSocial = 0;
    b.employees.forEach(function (e) {
      e.months = (e.months || 0) + 1;
      var sk = (e.skill || 60) / 100;
      if (e.dept === 'tech') { staffGrowth += 0.035 * sk; staffMargin += 0.008 * sk; }
      else if (e.dept === 'market') { staffGrowth += 0.075 * sk; }
      else if (e.dept === 'ops') { staffMargin += 0.020 * sk; }
      else if (e.dept === 'finance') { staffMargin += 0.014 * sk; }
      else if (e.dept === 'hr') { staffGrowth += 0.012; }
      e.salary = Math.max(0, U.finite(e.salary, 6000)); e.skill = U.clamp(U.finite(e.skill, 60), 1, 100);
      payroll += e.salary;
      corpSocial += Math.round(e.salary * G.SOCIAL_EMPLOYER_RATE);
    });
    b.payrollMonth = payroll;
    b.socialMonth = corpSocial;
    b.fixedCostMonth = Math.round((2500 + (b.stage || 0) * 6500 + b.employees.length * 600) * (s.loc.tier <= 2 ? 1.7 : s.loc.tier === 3 ? 1.15 : 0.8)); /* 固定成本:房租水电物业 */
    b.mktFatigue = Math.max(0, U.finite(b.mktFatigue, 0) * 0.82); /* 营销疲劳衰减 */
    b.empContribution = Math.round(b.employees.reduce(function (a, e) { return a + (e.skill || 60) * Math.max(0, U.finite(e.salary, 0)) * 0.011; }, 0)); /* 员工贡献显性化 */
    if (b.partner) { staffGrowth += 0.02 * (b.partner.skill / 100); staffMargin += 0.006 * (b.partner.skill / 100); }
    if (b.successor) staffGrowth += ((b.successorTalent || 60) - 60) / 4000;

    /* 增长随市场饱和衰减 + 竞争侵蚀：营收越接近行业天花板，增长越慢甚至倒退 */
    var sat = bizSaturation(b);
    var growthM = (t.growth + (b.growthBoost || 0) + staffGrowth + attr * 0.12 + eqb * 0.08) / 12;
    growthM *= 1.18 * (0.18 + 0.82 * Math.pow(sat, 1.15)); /* v10 饱和衰减放缓,头部仍能增长 */
    var decayM = 0.0016 + (b.stage || 0) * 0.0006 + Math.min(0.004, Math.max(0, b.months - 120) * 0.00004);
    var shock = U.rand(-t.risk, t.risk) * 0.28; /* v10 月度冲击收窄,存活率上调 */
    b.rev = Math.max(3000, b.rev * (1 + growthM - decayM + shock));
    /* 超过天花板的部分会被竞争迅速蚕食 */
    var capNow = bizRevCap(b);
    if (b.rev > capNow) b.rev = capNow + (b.rev - capNow) * 0.45;
    /* 年度经营逆风：行业下行/大客户流失/政策变化，规模越大概率越高 */
    if (b.months % 12 === 0 && b.months > 0) {
      var downP = 0.07 + (b.stage || 0) * 0.015; /* v10 经营逆风再下调 */
      if (U.chance(0.02)) { /* v10 经营危机再下调 */
        var crisisDrop = U.rand(0.30, 0.45);
        b.rev = Math.max(3000, b.rev * (1 - crisisDrop));
        b.cash -= Math.round(b.rev * U.rand(0.3, 0.7));
        addLog(s, 'work', '【经营危机】行业寒冬叠加核心客户流失，' + b.typeName + '营收暴跌约 ' + Math.round(crisisDrop * 100) + '%，现金流吃紧。', true);
        s.st.stress = U.clamp(s.st.stress + 12, 0, 100);
      } else if (U.chance(downP)) {
        var drop = U.rand(0.10, 0.28);
        b.rev = Math.max(3000, b.rev * (1 - drop));
        addLog(s, 'work', '今年市场竞争加剧，' + b.typeName + '营收下滑约 ' + Math.round(drop * 100) + '%，你不得不收缩战线。', true);
      }
    }
    /* 规模越大管理成本越高，毛利率被摊薄 */
    var scaleDrag = b.rev > 100000 ? Math.log(b.rev / 100000) / Math.LN10 * 0.022 : 0;
    var marginNow = U.clamp(t.margin + (b.marginBonus || 0) + staffMargin - scaleDrag + U.rand(-0.10, 0.10), 0.04, 0.52);
    var profit = Math.round(U.finite(b.rev * marginNow + (b.empContribution || 0) * 0.35 - payroll - corpSocial - (b.fixedCostMonth || 0), 0)); /* 员工贡献兑现+固定成本扣除 */
    b.totalProfit += profit;
    if (profit >= 0) {
      /* 创始人分红:先按持股比例分配(融资稀释真实影响分红),再按累进税 */
      var personal = Math.round(profit * (b.listed ? 0.22 : 0.28) * U.clamp(U.finite(b.equity, 100), 0, 100) / 100 * (b.partner ? (1 - b.partner.share / 100) : 1)); /* 合伙人分红让出 */
      var bizTax = Math.round(Math.min(personal, 100000) * 0.20 +
        Math.min(Math.max(personal - 100000, 0), 200000) * 0.35 +
        Math.max(personal - 300000, 0) * 0.45);
      b.cash += profit - personal;
      s.st.money += personal - bizTax;
      b.ownerIncomeMonth = personal - bizTax;
      b.ownerTaxMonth = bizTax;
    } else {
      b.cash += profit;
      b.ownerIncomeMonth = 0;
      b.ownerTaxMonth = 0;
    }
    var ar = b.rev * 12;
    var newStage = b.listed ? 4 : (ar < 1200000 ? 0 : ar < 3000000 ? 1 : ar < 6000000 ? 2 : 3); /* v10 阶段与上市门槛对齐 */
    if (newStage > b.stage) {
      b.stage = newStage;
      addLog(s, 'work', '你的公司进入' + G.BIZ_STAGE_NAMES[newStage] + '，年营收约 ' + U.money(ar) + ' 元，估值约 ' + U.money(b.val) + ' 元。', true);
      if (newStage === 3 && !b.ipoHinted) {
        b.ipoHinted = true;
        addLog(s, 'work', '公司年营收已达到上市门槛（' + U.money(G.BIZ_IPO.minArr) + ' 元），可在「公司模块」中申请上市。', true);
      }
    }
    if (!b.listed && !b.ipoNearHinted && ar >= G.BIZ_IPO.minArr * 0.8) {
      b.ipoNearHinted = true;
      addLog(s, 'work', '公司年营收已达上市门槛的八成（约 ' + U.money(ar) + ' / ' + U.money(G.BIZ_IPO.minArr) + ' 元），再冲一把就能申请上市。记得提前扩充团队、保持累计盈利。', true);
    }
    b.val = Math.min(Math.round(b.rev * 12 * 3.2),
      Math.max(Math.round(Math.max(0, b.cash)), Math.round(b.rev * 12 * Math.max(0.08, t.margin + (b.marginBonus || 0)) * (1 + b.stage * 0.4) * (1 + (b.brand || 0) * 0.004 + (b.tech || 0) * 0.004))));
    if (s.job && s.job.special === 'biz') {
      s.job.rankName = b.listed ? '上市公司董事长' : ['创业起步', '小店老板', '公司创始人', '集团董事长', '上市公司董事长'][Math.min(4, b.stage)];
      s.job.salary = 0;
    }
    if (b.cash < 0 && b.employees.length && U.chance(0.3)) {
      var quitter = b.employees.pop();
      addLog(s, 'work', '公司账上现金为负，' + quitter.name + '（' + quitter.deptName + '）选择了离职。', true);
    }
    b.negMonths = b.cash < 0 ? (b.negMonths || 0) + 1 : 0;
    if (b.cash < -300000 || b.negMonths >= 10) { /* v10 破产容忍度提高,给融资自救留时间 */
      addLog(s, 'work', '资金链彻底断裂，' + b.typeName + '破产清算，' + (b.employees.length ? '员工全部遣散，' : '') + '你背上了债务。', true);
      s.st.money -= Math.min(300000, Math.max(0, -b.cash));
      s.st.stress = U.clamp(s.st.stress + 25, 0, 100);
      s.flags.bizFail = true;
      s.flags.bizFailCount = (s.flags.bizFailCount || 0) + 1; /* v10 东山再起经验 */
      addLog(s, 'work', '这次创业失败成了宝贵经验：再次创业可享小额担保贷款（启动资金打七折），且经营增长有经验加成。');
      s.biz = null;
      if (s.job && s.job.special === 'biz') s.job = null;
    }
  }

  /* v4 年度：配偶老去/纪念日/孙辈/疾病意外/财富侵蚀/退休事件。返回 true 表示已死亡 */
  function yearlyV4(s) {
    var v = ensureV4(s);
    /* ---- 配偶：年龄、退休、纪念日、丧偶 ---- */
    if (s.marriage) {
      var m = s.marriage;
      if (typeof m.age !== 'number') m.age = s.age;
      else m.age++;
      if (m.age >= 60 && !m.retiredSp) {
        m.retiredSp = true;
        m.income = Math.round((m.income || 0) * 0.55);
        addLog(s, 'family', m.name + '办理了退休，今后每月养老金约 ' + U.money(m.income) + ' 元并入家庭账户。');
      }
      var yrs = marriageYears(s);
      trackLongestMarriage(s);
      var milestones = { 10: '锡婚', 20: '瓷婚', 25: '银婚', 30: '珍珠婚', 40: '红宝石婚', 50: '金婚', 60: '钻石婚' };
      m.annivSeen = m.annivSeen || {};
      if (milestones[yrs] && !m.annivSeen[yrs]) {
        m.annivSeen[yrs] = true;
        m.rel = U.clamp(m.rel + 6, 0, 100);
        addLog(s, 'family', '你和' + m.name + '结婚 ' + yrs + ' 周年——' + milestones[yrs] + '。一家人拍了张全家福，感情又深了一层。', true);
        if (yrs === 25 || yrs === 50) s.honors.push({ name: milestones[yrs] + '（与' + m.name + '结婚' + yrs + '年）', year: s.date.y, age: s.age });
        if (yrs >= 50) v.goldenWedding = true;
        if (G.toast) G.toast(milestones[yrs] + '快乐！', 'good');
      }
      var spDeathP = m.age < 55 ? 0.0012 : m.age < 65 ? 0.004 : m.age < 75 ? 0.012 : m.age < 85 ? 0.035 : m.age < 95 ? 0.09 : 0.18;
      if ((m.mor || 55) > 70) spDeathP *= 0.85;
      if (U.chance(spDeathP)) {
        trackLongestMarriage(s);
        var spName = m.name, spYrs = yrs;
        trackPeak(s);
        v.widowed++;
        v.lastSpouseName = spName;
        recordMarriageEnd(s, spName, 'widowed');
        s.marriage = null;
        s.affair = null;
        s.st.stress = U.clamp(s.st.stress + 18, 0, 100);
        s.st.hp = U.clamp(s.st.hp - 4, 0, 100);
        var legacy = spYrs >= 10 ? U.int(30000, 150000) : 0;
        if (legacy) s.st.money += legacy;
        addLog(s, 'family', '相伴 ' + spYrs + ' 年的' + spName + '去世了。' + (legacy ? '对方留下的积蓄约 ' + U.money(legacy) + ' 元并入你的账户。' : '') + '家里一下子安静了下来。', true);
        if (G.toast) G.toast(spName + '去世了', 'bad');
      }
    }
    /* ---- 孙辈：单轨计数，出生只在子女成年人生线（已婚才生育）记 adult.kids，这里只同步缓存 ---- */
    syncGrandchildren(s);
    /* ---- 疾病：与年龄/压力/体质/职业/体检相关 ---- */
    if (s.age >= 35 && !s.dead) {
      var disP = s.age < 50 ? 0.028 : s.age < 65 ? 0.055 : s.age < 80 ? 0.095 : 0.13;
      if (s.st.stress > 70) disP *= 1.5;
      if (s.st.hp < 50) disP *= 1.4;
      if (s.attrs.con < 40) disP *= 1.3;
      if (s.attrs.con > 72) disP *= 0.7;
      if (s.job && /construction|driver|sailor|rider|courier|factory|miner/.test(s.job.id || '')) disP *= 1.25;
      if (v.lastCheckupYear && s.date.y - v.lastCheckupYear <= 2) disP *= 0.75;
      if (U.chance(disP)) {
        var pool = s.age < 55 ? ['高血压', '腰椎间盘突出', '脂肪肝', '糖尿病', '胃溃疡']
          : s.age < 70 ? ['高血压', '糖尿病', '冠心病', '脑梗塞', '慢性支气管炎', '骨关节炎']
          : ['冠心病', '脑卒中', '恶性肿瘤', '肺炎', '帕金森病', '髋部骨折', '阿尔茨海默病'];
        var dName = U.pick(pool);
        var sevRoll = Math.random();
        var sev = sevRoll < 0.58 ? 1 : sevRoll < 0.90 ? 2 : 3;
        var cost = sev === 1 ? U.int(5000, 30000) : sev === 2 ? U.int(30000, 120000) : U.int(100000, 420000);
        var hpLoss = sev === 1 ? U.int(4, 8) : sev === 2 ? U.int(10, 18) : U.int(20, 36);
        cost = Math.min(U.finite(cost, 0), Math.max(0, U.finite(s.st.money, 0)) + 200000); /* v10 重病可因病返贫 */
        var settleD = medicalSettle(s, cost, 'disease', dName, sev); /* 批次3：医保报销+商业保险理赔 */
        s.st.money = U.finite(s.st.money, 0) - settleD.net;
        s.st.hp = U.clamp(s.st.hp - hpLoss, 0, 100);
        s.st.stress = U.clamp(s.st.stress + sev * 4, 0, 100);
        v.diseases.push({ name: dName, year: s.date.y, age: s.age, sev: sev });
        addLog(s, 'health', '你被确诊' + dName + (sev === 3 ? '，病情较重，住院治疗了很久' : sev === 2 ? '，住院治疗了一段时间' : '，门诊调理中') +
          '，医疗总费用约 ' + U.money(cost) + ' 元' + (settleD.note ? '，' + settleD.note : '（' + settleD.type + '，无报销）') +
          (settleD.net >= 0 ? '，自付 ¥' + U.money(settleD.net) : '，理赔超出医疗费，净到账 ¥' + U.money(-settleD.net)) + '，健康下降。', sev >= 2);
        if (s.st.hp <= 0) { die(s, (sev >= 3 && !/骨关节炎|腰椎|高血压|脂肪肝|胃溃疡|支气管炎/.test(dName)) ? '因' + dName + '去世' : '因病去世'); return true; }
      }
    }
    /* ---- 意外 ---- */
    if (s.age >= 16 && !s.dead) {
      var accP = 0.0035;
      if (s.job && /construction|driver|sailor|rider|courier|factory/.test(s.job.id || '')) accP += 0.007;
      if (s.st.stress > 82) accP += 0.0025;
      if (s.age > 76) accP += 0.008;
      if (U.chance(accP)) {
        var accName = s.age > 76 ? U.pick(['在家中跌倒骨折', '外出时摔伤']) :
          U.pick(['交通事故受伤', '工作中意外受伤', '运动时韧带撕裂', '高处坠落受伤']);
        if (U.chance(0.07)) { die(s, '意外事故（' + accName.replace(/受伤|骨折|摔伤|撕裂/g, '') + '）'); return true; }
        var accCost = U.int(8000, 90000);
        var accGross = Math.min(accCost, Math.max(0, s.st.money) + 30000);
        var settleA = medicalSettle(s, accGross, 'accident', accName, 2); /* 批次3：医保+意外险 */
        s.st.money -= settleA.net;
        s.st.hp = U.clamp(s.st.hp - U.int(8, 20), 0, 100);
        addLog(s, 'health', '你' + accName + '，治疗康复总费用约 ' + U.money(accGross) + ' 元' + (settleA.note ? '，' + settleA.note : '') +
          (settleA.net >= 0 ? '，自付 ¥' + U.money(settleA.net) : '，理赔净到账 ¥' + U.money(-settleA.net)) + '，健康受损。', true);
        if (/交通事故/.test(accName) && s.age >= 18 && U.chance(0.65)) {
          spawnDispute(s, 'traffic', Math.round(accGross * U.rand(0.8, 1.6)), '肇事方及保险公司', '交通事故责任认定对方主责，你的医疗与误工损失可向对方索赔。');
        }
        if (s.st.hp <= 0) { die(s, '因意外重伤去世'); return true; }
      }
    }
    /* v10 晚年照护费:78岁后逐年上升,有配偶/成年子女分担 */
    if (s.age >= 78 && !s.dead) {
      var care = 10000 + (s.age - 78) * 2500;
      if (s.marriage) care *= 0.6;
      if ((s.children || []).some(function (c) { return c.age >= 26; })) care *= 0.8;
      care = Math.round(care);
      s.st.money -= care;
      if (s.age % 3 === 0) addLog(s, 'health', '年纪大了，护工、康复与日常照护一年花了约 ' + U.money(care) + ' 元。');
    }
    /* ---- 巨额资产年度侵蚀：管理费/通胀/慈善与人情往来，边际收益递减 ---- */
    var nwNow = G.netWorth(s);
    if (nwNow > 10000000 && s.st.money > 0) {
      var erosion = Math.round(Math.min(Math.max(nwNow - 10000000, 0), 40000000) * 0.005 +
        Math.min(Math.max(nwNow - 50000000, 0), 450000000) * 0.010 +
        Math.max(nwNow - 500000000, 0) * 0.02);
      erosion = Math.min(erosion, Math.max(0, s.st.money));
      if (erosion > 0) {
        s.st.money -= erosion;
        if (erosion >= 100000) addLog(s, 'event', '资产规模庞大，今年的资产管理、通胀侵蚀与人情往来支出约 ' + U.money(erosion) + ' 元。');
      }
    }
    /* ---- 养老金逐年上调 ---- */
    if (s.flags.retired && s.pension) s.pension = Math.round(s.pension * 1.02);
    /* ---- 退休年度事件 ---- */
    if (s.flags.retired && !s.pending && U.chance(0.20)) { /* v10 弹窗减负(自动汇总) */
      var retireEvents = [
        { title: '老友聚会', desc: '几位老同事约你去茶馆叙旧，聊起当年一起奋斗的日子。', opts: [
          { t: '欣然赴约', d: '心情舒畅', fx: { stress: -10, hp: 2 }, res: '你们聊了一下午，笑声不断。' },
          { t: '婉拒，在家休息', d: '清净自在', fx: { stress: -4 }, res: '你在家听了一下午戏。' } ] },
        { title: '社区活动', desc: '社区邀请你参加老年书画展/合唱团。', opts: [
          { t: '报名参加', d: '结识新朋友', fx: { stress: -8, rep: 3, eq: 1 }, res: '你的作品/歌声得到了大家的称赞。' },
          { t: '算了，看看电视', d: '省力', fx: { stress: -3 }, res: '平平淡淡的一天。' } ] },
        { title: '子女回家', desc: '孩子带着家人回来看你，家里一下子热闹起来。', opts: [
          { t: '亲自下厨做一桌菜', d: '天伦之乐', fx: { stress: -12, hp: 2, money: -2000 }, res: '一家人吃得热热闹闹。' },
          { t: '给孙辈包个红包', d: '破费一点', fx: { stress: -8, money: -5000 }, res: '孩子们笑开了花。' } ] },
        { title: '体检报告', desc: '年度体检报告出来了，医生叮嘱你注意血压和作息。', opts: [
          { t: '认真遵医嘱调理', d: '健康优先', fx: { hp: 5, money: -3000 }, res: '你开始规律作息、清淡饮食。' },
          { t: '没当回事', d: '老样子', fx: { hp: -2 }, res: '你把报告塞进了抽屉。' } ] },
        { title: '旅游邀约', desc: '老年旅行团推出一条山水线路，价格实惠。', opts: [
          { t: '报名出发', d: '花费约1万元', fx: { stress: -16, hp: 3, money: -10000 }, res: '山清水秀，你拍了很多照片。' },
          { t: '在家门口转转', d: '不花钱', fx: { stress: -6, hp: 1 }, res: '公园里的花开得正好。' } ] }
      ];
      var retirePool = retireEvents.filter(function (e) {
        if (e.title === '子女回家') return (s.children || []).length > 0;
        return true;
      });
      var ev = U.pick(retirePool);
      if (ev.title === '子女回家' && !syncGrandchildren(s)) {
        ev = { title: ev.title, desc: ev.desc, opts: ev.opts.filter(function (o) { return !/孙辈/.test(o.t); }) };
      }
      s.pending = {
        kind: 'choice', eyebrow: '退 休 生 活', title: ev.title, desc: ev.desc,
        options: ev.opts,
        onPick: function (i, opt) {
          if (opt.fx) G.applyFx(s, opt.fx);
          v.retireActs++;
          addLog(s, 'family', '退休生活 · ' + ev.title + '：' + (opt.res || opt.t), false);
        }
      };
    }
    /* ---- 创业者高龄提醒交棒 ---- */
    if (s.biz && s.age >= 68 && s.age % 3 === 0) {
      addLog(s, 'work', '你已年过古稀仍在经营公司。可以在「主动行动」中选择「交棒退休」，出售股权安享晚年。');
    }
    trackPeak(s);
    G.checkAchievements(s);
    return false;
  }

  /* ---------------- 年度结算 ---------------- */
  function yearlySettle(s) {
    if (s.flags && s.flags.martyr && !s.dead) { die(s, '因公牺牲（烈士）'); return; }
    /* 百岁上限先行判定:不被年度事件/退休/天花板弹窗等后续逻辑截断,保证自然结束 */
    if (s.age >= 100) return die(s, '寿终正寝');
    if (s.age < 16 && s.phase !== 'work' && s.phase !== 'dropout') growYear(s);

    parentsYearly(s); /* 批次3：父母年龄/健康衰减/疾病/照护链/丧葬/继承 */

    (s.children || []).forEach(function (c) { c.age = s.date.y - c.birthYear; });

    if (s.job) {
      var perfRaw = 55 + s.attrs.int * 0.2 + s.attrs.eq * 0.15 + U.rand(-15, 20);
      s.job.perf = Math.round(U.clamp((s.job.perf || perfRaw) * 0.7 + perfRaw * 0.3, 0, 100)); /* v7 考核惯性 */
      if (s.job.perf < 45 && U.chance(0.25)) {
        addLog(s, 'work', '年度考核不合格，被通报批评。');
        s.st.rep = U.clamp(s.st.rep - 3, -50, 100);
      }
      /* v15 公务员年度考核等次与奖惩 */
      if (s.job.special === 'civil' && !s.flags.retired) {
        var cj = s.job;
        var grade = cj.perf >= 85 ? '优秀' : cj.perf >= 60 ? '称职' : cj.perf >= 45 ? '基本称职' : '不称职';
        if (cj.lastDisciplineYear === s.date.y && grade === '优秀') grade = '称职'; /* 受处分当年不得评优 */
        cj.lastGrade = grade; cj.lastGradeYear = s.date.y;
        cj.gradeCounts = cj.gradeCounts || {};
        cj.gradeCounts[grade] = (cj.gradeCounts[grade] || 0) + 1;
        if (grade === '优秀') {
          cj.excellentStreak = (cj.excellentStreak || 0) + 1;
          var award = cj.excellentStreak >= 3 ? '记三等功' : '嘉奖';
          if (cj.excellentStreak >= 3) cj.excellentStreak = 0;
          s.honors.push({ name: award, year: s.date.y, age: s.age });
          s.st.money += Math.round((cj.salary || 0) * 0.5); /* 优秀绩效奖金 */
          s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
          addLog(s, 'work', '年度考核优秀，你获得' + award + '，记入干部档案，晋升考察优先。', true);
        } else {
          cj.excellentStreak = 0;
          if (grade === '不称职') {
            cj.badStreak = (cj.badStreak || 0) + 1;
            addLog(s, 'work', '年度考核不称职：当年不晋升职务职级' + (cj.badStreak >= 2 ? '，连续两年不称职，组织将你降职级使用。' : '，组织对你诫勉谈话。'), true);
            if (cj.badStreak >= 2) {
              cj.badStreak = 0;
              if (cj.rankI > 0) { cj.rankI--; cj.months = 0; cj.salaryFloor = 0; cj.lv = Math.min(27, (cj.lv || 20) + 1);
                if (cj.posI >= 0 && cj.rankI < G.CIVIL_POSITIONS[cj.posI].rankNeed) { cj.posI--; cj.posMonths = 0; cj.concurrent = []; }
                refreshCivilJob(cj); }
              addLog(s, 'work', '连续两年考核不称职，你被降为' + cj.rankTitle + '，月薪 ' + U.money(cj.salary) + ' 元。', true);
            }
          } else if (grade === '基本称职') {
            cj.badStreak = 0;
            addLog(s, 'work', '年度考核基本称职，组织提醒你改进工作作风。');
          } else cj.badStreak = 0;
        }
      }
      /* v16 企业绩效考核：不达标先预警进改进期，改进期仍不达标才辞退并付2n+1，不再随机无预警裁员 */
      if (isCompanyJob(s.job) && !s.job.probation && !s.flags.retired && s.age < 60) {
        G.companyPerformanceReview(s);
      }
      /* v10 裁员/停滞通道:仅非企业岗位保留原通道,体制内基本稳定 */
      if (s.job && !isCompanyJob(s.job) && s.job.special !== 'civil' && s.job.special !== 'biz' && s.job.cat !== 'military' && !s.flags.retired && s.age < 60) {
        var layP = s.job.cat === 'skill' || s.job.cat === 'free' ? 0.028 : s.job.cat === 'enterprise' ? 0.012 : 0.002;
        if (s.age >= 45) layP *= 1.8;
        if ((s.job.perf || 70) < 50) layP *= 2;
        if (U.chance(layP)) {
          G.snapshotJob(s);
          addLog(s, 'work', '公司经营调整，你被裁员了。' + (s.age >= 45 ? '这个年纪再找工作，明显比年轻时难。' : '你收拾东西离开，准备重新找工作。'), true);
          var laySalary = s.job.salary || 6000, layCompany = s.job.company || s.job.org || '公司';
          s.job = null; s.phase = 'work';
          s.flags.laidOff = (s.flags.laidOff || 0) + 1;
          s.st.stress = U.clamp(s.st.stress + 12, 0, 100);
          if (U.chance(0.4)) spawnDispute(s, 'labor', Math.round(laySalary * U.rand(1, 2.5)), layCompany, '公司裁员未依法支付经济补偿。');
        }
      }
    }

    /* 资产年度变化：房价、车价 */
    s.finance.houses.forEach(function (h) {
      h.value = Math.round(h.value * (1 + U.rand(-0.035, 0.04)));
    });
    s.finance.cars.forEach(function (c) {
      c.value = Math.round(c.value * (1 - G.FIN.carDepreciation));
      if (c.value < c.buyPrice * 0.12) c.value = Math.round(c.buyPrice * 0.12);
    });

    if (s.age > 55 && U.chance(0.05)) {
      s.st.hp = U.clamp(s.st.hp - U.int(4, 12), 0, 100);
      var hospGross = U.int(10000, 80000);
      var settleH = medicalSettle(s, hospGross, 'disease', '', 2);
      s.st.money -= settleH.net;
      addLog(s, 'health', '身体检查出问题，住院治疗了一段时间，医疗总费用约 ¥' + U.money(hospGross) + (settleH.note ? '，' + settleH.note + '，自付 ¥' + U.money(Math.max(0, settleH.net)) : '（无报销，全自费）') + '。');
    }

    /* 成年后运气也有成长途径：每年有机会积累一点好运，并写明变化 */
    if (s.age >= 16 && U.chance(0.35)) {
      var luckGain = Math.round(U.rand(0.1, 0.4) * 10) / 10;
      applyFx(s, { luck: luckGain });
      addLog(s, 'event', U.pick(['这一年顺顺当当，运气悄悄攒下了一点。', '今年遇到的贵人不少，事事有人搭把手。', '这一年没什么大风浪，平平安安就是福。', '今年几次化险为夷，你觉得自己的运气在变好。']) + ' 【变化】运气+' + luckGain + '。');
    }
    /* 随机年度事件（含职业专属事件，加权抽取） */
    if (s.age >= 16 && U.chance(0.26)) { /* v10 弹窗减负 */
      var ev = pickEvent(s, false);
      if (ev) openEventPending(s, ev, '人 生 事 件');
    }
    /* 党派成员每年获得少量党派认同积累；地区职务累积任职年限 */
    if (isPartyMember(s)) {
      G.syncPartyBranch(s);
      s.partyInfo.support = U.clamp(partySupportOf(s) + 1 + (s.partyInfo.role === '党支部书记' ? 2 : 0) + ((s.partyInfo.partyPos || -1) >= 0 ? 1 : 0), 0, 100);
      if (s.partyInfo.regionSince != null) s.partyInfo.regionYears = Math.max(0, s.date.y - s.partyInfo.regionSince);
    }
    /* 各党派每年持续发布政策，并检查公信力/执政党改选 */
    if (s.age >= 18 && !s.dead) {
      yearlyAutoPolicies(s);
      checkRulingElection(s, '年度政治评估');
    }
    /* 失业补助按年发放（已申领且未就业；找到工作即停） */
    if (s.unemployment && s.unemployment.applied) {
      if (s.job) stopUnemploymentOnJob(s);
      else if (!s.unemployment.stopped) payUnemployment(s, true);
    }
    /* 子女成长大事：征求父母意见 */
    if (!s.pending && s.children && s.children.length) checkChildMilestones(s);
    /* 党派势力博弈:只问相关人群(党派成员/体制内),老人/退休/港澳台不表态,五年冷却 */
    var coupRelevant = isPartyMember(s) || (s.job && (s.job.special === 'civil' || s.job.cat === 'gov' || s.job.cat === 'public'));
    if (!s.pending && coupRelevant && s.age >= 25 && s.age <= 65 && !s.flags.retired && !G.isHMT(s) &&
        s.date.y - (ensureV4(s).lastCoupYear || 0) >= 5 && U.chance(0.06)) {
      ensureV4(s).lastCoupYear = s.date.y;
      politicsCoup(s);
    }

    if (yearlyV4(s)) return;
    v5Yearly(s);
    if (s.dead) return;
    /* 退休：B7 军衔对应退休年龄；A8 处级以上女干部60岁 */
    var retireAge = G.retireAgeOf(s);
    if (s.age >= retireAge && s.job && !s.flags.retired && s.job.special !== 'biz') {
      s.flags.retired = true;
      if (s.job.cat === 'military') finishMilService(s, s.job);
      var payYears = (s.social && s.social.months || 0) / 12;
      var baseRate = s.job.cat === 'gov' ? 0.55 : s.job.cat === 'military' ? 0.65 : 0.45;
      var rate = (s.job.cat === 'gov' || s.job.cat === 'military')
        ? Math.min(payYears < 10 ? 0.35 : 1, baseRate * Math.min(1, 0.55 + payYears / 30 * 0.45)) /* v15 缴费不足10年替代率封顶35% */
        : Math.min(baseRate, 0.25 + payYears * 0.007); /* v10 养老金与缴费年限挂钩,短缴/未参保明显更低 */
      var pension = payYears < 5 && s.job.cat !== 'gov' && s.job.cat !== 'military'
        ? Math.round(G.livingCost(s.loc.tier) * 0.55) /* 居民养老金 */
        : Math.round(s.job.salary * rate);
      s.retireJob = { name: s.job.name, org: s.job.org || s.job.company || '', rankName: s.job.rankName, cat: s.job.cat, posI: typeof s.job.posI === 'number' ? s.job.posI : -1, rankI: s.job.rankI || 0, special: s.job.special || '', orgType: s.job.orgType || '', orgLevel: s.job.orgLevel || 0, posTitle: s.job.posTitle || '', rankTitle: s.job.rankTitle || '', lv: s.job.lv || 0, salary: s.job.salary || 0, pension: pension, concurrent: (s.job.concurrent || []).slice() };
      s.job = null;
      s.phase = 'retired';
      s.pension = pension;
      addLog(s, 'work', '你办理了退休手续' + (s.retireJob.special === 'civil' ? '，以' + s.retireJob.org + '·' + s.retireJob.rankName + '退休' : '') + '，每月领取养老金约 ' + U.money(pension) + ' 元（缴费年限约' + Math.round(payYears) + '年，替代率约' + Math.round(rate * 100) + '%）。退休后可在「退休生活」中安排返聘等活动。', true);
    }

    if (s.age >= 100) return die(s, '寿终正寝');
    if (s.st.hp <= 0) {
      if (s.flags && s.flags.martyr) return die(s, '因公牺牲（烈士）');
      var lastDis = ensureV4(s).diseases.slice(-1)[0];
      return die(s, (lastDis && lastDis.sev >= 3 && !/骨关节炎|腰椎|高血压|脂肪肝|胃溃疡|支气管炎/.test(lastDis.name)) ? '因' + lastDis.name + '去世' : '因病去世');
    }
    /* 死亡率曲线：60岁后逐年上升，健康/压力/体质/婚姻状态显著影响，享年拉开但不劝退 */
    if (s.age >= 60) {
      var mp = s.age < 70 ? 0.0035 + (s.age - 60) * 0.0011
        : s.age < 80 ? 0.015 + (s.age - 70) * 0.0034
        : s.age < 90 ? 0.049 + (s.age - 80) * 0.0088
        : 0.137 + (s.age - 90) * 0.030;
      if (s.st.hp < 40) mp *= 1.8; else if (s.st.hp > 80) mp *= 0.6; else if (s.st.hp > 65) mp *= 0.82;
      if (s.st.stress > 75) mp *= 1.3;
      if (s.attrs.con > 72) mp *= 0.8; else if (s.attrs.con < 38) mp *= 1.25;
      if (s.marriage && s.marriage.rel > 60) mp *= 0.85;
      if (ensureV4(s).diseases.some(function (d) { return d.sev >= 3; })) mp *= 1.25;
      if (U.chance(mp)) {
        var causes = s.age >= 88 ? ['寿终正寝', '寿终正寝', '自然衰老', '因肺炎并发症去世']
          : s.age >= 78 ? ['自然衰老', '因冠心病去世', '因脑卒中去世', '因肺炎并发症去世', '寿终正寝']
          : ['因冠心病去世', '因脑卒中去世', '因恶性肿瘤去世', '因心肌梗死去世'];
        var disHist = ensureV4(s).diseases.slice(-1)[0];
        if (disHist && disHist.sev >= 3 && !/骨关节炎|腰椎|高血压|脂肪肝|胃溃疡|支气管炎/.test(disHist.name) && U.chance(0.4)) return die(s, '因' + disHist.name + '去世');
        return die(s, U.pick(causes));
      }
    }
  }

  function seenRecently(s, id) {
    var y = s.eventSeen && s.eventSeen[id];
    return y && (s.date.y - y) < 5;
  }
  function markSeen(s, id) {
    if (!s.eventSeen) s.eventSeen = {};
    s.eventSeen[id] = s.date.y;
  }

  function pickEvent(s, forDaily) {
    var AGE_DEFAULT = {
      school: [16, 26], work: [18, 75], gov: [22, 65], family: [22, 90],
      health: [16, 95], social: [14, 88], corruption: [24, 65]
    };
    var pool = G.EVENTS.filter(function (e) {
      var lim = AGE_DEFAULT[e.cat] || [16, 85];
      var min = e.minAge != null ? e.minAge : lim[0];
      var max = e.maxAge != null ? e.maxAge : lim[1];
      if (s.age < min || s.age > max) return false;
      if (e.id && seenRecently(s, e.id)) return false;
      if (e.cond && !e.cond(s)) return false;
      return true;
    });
    if (!pool.length) return null;
    if (forDaily) {
      var jp = pool.filter(function (e) { return e.jobId; });
      var cp = pool.filter(function (e) { return e.jobCat; });
      if (jp.length && U.chance(0.68)) return weighted(jp);
      if (cp.length && U.chance(0.5)) return weighted(cp);
      return null;
    }
    return weighted(pool);
  }

  function openEventPending(s, ev, eyebrow) {
    if (ev.id) markSeen(s, ev.id);
    s.pending = {
      kind: 'choice', eyebrow: eyebrow, logTag: ev.cat === 'gov' || ev.cat === 'corruption' ? ev.cat : 'event',
      title: ev.title, desc: fillText(s, ev.text),
      options: ev.opts.map(function (o) { return { t: o.t, d: o.d, note: o.note, fx: o.fx, res: o.res }; })
    };
  }

  function die(s, reason) {
    if (s.dead && s.pending && s.pending.kind === 'death') return;
    s.dead = true;
    s.phase = 'dead';
    s.deathYear = s.date.y;
    s.deathCause = reason;
    var v = ensureV4(s);
    trackPeak(s);
    var fj = G.finalJobOf(s);
    var finalJob = s.job ? s.job.rankName : (s.biz ? '经营' + s.biz.typeName : (fj ? ((s.flags.retired ? '退休' : '曾任') + '（' + fj.rankName + '）') : (s.age < 16 ? '未成年' : (G.isStudent(s) ? '在校学生' : '无')))); /* v10 */
    addLog(s, 'family', '你在' + s.age + '岁这年' + reason + '，人生落幕。', true);
    var nw = G.netWorth(s);
    var gl = s.generation || 1;
    /* 遗嘱捐赠结算（评语与继承金额受影响） */
    var donateAmt = 0;
    var deathShares = G.estateShares(s);
    if (nw > 0 && deathShares.donate > 0) {
      donateAmt = Math.round(nw * deathShares.donate);
      v.donated += donateAmt;
      if (deathShares.donate >= 0.20) s.honors.push({ name: '遗爱人间（捐赠' + U.money(donateAmt) + '元）', year: s.date.y, age: s.age });
      addLog(s, 'family', '按' + (v.will ? '遗嘱' : '法定继承（无配偶子女）') + '，你的遗产中约 ' + U.money(donateAmt) + ' 元（' + Math.round(deathShares.donate * 100) + '%）捐赠给社会公益事业。', true);
    }
    /* 五维 + 幸福评分 */
    var sc = G.lifeScore(s);
    v.scoreCache = sc;
    var epitaph = G.epitaph(s, sc);
    addLog(s, 'family', '【墓志铭】' + epitaph, true);
    var my = Math.max(marriageYears(s), v.maxMarriageYears || 0);
    var places = [];
    if (my >= 25) places.push('与' + longestSpouseOf(s) + '相伴' + my + '年' + (my >= 50 ? '（金婚）' : ''));
    else if (s.marriage) places.push('与' + s.marriage.name + '相伴到老');
    else if (v.widowed > 0) places.push('与' + longestSpouseOf(s) + '相伴' + my + '年后丧偶');
    if (s.children.length) places.push('养育子女 ' + s.children.map(function (c) { return c.name; }).join('、'));
    if (v.grandchildren) places.push('孙辈 ' + v.grandchildren + ' 人');
    if (s.biz) places.push('创办/经营' + s.biz.typeName + (s.biz.listed ? '（已上市）' : ''));
    if (s.job) places.push('职业：' + (s.job.rankName || s.job.name));
    else if (s.retireJob) places.push('以' + s.retireJob.rankName + '退休');
    if (v.peakNetWorth >= 10000000) places.push('净资产峰值 ¥' + U.money(v.peakNetWorth));
    if (v.memoir >= 3) places.push('晚年完成回忆录');
    if (donateAmt > 0) places.push('身后捐赠 ¥' + U.money(donateAmt));
    (s.honors || []).slice(0, 3).forEach(function (h) { places.push(h.name); });
    G.checkAchievements(s);
    var achNames = (v.achievements || []).map(function (id) {
      var a = G.ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
      return a ? a.n : id;
    });
    s.pending = {
      kind: 'death', eyebrow: '人 生 终 章', title: s.name + ' · 享年 ' + s.age + ' 岁',
      summary: {
        name: s.name, reason: reason, age: s.age, birthYear: s.born.y, deathYear: s.date.y,
        place: G.locName(s),
        degree: s.edu.degree || '无', finalJob: finalJob,
        netWorth: nw, peakNetWorth: v.peakNetWorth, honors: s.honors.length,
        marriage: s.marriage ? s.marriage.name : (v.widowed > 0 ? v.lastSpouseName + '（已故）' : ''),
        marriageYears: my, marriages: v.marriages, divorces: v.divorces, widowed: v.widowed,
        children: s.children.length, grandchildren: v.grandchildren,
        score: sc.score, title: sc.title, happiness: sc.happiness, dims: sc.dims,
        epitaph: epitaph, achievements: achNames,
        will: v.will ? { label: v.will.label, children: v.will.children, spouse: v.will.spouse, donate: v.will.donate, donateAmt: donateAmt } : null,
        diseases: (v.diseases || []).map(function (d) { return d.name; }),
        generation: gl, highlights: places,
        party: partyNameOf(s)
      },
      canInherit: s.children.length > 0 || !!s.marriage,
      onClose: function () { }
    };
  }

  G.die = die;
  /* ---------------- 生日与里程碑 ---------------- */
  function onBirthday(s) {
    s.age++;
    if (s.age === 3) {
      s.phase = 'preschool';
      s.edu.level = '幼儿园';
      addLog(s, 'edu', '你上幼儿园了。');
    }
    if (s.age === 6) {
      var tier = G.rollSchoolTier(
        G.FAMILY_CLASSES.filter(function (c) { return c.key === s.fam.clsKey; })[0],
        s.loc.tier, s.fam.eduSpend || 3000,
        G.FAMILY_STRUCTS.filter(function (c) { return c.key === s.fam.structKey; })[0]
      );
      s.edu.stage = 'primary'; s.edu.level = '小学'; s.edu.degree = '小学';
      s.edu.school = G.makeSchoolName('primary', s.loc.county, tier);
      s.edu.tier = tier;
      s.edu.stageStart = s.date.y;
      s.phase = 'primary';
      addLog(s, 'edu', '你进入' + s.edu.school + '（' + G.SCHOOL_TIER_NAME[tier] + '）读书。', true);
    }
    if (s.age === 16) {
      if (s.phase === 'high' || s.phase === 'primary' || s.phase === 'junior') s.flags.canDecide = true;
    }
    if (s.age === 18) {
      addLog(s, 'family', '你满 18 周岁了，成了法律意义上的成年人。现在起可以考取各类职业资格证书。', true);
      s.flags.adult = true;
    }
    if (s.age === G.marryAge(s)) {
      addLog(s, 'family', '你到了法定结婚年龄（' + s.age + '岁）。可在「主动行动」进入相亲市场。');
    }
  }

  /* ---------------- 16 岁决策 ---------------- */
  function check16(s) {
    if (s.age < 16 || s.flags.decided16) return;
    /* 已有弹窗（如死亡总结）或已去世时不覆盖，留待弹窗处理完再触发 */
    if (s.dead || s.pending) return;
    s.flags.decided16 = true;
    if (s.phase === 'dropout' || s.phase === 'work' || s.phase === 'vocational' || s.phase === 'tech') return;
    if (s.edu.stage === 'vocational' || s.edu.stage === 'tech') return;
    s.pending = {
      kind: 'choice', eyebrow: '十 六 岁', title: '你自己决定',
      desc: '从今天起，很多事要你自己拿主意了。继续读书，还是出去赚钱？',
      options: [
        { t: '继续读书', d: '把高中读完，争取考大学', fx: { stress: 3 }, res: '你决定继续读书。' },
        { t: '辍学打工', d: '早点赚钱，减轻家里负担', fx: {}, res: '你收拾行李，跟着老乡进了城。', quit: true },
        { t: '半工半读', d: '一边打工一边自学', fx: { con: 1, stress: 8, money: 3000 }, res: '你白天打工，晚上看书。' }
      ],
      onPick: function (i, opt) {
        if (opt.quit) {
          var cls = s.fam.clsKey;
          s.job = entryJobFor(s, cls === 'poor' || cls === 'worker');
          s.phase = 'work';
          s.edu.stage = 'none';
          addLog(s, 'work', '16 岁的你辍学打工，第一份工作：' + s.job.name + '。', true);
        }
      }
    };
  }

  /* ---------------- 推进时间 ---------------- */
  G.advance = function (kind) {
    var s = G.state;
    if (!s || s.dead) return;
    s.st.money = U.finite(s.st.money, 0); /* 异常现金先清洗,弹窗挡住月结也不留 NaN */
    if (s.pending) return;
    var n = { day: 1, ten: 10, month: 30, quarter: 90 }[kind] || 1;
    var interactive = kind === 'day' || kind === 'ten';

    for (var i = 0; i < n; i++) {
      addDay(s.date);
      s.stat.days++;
      if (s.date.m === 9 && s.date.d === 1) onSeptFirst(s);
      if (s.date.m === 6 && s.date.d === 7) onGaokaoDay(s);
      if (s.date.m === 1 && s.date.d === 15) onSemesterEnd(s);
      if (s.date.m === 6 && s.date.d === 25) onSemesterEnd(s);
      if (s.date.m === s.born.m && s.date.d === s.born.d) onBirthday(s);
      if (s.date.d === 1) monthlySettle(s);
      if (s.date.m === 1 && s.date.d === 1) yearlySettle(s);
      /* v17 学业阶段守卫：毕业事件漏触发/被取消/超龄时立即补触发或强制毕业 */
      if (!s.pending) G.checkEduStageGuard(s);
      if ((s.phase === 'college' || s.phase === 'grad') && s.edu.semIndex >= s.edu.totalSem && !s.edu.thesis && !s.pending) {
        graduate(s);
      }
      check16(s);
      if (s.dead) break;
      if (s.pending) break;
      /* 今日事件:按天/按月推进归一化——每年至多6次、间隔至少40天,
         按天推进不再比按月推进多刷事件与属性(评分不由推进方式决定) */
      var dailyP = interactive ? 0.10 : 0.022;
      if (s.age >= 16 && !s.dead && U.chance(dailyP)) {
        var vd = ensureV4(s);
        if (vd.dailyYear !== s.date.y) { vd.dailyYear = s.date.y; vd.dailyCountYear = 0; }
        if (vd.dailyCountYear < 6 && s.stat.days - vd.lastDailyDay >= 40) {
          vd.dailyCountYear++;
          vd.lastDailyDay = s.stat.days;
          openDaily(s);
        }
      }
      if (s.pending) break;
    }
    if (G.autoSave) G.autoSave(s); /* 自动存档:关页/崩溃不丢局(独立槽,不覆盖手动档) */
    return s;
  };

  /* 推进到下一个重要事件：逐月推进，遇到待处理弹窗/抉择/死亡立即停下，
     最多推进 24 个月（2 年）防死循环。逐月推进不触发随机今日事件，
     只停在升学、考试、年度事件等重要节点。 */
  G.advanceToEvent = function (maxMonths) {
    var s = G.state;
    if (!s || s.dead || s.pending) return { months: 0, stopped: 'blocked' };
    var limit = Math.min(maxMonths || 24, 24);
    var startAge = s.age, months = 0;
    while (months < limit && !s.dead && !s.pending) {
      G.advance('month');
      months++;
    }
    return {
      months: months,
      stopped: s.dead ? 'dead' : (s.pending ? 'event' : 'limit'),
      ageFrom: startAge, ageTo: s.age
    };
  };

  function onSeptFirst(s) {
    if (s.phase === 'primary' && s.edu.stageStart && s.date.y - s.edu.stageStart >= 6) {
      var t2 = U.chance(0.4) ? Math.max(1, s.edu.tier - 1) : s.edu.tier;
      s.edu.stage = 'junior'; s.edu.level = '初中'; s.edu.degree = '初中';
      s.edu.school = G.makeSchoolName('junior', s.loc.county, t2);
      s.edu.tier = t2; s.edu.stageStart = s.date.y;
      s.phase = 'junior';
      s.flags.zhongkaoStarted = false;
      addLog(s, 'edu', '小学毕业，你就读' + s.edu.school + '（' + G.SCHOOL_TIER_NAME[t2] + '）。', true);
      return;
    }
    if (s.phase === 'college' && s.edu.semIndex === 0 && !s.flags.collegeStarted) {
      s.flags.collegeStarted = true;
      addLog(s, 'edu', '大学开学了。你拖着行李箱走进' + s.edu.uni + '。', true);
      campusInit(s);
    }
    if (s.phase === 'high' && !s.edu.track && s.date.y <= (s.edu.stageStart || 0) + 1) {
      beginChoice(s, {
        eyebrow: '文 理 分 科', title: '选文科还是理科',
        desc: '高一下学期要分科。文科考政治历史地理，理科考物理化学生物，直接影响高考志愿与专业选择。',
        options: [
          { t: '理科', d: '可报工科、医学、理学等绝大多数专业', fx: {}, res: '你选择了理科班。', track: '理科' },
          { t: '文科', d: '可报文史、法学、教育、管理等专业', fx: {}, res: '你选择了文科班。', track: '文科' }
        ],
        onPick: function (i, opt) {
          s.edu.track = opt.track;
          s.edu.trackName = opt.track;
          addLog(s, 'edu', '你选择了' + opt.track + '。', true);
        }
      });
    }
  }

  function onGaokaoDay(s) {
    if (s.phase === 'junior' && s.edu.stageStart && s.date.y - s.edu.stageStart >= 3) {
      if (!s.flags.zhongkaoStarted) {
        s.flags.zhongkaoStarted = true;
        startZhongkao(s);
      }
      return;
    }
    if (s.phase === 'high' && s.edu.stageStart && s.date.y - s.edu.stageStart >= 3 && !s.flags.gaokaoDone) {
      s.flags.gaokaoDone = true;
      if (s.edu.stage === 'vocational' || s.edu.stage === 'tech') { vocationalGrad(s); return; }
      if (s.edu.track !== '文科' && s.edu.track !== '理科') { s.edu.track = '理科'; s.edu.trackName = '理科'; }
      if (!s.flags.gaokaoStarted) { s.flags.gaokaoStarted = true; startGaokao(s); }
    }
  }

  /* v7 基层职业分流:按属性/专业/家庭分流,不再清一色商超督导 */
  function entryJobFor(s, isTech) {
    if (s.age < 16) return null; /* 未满16周岁禁止就业 */
    var pool = [];
    function add(id, w, company) { pool.push({ id: id, w: Math.max(0.2, w), company: company }); }
    add('factory_worker', 2 + s.attrs.con / 25 + (isTech ? 3 : 0), s.loc.city + '机械厂');
    add('sales_clerk', 2 + s.attrs.cha / 30 + s.attrs.eq / 40, s.loc.city + '商贸公司');
    add('sales', 1 + s.attrs.eq / 22 + s.attrs.cha / 30, s.loc.city + '贸易公司');
    add('driver', 1 + s.attrs.con / 35, s.loc.city + '物流公司');
    add('chef', 1 + s.attrs.luck / 45, s.loc.city + '餐饮集团');
    add('construction_worker', 1 + s.attrs.con / 22, s.loc.city + '建筑公司');
    add('self_employed', 0.8 + s.attrs.luck / 30 + (s.fam && /经商|创业/.test(s.fam.clsName || '') ? 2 : 0), '自营小店');
    add('tour_guide', 0.6 + s.attrs.cha / 28, s.loc.city + '旅行社');
    add('social_worker', 0.6 + s.attrs.mor / 30 + s.attrs.eq / 40, s.loc.city + '社区服务中心');
    var tot = pool.reduce(function (a, x) { return a + x.w; }, 0), roll = Math.random() * tot, pick = pool[0];
    for (var i = 0; i < pool.length; i++) { roll -= pool[i].w; if (roll <= 0) { pick = pool[i]; break; } }
    var j = makeJob(s, pick.id, 0);
    j.company = pick.company;
    return j;
  }
  G.entryJobFor = entryJobFor;

  /* 中专/技校毕业出路 */
  function vocationalGrad(s) {
    var isTech = s.edu.stage === 'tech';
    s.pending = {
      kind: 'choice', eyebrow: '毕 业 出 路', title: (isTech ? '技校' : '中专') + '毕业了',
      desc: '三年过去，你拿着毕业证站在校门口。接下来的路要自己选。',
      options: [
        {
          t: '直接就业', d: '进厂/进店，先赚钱', res: '你开始工作。',
          onPick: function () {
            s.job = entryJobFor(s, isTech);
            s.phase = 'work';
            addLog(s, 'work', s.job ? ('你入职' + s.job.company + '，' + s.job.name + '。') : '你未满16周岁，暂不能就业，先继续学习。', true);
          }
        },
        {
          t: '考高职（单招）', d: '有机会拿大专文凭', res: '你报考了高职院校。',
          onPick: function () {
            beginQuiz(s, {
              title: '高职单招考试', eyebrow: '升 学', cat: 'general', count: 6, pass: 0.58,
              abilityBonus: G.examAbilityBonus(s, 0),
              desc: '文化素质 + 职业技能测试，共 6 题，正确率需达 58% 可被高职录取。',
              onDone: function (r) {
                if (r.ok) {
                  s.edu.stage = 'college'; s.edu.uni = (s.loc.prov || s.loc.city || '本地') + '职业技术学院';
                  s.edu.uniTier = 6; s.edu.degree = '大专'; s.edu.level = '大专';
                  s.edu.semIndex = 0; s.edu.totalSem = 6; s.edu.credits = 0;
                  s.edu.major = '机电一体化技术'; s.edu.majorCat = '工学';
                  s.phase = 'college';
                  s.edu.thesis = false;
                  addLog(s, 'edu', '你被' + s.edu.uni + '录取，读' + s.edu.major + '。', true);
                } else {
                  s.job = entryJobFor(s, isTech);
                  s.phase = 'work';
                  addLog(s, 'work', '升学没成功，你先进厂上班。', true);
                }
              }
            });
          }
        },
        {
          t: '参军入伍', d: '到部队锻炼', res: '你报名参军。',
          onPick: function () { enlist(s, function () { vocationalGrad(s); }); }
        },
        {
          t: '自考成人大学（半工半读）', d: '没考上大专也能读 · 毕业颁发大专毕业证书', res: '你报名了自考成人大学。',
          onPick: function () {
            s.job = entryJobFor(s, isTech);
            s.phase = 'work';
            addLog(s, 'work', '你先找了一份工作，同时报名自考成人大学。', true);
            s.pending = null;
            G.startSelfStudy(s);
          }
        },
        {
          t: '自己创业', d: '开个小店', res: '你盘下了一个小门面。',
          onPick: function () {
            if (s.age < 16) { s.edu.stageStart = s.date.y; s.phase = 'high'; addLog(s, 'edu', '你未满16周岁，不能开店就业，先继续在校学习。', true); return; }
            s.job = makeJob(s, 'self_employed', 0);
            s.job.company = '自营小店'; s.phase = 'work';
            addLog(s, 'work', '你在' + s.loc.city + '开了个小店。', true);
          }
        }
      ]
    };
  }

  function onSemesterEnd(s) {
    if (s.selfStudy && s.selfStudy.active) progressSelfStudy(s);
    if (s.phase !== 'college' && s.phase !== 'grad') return;
    if (s.edu.semIndex < s.edu.totalSem) {
      runSemester(s);
    } else if (!s.edu.thesis) {
      graduate(s);
    }
  }

  /* ---------------- 今日事件（随机，不每天触发） ---------------- */
  function openDaily(s) {
    var ev = pickEvent(s, true);
    if (ev) {
      openEventPending(s, ev, '今 日 事 件');
      return;
    }
    /* 动态随机生成事件：模板 + 随机场景与人物;同题3年冷却(拾金不昧不能年年刷) */
    if (G.makeDynamicEvent && U.chance(0.55)) {
      var dev = G.makeDynamicEvent(s);
      if (dev) {
        if (!s.eventSeen) s.eventSeen = {};
        var dynKey = 'dyn_' + dev.title;
        if (!(s.eventSeen[dynKey] && s.date.y - s.eventSeen[dynKey] < 3)) {
          s.eventSeen[dynKey] = s.date.y;
          openEventPending(s, dev, '今 日 事 件'); return;
        }
      }
    }
    /* 通用日常事件：按年龄与条件过滤，并避免短时间内重复 */
    function poolFn(useSeen) {
      return G.DAILY_EVENTS.filter(function (x) {
        if (x.minAge != null && s.age < x.minAge) return false;
        if (x.maxAge != null && s.age > x.maxAge) return false;
        if (x.cond && !x.cond(s)) return false;
        if (useSeen) {
          var key = 'daily_' + x.title;
          var y = s.eventSeen && s.eventSeen[key];
          if (y && (s.date.y - y) < 3) return false;
        }
        return true;
      });
    }
    var dpool = poolFn(true);
    if (!dpool.length) return; /* 全部在冷却中就跳过,不回退复用刷同一事件 */
    var d = U.pick(dpool);
    if (!s.eventSeen) s.eventSeen = {};
    s.eventSeen['daily_' + (d.title || '')] = s.date.y;
    s.pending = {
      kind: 'daily', eyebrow: '今 日 事 件', title: d.title || '今天遇到的事', /* 不设cancellable:全付费且现金为负时保留负债结算路径,跳过按钮另作出路,避免时间冻结 */
      events: [d], idx: 0
    };
  }

  /* ==========================================================
     v4 主动行动：经营婚姻 / 退休生活 / 立遗嘱 / 创业交棒
     ========================================================== */
  G.openCouple = function (s) {
    s = s || G.state;
    if (!s || !s.marriage) { if (G.toast) G.toast('还没有结婚。'); return; }
    var v = ensureV4(s);
    var monthKey = s.date.y * 12 + s.date.m;
    if (monthKey - v.lastCoupleMonth < 3) { if (G.toast) G.toast('最近刚一起活动过，过几个月再安排吧。'); return; }
    var travelCost = Math.min(30000, Math.max(6000, Math.round(Math.max(0, s.st.money) * 0.02)));
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '经 营 婚 姻', title: '和' + s.marriage.name + '一起做点什么',
      desc: '当前感情 ' + Math.round(s.marriage.rel) + '/100，已结婚 ' + marriageYears(s) + ' 年。感情需要经营，陪伴是最好的保鲜剂。（每 3 个月可安排一次）',
      options: [
        { t: '饭后散步谈心', d: '免费 · 感情+4，压力下降', k: 'walk' },
        { t: '认真沟通一次', d: '免费 · 情商越高效果越好', k: 'talk' },
        { t: '培养共同爱好', d: '花费 ¥2,000 · 感情+6', k: 'hobby', cost: 2000 },
        { t: '纪念日旅行', d: '花费 ¥' + U.money(travelCost) + ' · 感情+10', k: 'travel', cost: travelCost },
        { t: '准备一份惊喜礼物', d: '花费 ¥3,000 · 感情+7', k: 'gift', cost: 3000 }
      ],
      onPick: function (i, opt) {
        if (opt.cost && s.st.money < opt.cost) { if (G.toast) G.toast('现金不足。', 'bad'); return; }
        if (opt.cost) s.st.money -= opt.cost;
        v.lastCoupleMonth = monthKey;
        var gain = opt.k === 'walk' ? 4 : opt.k === 'talk' ? (s.attrs.eq >= 55 ? 7 : 3) :
          opt.k === 'hobby' ? 6 : opt.k === 'travel' ? 10 : 7;
        s.marriage.rel = U.clamp(s.marriage.rel + gain, 0, 100);
        v.coupleBoost = Math.min(6, /* v10 */ (v.coupleBoost || 0) + gain * 0.35);
        s.st.stress = U.clamp(s.st.stress - (opt.k === 'travel' ? 14 : 6), 0, 100);
        if (opt.k === 'walk' || opt.k === 'travel') s.st.hp = U.clamp(s.st.hp + 2, 0, 100);
        addLog(s, 'family', '你和' + s.marriage.name + opt.t.replace(/^(饭后|认真|培养|纪念日|准备一份)/, function (x) { return x; }) +
          '，感情升温至 ' + Math.round(s.marriage.rel) + '/100。', opt.k === 'travel');
        if (G.toast) G.toast('感情 +' + gain, 'good');
      }
    };
  };

  G.openRetireLife = function (s) {
    s = s || G.state;
    if (!s) return;
    var v = ensureV4(s);
    var monthKey = s.date.y * 12 + s.date.m;
    if (monthKey - v.lastRetireMonth < 2) { if (G.toast) G.toast('刚活动过，休息两个月再安排。'); return; }
    var hasGrand = syncGrandchildren(s) > 0;
    var opts = [];
    if (hasGrand) opts.push({ t: '带孙子/孙女', d: '天伦之乐 · 花费 ¥3,000，亲子关系提升', k: 'grand', cost: 3000 });
    opts.push({ t: '广场舞 / 太极晨练', d: '免费 · 健康+4，压力下降', k: 'dance' });
    opts.push({ t: '跟团旅游', d: '花费 ¥12,000 · 压力大减' + (s.marriage ? '，与配偶感情升温' : ''), k: 'travel', cost: 12000 });
    if (s.retireJob || s.biz || (s.stat && s.stat.yearsWorked > 15)) {
      opts.push({ t: '返聘做顾问', d: v.rehireYear === s.date.y ? '今年已返聘过' : '发挥余热 · 一次性收入 3万-8万，略增压力', k: 'rehire' });
    }
    if (v.memoir < 3) opts.push({ t: '写回忆录', d: '已完成 ' + v.memoir + '/3 个阶段 · 声誉提升', k: 'memoir' });
    else opts.push({ t: '修订回忆录再版', d: '回忆录已完稿 · 修订润色，放松心情（不再重复发放荣誉/声誉）', k: 'memoir_revise' });
    opts.push({ t: '老年大学', d: '花费 ¥4,000 · 学新东西，结识朋友', k: 'school', cost: 4000 });
    opts.push({ t: '全面体检与养生', d: '花费 ¥3,000 · 健康+5，降低患病风险', k: 'checkup', cost: 3000 });
    opts.push({ t: '社区志愿服务', d: '免费 · 声誉+4', k: 'volunteer' });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '取消', eyebrow: '退 休 生 活', title: '退休后想做点什么',
      desc: '退休不是人生的终点。已累计退休活动 ' + v.retireActs + ' 次' + (v.grandchildren ? '，有 ' + v.grandchildren + ' 个孙辈' : '') + '。（每 2 个月可安排一次）',
      options: opts,
      onPick: function (i, opt) {
        if (opt.k === 'rehire' && v.rehireYear === s.date.y) { if (G.toast) G.toast('今年已经返聘过了。'); return; }
        /* 分项冷却:同一退休活动不能高频连刷属性/声誉 */
        var kindCd = { grand: 3, dance: 3, travel: 12, memoir: 6, memoir_revise: 12, school: 6, checkup: 12, volunteer: 3 }[opt.k] || 0;
        var lastKind = v.retireKindLast[opt.k];
        if (kindCd && typeof lastKind === 'number' && monthKey - lastKind < kindCd) {
          if (G.toast) G.toast('这项活动刚安排过不久，还需 ' + (kindCd - (monthKey - lastKind)) + ' 个月，换个活动吧。', 'bad');
          return;
        }
        if (opt.k === 'checkup' && v.lastCheckupYear === s.date.y) { if (G.toast) G.toast('今年已经做过全面体检了，明年再复查。', 'bad'); return; }
        if (opt.cost && s.st.money < opt.cost) { if (G.toast) G.toast('现金不足。', 'bad'); return; }
        if (opt.cost) s.st.money -= opt.cost;
        v.lastRetireMonth = monthKey;
        v.retireKindLast[opt.k] = monthKey;
        v.retireKindCount[opt.k] = (v.retireKindCount[opt.k] || 0) + 1;
        v.retireActs++;
        if (opt.k === 'grand') {
          s.st.stress = U.clamp(s.st.stress - 10, 0, 100); s.st.hp = U.clamp(s.st.hp + 1, 0, 100);
          (s.children || []).forEach(function (c) { c.bond = U.clamp((c.bond || 60) + 3, 0, 100); });
          addLog(s, 'family', '你帮着带孙辈，含饴弄孙，其乐融融，子女也更感激你了。', true);
        } else if (opt.k === 'dance') {
          s.st.hp = U.clamp(s.st.hp + 4, 0, 100); s.st.stress = U.clamp(s.st.stress - 8, 0, 100);
          addLog(s, 'health', '你加入了广场舞/太极队伍，晨练晚舞，身体硬朗了不少。');
        } else if (opt.k === 'travel') {
          s.st.stress = U.clamp(s.st.stress - 18, 0, 100); s.st.hp = U.clamp(s.st.hp + 3, 0, 100);
          if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel + 5, 0, 100);
          addLog(s, 'family', '你跟团出去旅游了一趟，山清水秀，心情大好。', true);
        } else if (opt.k === 'rehire') {
          v.rehireYear = s.date.y;
          var pay = U.int(30000, 80000);
          s.st.money += pay; s.st.stress = U.clamp(s.st.stress + 6, 0, 100);
          s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
          addLog(s, 'work', '你被返聘为顾问，发挥余热，获得报酬 ' + U.money(pay) + ' 元。', true);
        } else if (opt.k === 'memoir_revise') {
          s.st.stress = U.clamp(s.st.stress - 4, 0, 100);
          addLog(s, 'event', '你修订了回忆录再版，补了几段年轻时的细节，心里很安宁。');
        } else if (opt.k === 'memoir') {
          v.memoir = Math.min(3, v.memoir + 1);
          s.st.rep = U.clamp(s.st.rep + 3, -50, 100); s.st.stress = U.clamp(s.st.stress - 5, 0, 100);
          if (v.memoir >= 3) {
            var honorName = '回忆录《浮生' + s.age + '年》完稿';
            if (!s.honors.some(function (h) { return /^回忆录《/.test(h.name || ''); })) s.honors.push({ name: honorName, year: s.date.y, age: s.age });
            addLog(s, 'event', '你的回忆录《浮生' + s.age + '年》终于写完了。这一生的故事，有了安放之处。', true);
          } else addLog(s, 'event', '你伏案写回忆录，完成了第 ' + v.memoir + '/3 个阶段。往事一幕幕浮现。');
        } else if (opt.k === 'school') {
          var schoolGain = v.retireKindCount.school <= 6 ? 1 : 0.5; /* 长期重复边际递减 */
          s.attrs.int = U.clamp(s.attrs.int + schoolGain, 1, 100); s.attrs.eq = U.clamp(s.attrs.eq + schoolGain, 1, 100);
          s.st.stress = U.clamp(s.st.stress - 6, 0, 100);
          addLog(s, 'edu', '你在老年大学报了书法/摄影班，活到老学到老。');
        } else if (opt.k === 'checkup') {
          v.lastCheckupYear = s.date.y;
          s.st.hp = U.clamp(s.st.hp + 5, 0, 100);
          addLog(s, 'health', '你做了全面体检并按医嘱养生调理，健康状况改善。');
        } else if (opt.k === 'volunteer') {
          s.st.rep = U.clamp(s.st.rep + (v.retireKindCount.volunteer <= 10 ? 4 : 2), -50, 100); s.st.stress = U.clamp(s.st.stress - 5, 0, 100);
          addLog(s, 'event', '你参加社区志愿服务，邻里都夸你热心肠。');
        }
        G.checkAchievements(s);
      }
    };
  };

  G.openWill = function (s) {
    s = s || G.state;
    if (!s) return;
    var v = ensureV4(s);
    var nw = Math.max(0, G.netWorth(s));
    var kids = (s.children || []).length;
    var favIdx = -1, favBond = -1;
    (s.children || []).forEach(function (c, i) { if ((c.bond || 0) > favBond) { favBond = c.bond || 0; favIdx = i; } });
    var opts = [];
    if (kids) opts.push({ t: '子女均分', d: '子女共80% · 配偶10% · 捐赠10%', will: { children: 80, spouse: 10, donate: 10, label: '子女均分' } });
    if (kids > 1 && favIdx >= 0) opts.push({ t: '偏爱最孝顺的' + s.children[favIdx].name, d: s.children[favIdx].name + '独得50% · 其余子女共30% · 捐赠20%', will: { children: 80, spouse: 0, donate: 20, favoredIdx: favIdx, label: '偏爱' + s.children[favIdx].name } });
    if (s.marriage) opts.push({ t: '主要留给配偶', d: '配偶70% · 子女20% · 捐赠10%', will: { children: 20, spouse: 70, donate: 10, label: '主要留给配偶' } });
    opts.push({ t: '多做慈善', d: '捐赠40% · 子女50% · 配偶10%', will: { children: 50, spouse: 10, donate: 40, label: '多做慈善' } });
    opts.push({ t: '全部捐赠社会', d: '捐赠90% · 子女10%，遗爱人间', will: { children: 10, spouse: 0, donate: 90, label: '全部捐赠社会' } });
    s.pending = {
      kind: 'choice', cancellable: true, cancelLabel: '暂不立遗嘱', eyebrow: '遗 愿 与 遗 产', title: '立一份遗嘱',
      desc: '当前净资产约 ¥' + U.money(nw) + '。' + (v.will ? '现有遗嘱：「' + v.will.label + '」（' + v.will.year + '年立），可重新订立。' : '生前安排好身后事，免得子女争产、亲情受伤。') +
        '遗嘱将影响人生评语与下一代实际继承金额。',
      options: opts,
      onPick: function (i, opt) {
        v.will = { children: opt.will.children, spouse: opt.will.spouse, donate: opt.will.donate,
          favoredIdx: opt.will.favoredIdx != null ? opt.will.favoredIdx : -1, label: opt.will.label, year: s.date.y };
        addLog(s, 'family', '你在公证处立下遗嘱：「' + opt.will.label + '」——子女' + opt.will.children + '%、配偶' + opt.will.spouse + '%、捐赠' + opt.will.donate + '%。心里踏实了许多。', true);
        if (G.toast) G.toast('遗嘱已订立：' + opt.will.label, 'good');
        G.checkAchievements(s);
      }
    };
  };

  G.bizRetire = function (s) {
    s = s || G.state;
    if (!s || !s.biz) return;
    var b = s.biz;
    var stake = Math.max(0, Math.round(Math.min(50000000, U.finite(b.val, 0) * (U.finite(b.equity, 0) / 100) * 0.45))); /* v7 套现校准 */
    var tax = Math.round(stake * 0.20);
    s.st.money = U.finite(s.st.money, 0) + stake - tax;
    addLog(s, 'work', '你将' + b.typeName + '的股权交棒/出售，套现约 ' + U.money(stake) + ' 元（缴税 ' + U.money(tax) + ' 元后到账 ' + U.money(stake - tax) + ' 元），正式退休安享晚年。', true);
    s.jobHistory.push({ year: s.date.y, text: '交棒退休，出售' + b.typeName + '股权' });
    s.biz = null;
    if (s.job && s.job.special === 'biz') s.job = null;
    s.flags.retired = true;
    s.phase = 'retired';
    if (!s.pension) s.pension = Math.round(3000 + Math.min(5000, (s.social ? s.social.months : 0) * 8));
    s.retireJob = s.retireJob || { name: b.typeName, rankName: b.listed ? '上市公司董事长' : '公司创始人', cat: 'biz', concurrent: [] };
    trackPeak(s);
    G.checkAchievements(s);
  };

  /* ---------------- 玩家主动行为 ---------------- */
  /* ==========================================================
     批次3：新增玩法核心（副业自媒体 / 迁居落户 / 父母赡养 /
     子女双向金钱流 / 医保保险 / 法律维权）
     统一状态 s.life，ensureLife 补默认兼容旧存档；
     月结 lifeMonthly、年结 parentsYearly + 子女年度（2月）钩子。
     ========================================================== */
  function lifeDefaults(s) {
    var loc = (s && s.loc) || { prov: '', city: '', county: '', tier: 3 };
    return {
      media: { active: false, niche: '', followers: 0, heat: 0, risk: 0, strikes: 0, throttledUntil: 0, lastPostMonth: -99, months: 0, totalIncome: 0, warnedYear: 0, openedMonth: 0 },
      move: { hukouProv: loc.prov || '', hukouCity: loc.city || '', hukouTier: loc.tier || 3, settled: true, lastMoveMonth: -99, kidsMode: '', moves: 0 },
      parents: { father: null, mother: null },
      ins: { residentYear: 0, policies: {}, totalPremium: 0, totalClaim: 0, totalReimburse: 0, lastSettle: null },
      legal: { cases: [], seq: 1, totalRecovered: 0, totalPaid: 0, evidenceUntil: 0, lastSpawnMonth: -99 },
      kidYear: 0, urgeYear: 0, premiumYear: 0,
      hobby: { items: {}, main: '' },
      pet: { active: false, name: '', species: '', ageMonths: 0, hp: 0, bond: 0, lastCareMonth: -99, adoptedMonth: 0, ill: false, totalCost: 0 },
      sport: { items: {}, lastMonth: -99, injuryUntil: 0, races: { best: {}, lastYear: {}, done: [] } },
      plan: { year: 0, goal: null, doneCount: 0, totalDone: 0, remindedYear: 0 },
      legacy: { plan: null, gifts: [], giftTotal: 0, bizPlan: '', prompted: {} },
      aiArc: { lastChoice: null, history: [], echoes: 0, echoHinted: false },
      childhood: { bond: 70, interest: '', friend: { name: '', rel: 55 }, done: {}, trauma: 0, track: '' },
      romance: { stage: 0, cand: null, affection: 0, dates: 0, stageMonth: 0, startedMonth: 0, lastDateMonth: -99, familyOk: false, source: '' },
      campus: { club: { name: '', role: 0, xp: 0 }, roommates: [], gpa: 0, scholarships: 0, intern: { active: false, months: 0, pay: 0, sinceMonth: 0 }, lastClubMonth: -99, lastRoomMonth: -99 },
      veteran: { adaptUntil: 0, adapt: 0, comrades: [], gatherYear: 0, helpYear: 0, lastTrainMonth: -99, dischargedMonth: 0 },
      guide: { seen: false, done: {}, quick: false },
      /* 事件引导（副业/迁居/宠物）：每系统 shown/lastMonth/declines/soft/entered
         + coolUntil（拒绝36个月/小额体验24个月冷却截止月）+ 全局 lastAnyMonth */
      guideEvents: {
        media: { shown: 0, lastMonth: -999, declines: 0, soft: 0, entered: false, coolUntil: 0 },
        move: { shown: 0, lastMonth: -999, declines: 0, soft: 0, entered: false, coolUntil: 0 },
        pet: { shown: 0, lastMonth: -999, declines: 0, soft: 0, entered: false, coolUntil: 0 },
        lastAnyMonth: -999
      }
    };
  }
  function parentLifeInit(s, who) {
    var p = s.fam && s.fam[who];
    if (!p) return null;
    var offset = who === 'father' ? 29 : 27; /* 固定偏移，不消耗随机流（种子复现稳定） */
    return {
      birthYear: (s.born ? s.born.y : s.date.y - s.age) - offset,
      hp: U.clamp(U.finite(p.hp, 80), 5, 100), bond: 70, care: 'none',
      supportAmt: 0, lastVisitMonth: monthKeyOf(s), totalPaid: 0, illYear: 0, funeralDone: false
    };
  }
  function ensureLife(s) {
    if (!s || typeof s !== 'object') return lifeDefaults(s);
    if (!s.life || typeof s.life !== 'object' || Array.isArray(s.life)) s.life = lifeDefaults(s);
    var L = s.life, defs = lifeDefaults(s);
    ['media', 'move', 'parents', 'ins', 'legal', 'hobby', 'pet', 'sport', 'plan', 'legacy', 'aiArc', 'childhood', 'romance', 'campus', 'veteran', 'guide'].forEach(function (k) {
      if (!L[k] || typeof L[k] !== 'object' || Array.isArray(L[k])) L[k] = defs[k];
      for (var kk in defs[k]) if (typeof L[k][kk] === 'undefined') L[k][kk] = defs[k][kk];
    });
    ['kidYear', 'urgeYear', 'premiumYear'].forEach(function (k) { if (typeof L[k] !== 'number' || !isFinite(L[k])) L[k] = 0; });
    var m = L.media;
    m.followers = Math.max(0, U.finite(m.followers, 0));
    m.heat = U.clamp(U.finite(m.heat, 0), 0, 100);
    m.risk = U.clamp(U.finite(m.risk, 0), 0, 100);
    if (!L.ins.policies || typeof L.ins.policies !== 'object' || Array.isArray(L.ins.policies)) L.ins.policies = {};
    if (!Array.isArray(L.legal.cases)) L.legal.cases = [];
    if (!L.hobby.items || typeof L.hobby.items !== 'object' || Array.isArray(L.hobby.items)) L.hobby.items = {};
    if (!L.sport.items || typeof L.sport.items !== 'object' || Array.isArray(L.sport.items)) L.sport.items = {};
    if (!L.sport.races || typeof L.sport.races !== 'object') L.sport.races = { best: {}, lastYear: {}, done: [] };
    if (!L.sport.races.best) L.sport.races.best = {};
    if (!L.sport.races.lastYear) L.sport.races.lastYear = {};
    if (!Array.isArray(L.sport.races.done)) L.sport.races.done = [];
    if (!Array.isArray(L.legacy.gifts)) L.legacy.gifts = [];
    if (!L.legacy.prompted || typeof L.legacy.prompted !== 'object') L.legacy.prompted = {};
    if (!Array.isArray(L.aiArc.history)) L.aiArc.history = [];
    if (!L.childhood.done || typeof L.childhood.done !== 'object') L.childhood.done = {};
    if (!L.childhood.friend || typeof L.childhood.friend !== 'object') L.childhood.friend = { name: '', rel: 55 };
    if (s.age > 17) [6, 9, 12, 15].forEach(function (a) { if (typeof L.childhood.done[a] === 'undefined') L.childhood.done[a] = true; });
    if (!L.campus.club || typeof L.campus.club !== 'object') L.campus.club = { name: '', role: 0, xp: 0 };
    if (!Array.isArray(L.campus.roommates)) L.campus.roommates = [];
    if (!L.campus.intern || typeof L.campus.intern !== 'object') L.campus.intern = { active: false, months: 0, pay: 0, sinceMonth: 0 };
    if (!Array.isArray(L.veteran.comrades)) L.veteran.comrades = [];
    if (!L.guide.done || typeof L.guide.done !== 'object') L.guide.done = {};
    /* 事件引导状态补默认与清洗（旧存档无此字段） */
    if (!L.guideEvents || typeof L.guideEvents !== 'object' || Array.isArray(L.guideEvents)) L.guideEvents = defs.guideEvents;
    ['media', 'move', 'pet'].forEach(function (k) {
      var g = L.guideEvents[k];
      if (!g || typeof g !== 'object' || Array.isArray(g)) g = L.guideEvents[k] = defs.guideEvents[k];
      g.shown = Math.max(0, Math.floor(U.finite(g.shown, 0)));
      g.declines = Math.max(0, Math.floor(U.finite(g.declines, 0)));
      g.soft = Math.max(0, Math.floor(U.finite(g.soft, 0)));
      g.lastMonth = (typeof g.lastMonth === 'number' && isFinite(g.lastMonth)) ? g.lastMonth : -999;
      g.coolUntil = (typeof g.coolUntil === 'number' && isFinite(g.coolUntil)) ? g.coolUntil : 0;
      g.entered = !!g.entered;
    });
    if (typeof L.guideEvents.lastAnyMonth !== 'number' || !isFinite(L.guideEvents.lastAnyMonth)) L.guideEvents.lastAnyMonth = -999;
    if (L.pet.active && typeof PET_TYPES !== 'undefined' && PET_TYPES && !PET_TYPES[L.pet.species]) L.pet.active = false;
    L.legal.cases = L.legal.cases.filter(function (c) { return c && typeof c === 'object' && c.stage >= 0; });
    ['father', 'mother'].forEach(function (who) {
      var fam = s.fam && s.fam[who];
      if (fam && !L.parents[who]) L.parents[who] = parentLifeInit(s, who);
      var pl = L.parents[who];
      if (pl && typeof pl === 'object') {
        pl.hp = U.clamp(U.finite(pl.hp, 70), 0, 100);
        pl.bond = U.clamp(U.finite(pl.bond, 70), 0, 100);
        if (typeof pl.birthYear !== 'number' || !isFinite(pl.birthYear)) pl.birthYear = (s.born ? s.born.y : s.date.y - s.age) - 28;
        if (['none', 'support', 'together', 'nurse', 'home'].indexOf(pl.care) < 0) pl.care = 'none';
      } else if (pl) L.parents[who] = fam ? parentLifeInit(s, who) : null;
    });
    return L;
  }
  G.ensureLife = ensureLife;
  function parentAge(s, who) {
    var pl = ensureLife(s).parents[who];
    return pl ? Math.max(0, s.date.y - pl.birthYear) : 0;
  }
  G.parentAge = parentAge;
  function isCivilJob(s) { return !!(s.job && (s.job.special === 'civil' || s.job.cat === 'gov')); }
  function lifeToast(msg, kind) { if (G.toast) G.toast(msg, kind); }

  /* ---------------- 1) 副业自媒体 ---------------- */
  var MEDIA_NICHES = {
    knowledge: { n: '知识科普', growth: 0.9, income: 0.030, risk: 0.6, desc: '涨粉稳、变现靠课程与广告，违规风险低' },
    food: { n: '美食探店', growth: 1.1, income: 0.038, risk: 0.8, desc: '探店广告多，食品安全话题易翻车' },
    travel: { n: '旅行记录', growth: 1.0, income: 0.032, risk: 0.7, desc: '风景吸粉，旺季流量大' },
    career: { n: '职场经验', growth: 0.85, income: 0.042, risk: 1.0, desc: '付费咨询变现强，言论需谨慎' },
    comedy: { n: '搞笑日常', growth: 1.5, income: 0.026, risk: 1.3, desc: '涨粉最快，低俗/争议限流风险高' },
    finance: { n: '财经解读', growth: 0.8, income: 0.055, risk: 1.6, desc: '变现最强，荐股荐基红线多' }
  };
  G.MEDIA_NICHES = MEDIA_NICHES;
  function mediaIncomeOf(s) {
    var m = ensureLife(s).media;
    if (!m.active) return 0;
    var niche = MEDIA_NICHES[m.niche] || MEDIA_NICHES.knowledge;
    var inc = m.followers * niche.income * (0.25 + m.heat / 100);
    if (monthKeyOf(s) < m.throttledUntil) inc *= 0.2; /* 限流期流量与收入打两折 */
    if (isCivilJob(s)) inc = Math.min(inc, 3000); /* 公务员不得营利性兼职，收益封顶并面临纪律风险 */
    return Math.round(inc);
  }
  G.mediaIncomeOf = mediaIncomeOf;
  function openMedia(s) {
    s = s || G.state;
    var L = ensureLife(s), m = L.media;
    if (G.isMilitary(s)) {
      lifeToast('现役军人严禁开设营利性自媒体账号（纪律红线）', 'bad');
      addLog(s, 'work', '你想开自媒体副业，但现役军人严禁经商办企业、开设营利性账号，部队纪律不允许，只能作罢。');
      return;
    }
    if (!m.active) {
      var opts = Object.keys(MEDIA_NICHES).map(function (k) {
        var nc = MEDIA_NICHES[k];
        return { t: '开「' + nc.n + '」账号', d: nc.desc, niche: k };
      });
      beginChoice(s, {
        cancellable: true, cancelLabel: '先不开', eyebrow: '副 业 自 媒 体', title: '选择账号赛道',
        desc: '副业与主业并行：每月有粉丝与收入结算，也占精力（压力上升）。' +
          (isCivilJob(s) ? '注意：你是公务员，不得从事营利性兼职——账号收益将被封顶，粉丝/收入过高会引来纪检谈话甚至处分。' : '持续更新涨粉，断更掉粉；带货/接广告来钱快但积累限流风险。'),
        options: opts,
        onPick: function (i, opt) {
          m.active = true; m.niche = opt.niche; m.followers = U.int(80, 600); m.heat = 18; m.risk = 0;
          m.openedMonth = monthKeyOf(s); m.lastPostMonth = monthKeyOf(s);
          addLog(s, 'work', '你开设了「' + MEDIA_NICHES[opt.niche].n + '」自媒体账号，起步粉丝 ' + m.followers + '。副业与主业并行，每月结算粉丝与收入。', true);
        }
      });
      return;
    }
    var throttled = monthKeyOf(s) < m.throttledUntil;
    var postedThisMonth = m.lastPostMonth === monthKeyOf(s);
    beginChoice(s, {
      cancellable: true, cancelLabel: '关闭', eyebrow: '副 业 自 媒 体',
      title: MEDIA_NICHES[m.niche].n + '账号 · 粉丝 ' + U.money(m.followers),
      desc: '热度 ' + Math.round(m.heat) + '/100 · 限流风险 ' + Math.round(m.risk) + '/100' +
        (throttled ? ' · 【限流中】流量与收入打两折，还剩 ' + (m.throttledUntil - monthKeyOf(s)) + ' 个月' : '') +
        ' · 上月预估月收入约 ¥' + U.money(mediaIncomeOf(s)) + ' · 累计副业收入 ¥' + U.money(m.totalIncome) +
        (isCivilJob(s) ? ' · 公务员身份：收益封顶 ¥3,000/月，粉丝超50万或收入过高将面临纪检谈话。' : ''),
      options: [
        { t: '更新一期作品', d: postedThisMonth ? '本月已更新，再更边际收益低' : '涨粉+热度，压力+3', act: 'post' },
        { t: '直播带货', d: '粉丝≥1万可开 · 一场收入可观，限流/翻车风险大涨', act: 'live' },
        { t: '接一条广告', d: '粉丝≥5000可接 · 恰饭收入，口碑与风险此消彼长', act: 'ad' },
        { t: '停更注销账号', d: '结束副业，粉丝清零，不再有收入与风险', act: 'close' }
      ],
      onPick: function (i, opt) { mediaAct(s, opt.act); }
    });
  }
  G.openMedia = openMedia;
  function mediaAct(s, act) {
    var m = ensureLife(s).media;
    if (!m.active) return;
    var niche = MEDIA_NICHES[m.niche] || MEDIA_NICHES.knowledge;
    if (act === 'close') {
      addLog(s, 'work', '你注销了自媒体账号（粉丝 ' + U.money(m.followers) + '，累计副业收入 ¥' + U.money(m.totalIncome) + '），专注主业。', true);
      m.active = false; m.followers = 0; m.heat = 0; m.risk = 0;
      return;
    }
    if (act === 'post') {
      var gain = Math.round((120 + m.followers * 0.06) * niche.growth * (0.6 + (s.attrs.cha || 50) / 80) * U.rand(0.6, 1.7));
      if (monthKeyOf(s) < m.throttledUntil) gain = Math.round(gain * 0.25);
      m.followers += gain;
      m.heat = U.clamp(m.heat + U.rand(6, 14), 0, 100);
      m.lastPostMonth = monthKeyOf(s);
      s.st.stress = U.clamp(s.st.stress + 3, 0, 100);
      addLog(s, 'work', '你更新了一期' + niche.n + '作品，新增粉丝 ' + U.money(gain) + '，总粉丝 ' + U.money(m.followers) + '。');
      return;
    }
    if (act === 'live') {
      if (m.followers < 10000) { lifeToast('粉丝不足1万，直播带货没人看', 'bad'); return; }
      var sales = Math.round(m.followers * U.rand(0.10, 0.45) * (0.4 + m.heat / 100));
      if (isCivilJob(s)) sales = Math.min(sales, 3000);
      s.st.money += sales; m.totalIncome += sales;
      m.risk = U.clamp(m.risk + 16 * niche.risk, 0, 100);
      m.heat = U.clamp(m.heat + 8, 0, 100);
      m.lastPostMonth = monthKeyOf(s);
      s.st.stress = U.clamp(s.st.stress + 5, 0, 100);
      addLog(s, 'work', '你开了一场直播带货，佣金收入 ¥' + U.money(sales) + '。选品与话术的合规风险也随之累积（限流风险 ' + Math.round(m.risk) + '/100）。');
      return;
    }
    if (act === 'ad') {
      if (m.followers < 5000) { lifeToast('粉丝不足5000，还没有广告主找上门', 'bad'); return; }
      var fee = Math.round(m.followers * U.rand(0.05, 0.16));
      if (isCivilJob(s)) fee = Math.min(fee, 3000);
      s.st.money += fee; m.totalIncome += fee;
      m.risk = U.clamp(m.risk + 9 * niche.risk, 0, 100);
      m.followers = Math.max(0, Math.round(m.followers * U.rand(0.985, 0.999)));
      s.st.rep = U.clamp(s.st.rep - 1, -50, 100);
      addLog(s, 'work', '你接了一条广告，收入 ¥' + U.money(fee) + '，有粉丝留言「恰饭了」，口碑小幅受损。');
    }
  }
  G.mediaAct = mediaAct;
  function mediaMonthly(s) {
    var m = ensureLife(s).media;
    if (!m.active || s.age < 16) return;
    var niche = MEDIA_NICHES[m.niche] || MEDIA_NICHES.knowledge;
    var mk = monthKeyOf(s), throttled = mk < m.throttledUntil;
    m.months++;
    /* 粉丝自然增长/流失：热度驱动，断更掉粉，限流期增长打折 */
    var idleMonths = mk - m.lastPostMonth;
    var growthRate = (m.heat / 100) * 0.10 * niche.growth - 0.012;
    if (idleMonths >= 3) growthRate -= 0.05;
    if (throttled) growthRate = Math.min(growthRate, 0.002) - 0.02;
    var delta = Math.round(m.followers * growthRate + (idleMonths < 2 ? U.rand(20, 160) * niche.growth : 0));
    m.followers = Math.max(0, m.followers + delta);
    /* 爆款：小概率热度暴涨 */
    if (!throttled && idleMonths < 2 && U.chance(0.045 + (s.attrs.luck || 50) / 4000)) {
      var boom = Math.round(m.followers * U.rand(0.25, 0.9) + U.int(2000, 30000));
      m.followers += boom;
      m.heat = U.clamp(m.heat + 30, 0, 100);
      addLog(s, 'work', '【爆款】你的一期' + niche.n + '作品火了，单月涨粉 ' + U.money(boom) + '，总粉丝 ' + U.money(m.followers) + '！', true);
    }
    m.heat = U.clamp(m.heat - 7 + (idleMonths < 1 ? 4 : 0), 0, 100);
    /* 收入结算（与主业并行） */
    var inc = mediaIncomeOf(s);
    if (inc > 0) { s.st.money += inc; m.totalIncome += inc; }
    if (s.job || s.biz) s.st.stress = U.clamp(s.st.stress + 0.7, 0, 100); /* 主副业并行的精力成本 */
    /* 限流：风险积累触发，风险越高越容易被限流/警告 */
    m.risk = U.clamp(m.risk - 2.5, 0, 100);
    if (!throttled && m.risk > 25 && U.chance((m.risk - 25) / 220)) {
      m.throttledUntil = mk + U.int(2, 3);
      m.strikes++;
      m.heat = Math.round(m.heat * 0.45);
      m.followers = Math.round(m.followers * 0.94);
      m.risk = Math.max(10, m.risk - 35);
      s.st.rep = U.clamp(s.st.rep - 3, -50, 100);
      addLog(s, 'work', '【账号限流】你的' + niche.n + '账号因内容争议/带货投诉被平台限流 ' + (m.throttledUntil - mk) + ' 个月，流量与收入打两折，粉丝流失一批（累计违规 ' + m.strikes + ' 次）。', true);
      if (m.strikes >= 3 && U.chance(0.5)) {
        addLog(s, 'work', '多次违规后平台封禁了你的账号，副业被迫结束。', true);
        m.active = false; m.followers = 0; m.heat = 0;
      }
      return;
    }
    /* 公务员营利兼职纪律后果 */
    if (isCivilJob(s) && (m.followers >= 500000 || inc >= 3000) && m.warnedYear !== s.date.y && U.chance(0.30)) {
      m.warnedYear = s.date.y;
      s.st.corr = U.clamp(s.st.corr + 12, 0, 100);
      s.st.rep = U.clamp(s.st.rep - 6, -50, 100);
      ensureV4(s).discipline = (ensureV4(s).discipline || 0) + 1;
      addLog(s, 'corruption', '【纪检谈话】组织发现你以公务员身份运营营利性自媒体（粉丝 ' + U.money(m.followers) + '），对你诫勉谈话并责令整改，廉政风险上升。再犯将面临处分，建议注销账号。', true);
      if (U.chance(0.45)) {
        addLog(s, 'corruption', '整改要求下，你被迫注销了自媒体账号。', true);
        m.active = false; m.followers = 0; m.heat = 0;
      }
    }
    if (m.months % 12 === 0 && inc > 0) {
      addLog(s, 'work', '副业自媒体满 ' + (m.months / 12) + ' 年：粉丝 ' + U.money(m.followers) + '，本月收入约 ¥' + U.money(inc) + '，累计收入 ¥' + U.money(m.totalIncome) + '。');
    }
  }

  /* ---------------- 2) 迁居落户 ---------------- */
  var MOVE_DESTS = [
    { prov: '北京市', city: '北京市', county: '朝阳区', tier: 1 },
    { prov: '上海市', city: '上海市', county: '浦东新区', tier: 1 },
    { prov: '广东省', city: '深圳市', county: '南山区', tier: 1 },
    { prov: '浙江省', city: '杭州市', county: '西湖区', tier: 2 },
    { prov: '四川省', city: '成都市', county: '武侯区', tier: 2 },
    { prov: '湖北省', city: '武汉市', county: '江汉区', tier: 2 },
    { prov: '陕西省', city: '西安市', county: '雁塔区', tier: 2 },
    { prov: '河南省', city: '洛阳市', county: '洛龙区', tier: 3 },
    { prov: '四川省', city: '绵阳市', county: '涪城区', tier: 3 },
    { prov: '江西省', city: '赣州市', county: '章贡区', tier: 3 },
    { prov: '江苏省', city: '苏州市', county: '昆山市', tier: 4 },
    { prov: '浙江省', city: '金华市', county: '义乌市', tier: 4 },
    { prov: '四川省', city: '凉山彝族自治州', county: '西昌市', tier: 5 }
  ];
  G.MOVE_DESTS = MOVE_DESTS;
  var SETTLE_POINTS_NEED = { 1: 70, 2: 50, 3: 30, 4: 15, 5: 5 };
  function movePoints(s, dest) {
    var pts = G.eduRank(s) * 9; /* 学历积分：本科45/硕士54/博士63 */
    pts += Math.min(30, Math.floor(((s.social && s.social.months) || 0) / 12) * 3); /* 社保年限 */
    if ((s.finance.houses || []).some(function (h) { return h.city === dest.city; })) pts += 25; /* 目的地有房 */
    if (s.age < 45) pts += 10; else if (s.age >= 60) pts -= 10;
    if (s.job && !isCivilJob(s) && s.job.cat !== 'military') pts += 8; /* 稳定就业 */
    if ((s.certs || []).length) pts += Math.min(9, s.certs.length * 3);
    return Math.max(0, Math.round(pts));
  }
  G.movePoints = movePoints;
  function moveBlockReason(s) {
    if (s.age < 18) return '未成年随父母生活，不能独立迁居。';
    if (G.isStudent(s)) return '在校期间学籍在学校所在地，毕业后再考虑迁居。';
    if (G.isMilitary(s)) return '现役军人驻地由部队决定，退役/转业后才能迁居落户。';
    if (isCivilJob(s) && !s.flags.retired) return '公务员工作地由组织安排，迁居需走组织调动（平级调任/挂职交流），不能自行迁居。退休后可自由迁居。';
    return '';
  }
  G.moveBlockReason = moveBlockReason;
  function doMove(s, dest, settle, kidsMode) {
    var L = ensureLife(s), mv = L.move;
    var oldTier = s.loc.tier || 3, oldCity = s.loc.city;
    var cost = 6000 + Math.abs(dest.tier - oldTier) * 3000 + (settle ? 2000 : 0);
    if (kidsMode === '随迁') cost += 8000;
    if (s.st.money < cost) { lifeToast('现金不足，迁居需约 ¥' + U.money(cost), 'bad'); return false; }
    s.st.money -= cost;
    /* 工资随居住地：企业/自由职业按城市薪资系数同比调整；创业营收同理 */
    var wageRatio = G.wageFactor(dest.tier) / G.wageFactor(oldTier);
    if (s.job && s.job.salary && !isCivilJob(s) && s.job.cat !== 'military' && s.job.special !== 'biz') {
      s.job.salary = Math.max(2200, Math.round(s.job.salary * wageRatio));
      if (s.job.salaryFloor) s.job.salaryFloor = Math.round(s.job.salaryFloor * wageRatio);
    }
    if (s.biz) s.biz.rev = Math.max(5000, Math.round(s.biz.rev * (0.7 + 0.3 * wageRatio)));
    if (s.marriage && s.marriage.income) s.marriage.income = Math.round(s.marriage.income * (0.85 + 0.15 * wageRatio));
    s.loc = { prov: dest.prov, city: dest.city, county: dest.county, tier: dest.tier };
    mv.lastMoveMonth = monthKeyOf(s); mv.moves++;
    mv.kidsMode = kidsMode || '';
    if (settle) { mv.hukouProv = dest.prov; mv.hukouCity = dest.city; mv.hukouTier = dest.tier; mv.settled = true; }
    else mv.settled = mv.hukouCity === dest.city;
    s.st.stress = U.clamp(s.st.stress + 6, 0, 100);
    if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel - 2, 0, 100);
    var minorKids = (s.children || []).filter(function (c) { return c.age < 18; });
    minorKids.forEach(function (c) {
      if (kidsMode === '随迁') {
        c.bond = U.clamp(c.bond + 3, 0, 100);
        if (dest.tier < oldTier) c.talentScore = U.clamp(c.talentScore + 3, 0, 100); /* 更好城市教育资源 */
        if (dest.tier > oldTier) c.talentScore = U.clamp(c.talentScore - 2, 0, 100);
      } else if (kidsMode === '留守') {
        c.bond = U.clamp(c.bond - 6, 0, 100);
        c.talentScore = U.clamp(c.talentScore - 2, 0, 100);
      }
    });
    addLog(s, 'family', '你从' + oldCity + '迁居到' + dest.city + '（' + G.cityTierName(dest.tier) + '），搬家安家花费 ¥' + U.money(cost) + '。' +
      (settle ? '户口已迁入' + dest.city + '，享受当地教育、医保与购房资格。' : '户口仍在' + mv.hukouCity + '：异地医保报销打折' + (minorKids.length ? '，子女入学可能要交借读费' : '') + '。') +
      '当地生活成本约 ¥' + U.money(G.livingCost(dest.tier)) + '/月，薪资系数 ×' + G.wageFactor(dest.tier) +
      (minorKids.length ? '，未成年子女' + (kidsMode || '随行') + '。' : ''), true);
    return true;
  }
  G.doMove = doMove;
  function openMove(s) {
    s = s || G.state;
    var L = ensureLife(s), mv = L.move;
    var block = moveBlockReason(s);
    if (block) { lifeToast(block, 'bad'); addLog(s, 'family', block); return; }
    var cd = 24 - (monthKeyOf(s) - mv.lastMoveMonth);
    if (cd > 0 && mv.moves > 0) { lifeToast('刚迁居不久，' + cd + ' 个月后才能再次迁居', 'bad'); return; }
    var minorKids = (s.children || []).filter(function (c) { return c.age < 18; }).length;
    var opts = MOVE_DESTS.filter(function (d) { return d.city !== s.loc.city; }).map(function (d) {
      var pts = movePoints(s, d), need = SETTLE_POINTS_NEED[d.tier];
      return {
        t: '迁往' + d.city + '（' + G.cityTierName(d.tier) + '）',
        d: '生活成本 ¥' + U.money(G.livingCost(d.tier)) + '/月 · 薪资系数 ×' + G.wageFactor(d.tier) +
          ' · 落户积分 ' + pts + '/' + need + (pts >= need ? '（可落户）' : '（积分不足，只能迁居不能落户）'),
        dest: d
      };
    });
    beginChoice(s, {
      cancellable: true, cancelLabel: '暂不迁居', eyebrow: '迁 居 落 户', title: '选择目的地',
      desc: '现居住地 ' + s.loc.city + '（' + G.cityTierName(s.loc.tier) + '），户口在' + mv.hukouCity + (mv.settled ? '（已落户当地）' : '（未在居住地落户）') +
        '。迁居后工资与物价随居住地调整；落户看积分（学历/社保年限/房产/年龄/证书）。' + (minorKids ? '你有 ' + minorKids + ' 个未成年子女，迁居时需决定随迁还是留守。' : ''),
      options: opts,
      onPick: function (i, opt) {
        var d = opt.dest, pts = movePoints(s, d), canSettle = pts >= SETTLE_POINTS_NEED[d.tier];
        var sub = [];
        if (canSettle) sub.push({ t: '迁居并落户' + d.city, d: '积分达标 · 享受当地教育/医保/购房资格', settle: true });
        sub.push({ t: '只迁居，户口保留在' + mv.hukouCity, d: canSettle ? '保留原籍户口' : '积分不足，攒够积分/社保/房产后再落户 · 异地医保打折' + (minorKids ? '、子女借读费' : ''), settle: false });
        beginChoice(s, {
          cancellable: true, cancelLabel: '取消迁居', eyebrow: '迁 居 落 户', title: '迁往' + d.city,
          desc: '落户积分 ' + pts + '/' + SETTLE_POINTS_NEED[d.tier] + '。搬家安家约 ¥' + U.money(6000 + Math.abs(d.tier - (s.loc.tier || 3)) * 3000) + '。',
          options: sub,
          onPick: function (j, o2) {
            if (!minorKids) { doMove(s, d, o2.settle, ''); return; }
            beginChoice(s, {
              cancellable: true, cancelLabel: '取消迁居', eyebrow: '子 女 安 排', title: '未成年子女随迁还是留守',
              desc: '随迁：转学安家多花 ¥8,000，亲子关系与（迁往大城市时）教育资源提升；留守：由老人/亲属照看，每年汇抚养费与探望，亲子关系逐年疏远。',
              options: [
                { t: '子女随迁', d: '一家人不分开 · 花费+¥8,000', mode: '随迁' },
                { t: '子女留守老家', d: '省安家费 · 每年汇款探望 · 关系疏远', mode: '留守' }
              ],
              onPick: function (k2, o3) { doMove(s, d, o2.settle, o3.mode); }
            });
          }
        });
      }
    });
  }
  G.openMove = openMove;
  /* 迁居年度后果：未落户借读费、留守子女关系/汇款、落户补办机会 */
  function moveYearly(s) {
    var L = ensureLife(s), mv = L.move;
    var minorKids = (s.children || []).filter(function (c) { return c.age < 18; });
    if (!mv.settled && minorKids.length && mv.kidsMode !== '留守' && s.loc.tier <= 2) {
      var fee = minorKids.length * (s.loc.tier === 1 ? 20000 : 12000);
      s.st.money -= fee;
      addLog(s, 'family', '户口不在' + s.loc.city + '，子女借读/择校费今年支出 ¥' + U.money(fee) + '。落户后可免除。');
    }
    if (mv.kidsMode === '留守' && minorKids.length) {
      var remit = minorKids.length * 18000;
      s.st.money -= remit;
      minorKids.forEach(function (c) {
        c.bond = U.clamp(c.bond - 4, 0, 100);
        if (U.chance(0.3)) c.talentScore = U.clamp(c.talentScore - 1, 0, 100);
      });
      s.st.stress = U.clamp(s.st.stress + 3, 0, 100);
      addLog(s, 'family', '留守子女抚养费与探望往返今年支出 ¥' + U.money(remit) + '，孩子在电话里越来越生分，亲子关系下降。');
    }
    if (!mv.settled && s.age >= 18 && !moveBlockReason(s)) {
      var dest = { prov: s.loc.prov, city: s.loc.city, county: s.loc.county, tier: s.loc.tier };
      if (movePoints(s, dest) >= SETTLE_POINTS_NEED[dest.tier] && !s.pending && U.chance(0.5)) {
        s.pending = {
          kind: 'choice', eyebrow: '落 户 机 会', title: '积分已达标，可以落户' + dest.city,
          desc: '你的落户积分 ' + movePoints(s, dest) + '/' + SETTLE_POINTS_NEED[dest.tier] + ' 已达标。落户后子女入学、医保报销、购房资格都按本地居民待遇。',
          options: [
            { t: '办理落户（手续费 ¥2,000）', d: '户口迁入' + dest.city, cost: Math.min(2000, Math.max(0, s.st.money)), settle: true },
            { t: '暂不落户', d: '保留' + mv.hukouCity + '户口', settle: false }
          ],
          onPick: function (i, opt) {
            if (!opt.settle) return;
            s.st.money -= Math.min(2000, Math.max(0, s.st.money));
            mv.hukouProv = dest.prov; mv.hukouCity = dest.city; mv.hukouTier = dest.tier; mv.settled = true;
            addLog(s, 'family', '你成功落户' + dest.city + '，成为新' + dest.city.replace(/市$/, '') + '人。', true);
          }
        };
      }
    }
  }

  /* ---------------- 3) 父母赡养 ---------------- */
  var CARE_MODES = {
    none: { n: '未安排', monthly: 0 },
    support: { n: '按月给赡养费', monthly: 0 }, /* 金额在 supportAmt */
    together: { n: '接来同住', monthly: 1800 },
    nurse: { n: '请护工照护', monthly: 4500 },
    home: { n: '住养老院', monthly: 3800 }
  };
  function careMonthlyCost(s, who) {
    var pl = ensureLife(s).parents[who];
    if (!pl) return 0;
    var base = pl.care === 'support' ? (pl.supportAmt || 0) : (CARE_MODES[pl.care] ? CARE_MODES[pl.care].monthly : 0);
    var sibs = (s.fam.siblings || []).length;
    return Math.round(base / (1 + sibs)); /* 兄弟姐妹分摊赡养成本（照护链） */
  }
  G.careMonthlyCost = careMonthlyCost;
  function parentDie(s, who, cause) {
    var fam = s.fam && s.fam[who];
    if (!fam || !fam.alive) return;
    fam.alive = false;
    var pl = ensureLife(s).parents[who];
    var label = who === 'father' ? '父亲' : '母亲';
    var pAge = parentAge(s, who);
    addLog(s, 'family', label + fam.name + '去世了，享年 ' + pAge + ' 岁' + (cause ? '（' + cause + '）' : '') + '。', true);
    /* 丧葬：基础丧葬费随城市等级，兄弟姐妹分摊；赡养投入多者身后事更体面 */
    if (pl && !pl.funeralDone) {
      pl.funeralDone = true;
      var funeral = Math.round((s.loc.tier <= 1 ? 80000 : s.loc.tier === 2 ? 55000 : 35000) / (1 + (s.fam.siblings || []).length));
      if (s.age >= 18) {
        s.st.money -= funeral;
        addLog(s, 'family', '你操办了' + label + '的丧事（殡仪、墓地/骨灰寄存、答谢亲友），你承担的丧葬支出约 ¥' + U.money(funeral) + '。' +
          (pl.totalPaid > 100000 ? '这些年你赡养尽心，亲友都说老人走得安详体面。' : pl.bond < 40 ? '想到这些年陪伴太少，你心里满是愧疚。' : ''), true);
        s.st.stress = U.clamp(s.st.stress + (pl.bond >= 60 ? 14 : 9), 0, 100);
        s.st.hp = U.clamp(s.st.hp - 2, 0, 100);
        if (pl.totalPaid > 150000) s.st.rep = U.clamp(s.st.rep + 4, -50, 100); /* 孝名远播 */
      }
      pl.care = 'none'; pl.supportAmt = 0;
    }
    inheritFromParent(s, who);
  }
  G.parentDie = parentDie;
  /* 父母年度：年龄/健康衰减/疾病/死亡（替代旧版扁平概率，赡养安排真实影响） */
  function parentsYearly(s) {
    var L = ensureLife(s);
    ['father', 'mother'].forEach(function (who) {
      var fam = s.fam && s.fam[who];
      var pl = L.parents[who];
      if (!fam || !fam.alive || !pl) return;
      var pAge = parentAge(s, who);
      var label = who === 'father' ? '父亲' : '母亲';
      /* 健康衰减：55岁后逐年下滑，照护安排减缓，配偶照护链负担加重另一方 */
      var decay = pAge < 55 ? 0.15 : 0.7 + (pAge - 55) * 0.075;
      if (pl.care === 'together' || pl.care === 'nurse') decay *= 0.55;
      else if (pl.care === 'home') decay *= 0.75;
      else if (pl.care === 'support') decay *= 0.85;
      var otherWho = who === 'father' ? 'mother' : 'father';
      var other = s.fam[otherWho], otherPl = L.parents[otherWho];
      if (other && other.alive && otherPl && otherPl.hp < 40 && pl.care === 'none') decay *= 1.35; /* 老伴照护链：一方失能拖垮另一方 */
      var monthsSinceVisit = monthKeyOf(s) - (pl.lastVisitMonth || 0);
      if (pAge >= 70 && monthsSinceVisit > 24 && pl.care === 'none') { decay *= 1.25; pl.bond = U.clamp(pl.bond - 4, 0, 100); }
      pl.hp = U.clamp(pl.hp - decay + U.rand(-0.6, 0.8), 0, 100);
      fam.hp = Math.round(pl.hp);
      /* 老年疾病事件 */
      if (pAge >= 62 && U.chance(0.10 + Math.max(0, pAge - 70) * 0.006) && pl.illYear !== s.date.y) {
        pl.illYear = s.date.y;
        var ill = U.pick(['高血压加重', '糖尿病并发症', '冠心病', '脑梗塞', '髋部骨折', '肺炎', '白内障手术']);
        var illCost = U.int(8000, 90000);
        pl.hp = U.clamp(pl.hp - U.int(6, 16), 0, 100);
        var share = s.age >= 18 ? Math.round(illCost / (1 + (s.fam.siblings || []).length) * (pl.care === 'none' ? 0.6 : 1)) : 0;
        if (share > 0) { s.st.money -= share; pl.totalPaid += share; }
        addLog(s, 'family', label + '因' + ill + '住院治疗，医疗支出约 ¥' + U.money(illCost) + (share ? '，你承担 ¥' + U.money(share) : '') + '。老人健康降至 ' + Math.round(pl.hp) + '/100。', true);
        if (pl.hp < 35 && s.age >= 18 && !s.pending) {
          s.pending = {
            kind: 'choice', eyebrow: '父 母 病 危', title: label + '病情加重',
            desc: label + '今年 ' + pAge + ' 岁，健康只剩 ' + Math.round(pl.hp) + '/100。医生说需要人陪护，你怎么安排？',
            options: [
              { t: '赶回去陪护一段时间', d: '花费约 ¥6,000 · 老人健康与亲情回升，你压力+6', cost: Math.min(6000, Math.max(0, s.st.money)), act: 'accompany' },
              { t: '请专业护工并升级照护', d: '转为护工照护模式（月费 ¥4,500，兄弟姐妹分摊）', act: 'nurse' },
              { t: '电话慰问，寄些营养品', d: '花费 ¥1,000 · 效果有限', cost: Math.min(1000, Math.max(0, s.st.money)), act: 'call' }
            ],
            onPick: function (i, opt) {
              if (opt.act === 'accompany') {
                s.st.money -= Math.min(6000, Math.max(0, s.st.money));
                pl.hp = U.clamp(pl.hp + 7, 0, 100); pl.bond = U.clamp(pl.bond + 8, 0, 100);
                pl.lastVisitMonth = monthKeyOf(s);
                s.st.stress = U.clamp(s.st.stress + 6, 0, 100);
                addLog(s, 'family', '你请假赶回去陪护' + label + '，老人精神明显好转。');
              } else if (opt.act === 'nurse') {
                pl.care = 'nurse'; pl.hp = U.clamp(pl.hp + 4, 0, 100);
                addLog(s, 'family', '你为' + label + '请了专业护工，照护走上正轨（可在「父母赡养」调整）。');
              } else {
                s.st.money -= Math.min(1000, Math.max(0, s.st.money));
                pl.bond = U.clamp(pl.bond - 3, 0, 100);
                addLog(s, 'family', '你打了电话、寄了营养品。' + label + '嘴上说没事，挂了电话叹了口气。');
              }
            }
          };
        }
      }
      /* 失能提醒：健康低且无照护安排，子女压力与舆论压力 */
      if (pl.hp < 40 && pl.care === 'none' && s.age >= 25) {
        s.st.stress = U.clamp(s.st.stress + 4, 0, 100);
        if (U.chance(0.6)) addLog(s, 'family', label + '身体大不如前（健康 ' + Math.round(pl.hp) + '/100），生活需要人照料。可在「主动行动·父母赡养」安排同住/护工/养老院。');
      }
      /* 死亡概率：年龄主导，健康与照护修正 */
      var deathP = pAge < 55 ? 0.002 : pAge < 65 ? 0.007 : pAge < 75 ? 0.022 : pAge < 85 ? 0.065 : pAge < 95 ? 0.16 : 0.32;
      if (pl.hp < 30) deathP *= 2.1; else if (pl.hp < 45) deathP *= 1.5; else if (pl.hp > 75) deathP *= 0.6;
      if (pl.care === 'together' || pl.care === 'nurse') deathP *= 0.72;
      else if (pl.care === 'home' || pl.care === 'support') deathP *= 0.88;
      if (pl.hp <= 2 || U.chance(deathP)) parentDie(s, who, pl.hp <= 2 ? '久病离世' : '');
    });
  }
  G.parentsYearly = parentsYearly;
  function openParentsCare(s) {
    s = s || G.state;
    var L = ensureLife(s);
    var alive = ['father', 'mother'].filter(function (w) { return s.fam[w] && s.fam[w].alive; });
    if (!alive.length) { lifeToast('父母都已去世', 'bad'); return; }
    var opts = alive.map(function (who) {
      var pl = L.parents[who], fam = s.fam[who];
      return {
        t: (who === 'father' ? '父亲 ' : '母亲 ') + fam.name + '（' + parentAge(s, who) + '岁）',
        d: '健康 ' + Math.round(pl.hp) + '/100 · 亲情 ' + Math.round(pl.bond) + '/100 · 当前安排：' + CARE_MODES[pl.care].n +
          (careMonthlyCost(s, who) ? '（你月付 ¥' + U.money(careMonthlyCost(s, who)) + '）' : '') +
          ' · 累计赡养支出 ¥' + U.money(pl.totalPaid),
        who: who
      };
    });
    beginChoice(s, {
      cancellable: true, cancelLabel: '关闭', eyebrow: '父 母 赡 养', title: '赡养安排',
      desc: '父母健康随年龄衰减，照护安排能减缓衰减、降低病危与离世风险。' + ((s.fam.siblings || []).length ? '你有 ' + s.fam.siblings.length + ' 个兄弟姐妹，赡养费用均摊。' : '你是独生子女，照护责任全在你身上。'),
      options: opts,
      onPick: function (i, opt) { openParentMenu(s, opt.who); }
    });
  }
  G.openParentsCare = openParentsCare;
  function openParentMenu(s, who) {
    var pl = ensureLife(s).parents[who], fam = s.fam[who];
    var label = who === 'father' ? '父亲' : '母亲';
    var visitCost = s.loc.tier <= 1 ? 2500 : s.loc.tier === 2 ? 1800 : 1200;
    beginChoice(s, {
      cancellable: true, cancelLabel: '返回', eyebrow: '父 母 赡 养', title: label + ' ' + fam.name + '（' + parentAge(s, who) + '岁）',
      desc: '健康 ' + Math.round(pl.hp) + '/100 · 亲情 ' + Math.round(pl.bond) + '/100 · 当前：' + CARE_MODES[pl.care].n +
        (pl.care === 'support' ? ' ¥' + U.money(pl.supportAmt) + '/月' : '') + ' · 上次探望 ' + Math.max(0, monthKeyOf(s) - pl.lastVisitMonth) + ' 个月前',
      options: [
        { t: '回家探望陪伴', d: '花费 ¥' + U.money(visitCost) + ' · 亲情+8，老人健康+2，你压力-4', cost: visitCost, act: 'visit' },
        { t: '按月给赡养费 ¥2,000', d: '每月自动转账 · 减缓健康衰减', act: 'support2000' },
        { t: '按月给赡养费 ¥5,000', d: '每月自动转账 · 老人生活明显改善', act: 'support5000' },
        { t: '接来同住', d: '安家费 ¥15,000 + 每月生活开支 ¥1,800 · 照护效果最好，夫妻感情略受影响', cost: 15000, act: 'together' },
        { t: '请护工照护', d: '每月 ¥4,500（兄弟姐妹分摊）· 适合失能老人', act: 'nurse' },
        { t: '送养老院', d: '每月 ¥3,800（兄弟姐妹分摊）· 专业照护，亲情略降', act: 'home' },
        { t: '陪老人就医体检', d: '花费 ¥3,000 · 健康+5，及早发现问题', cost: 3000, act: 'doctor' },
        { t: '取消当前照护安排', d: '停止月付，老人自理', act: 'none' }
      ],
      onPick: function (i, opt) {
        if (opt.act === 'visit') {
          s.st.money -= visitCost; pl.totalPaid += visitCost;
          pl.bond = U.clamp(pl.bond + 8, 0, 100); pl.hp = U.clamp(pl.hp + 2, 0, 100);
          pl.lastVisitMonth = monthKeyOf(s);
          s.st.stress = U.clamp(s.st.stress - 4, 0, 100);
          addLog(s, 'family', '你回家探望' + label + '，陪老人吃饭聊天、检查了家里的水电药品。老人高兴得像个孩子。');
        } else if (opt.act === 'support2000' || opt.act === 'support5000') {
          pl.care = 'support'; pl.supportAmt = opt.act === 'support2000' ? 2000 : 5000;
          pl.bond = U.clamp(pl.bond + 4, 0, 100);
          addLog(s, 'family', '你开始每月给' + label + '赡养费 ¥' + U.money(pl.supportAmt) + ((s.fam.siblings || []).length ? '（与兄弟姐妹分摊，你月付 ¥' + U.money(careMonthlyCost(s, who)) + '）' : '') + '。');
        } else if (opt.act === 'together') {
          s.st.money -= 15000; pl.totalPaid += 15000;
          pl.care = 'together'; pl.bond = U.clamp(pl.bond + 10, 0, 100); pl.lastVisitMonth = monthKeyOf(s);
          if (s.marriage) s.marriage.rel = U.clamp(s.marriage.rel - 3, 0, 100);
          addLog(s, 'family', '你把' + label + '接来同住，收拾出一间朝阳的房间。老人嘴上说怕添麻烦，眼睛却亮了。', true);
        } else if (opt.act === 'nurse' || opt.act === 'home') {
          pl.care = opt.act;
          if (opt.act === 'home') pl.bond = U.clamp(pl.bond - 5, 0, 100);
          addLog(s, 'family', '你为' + label + '安排了' + CARE_MODES[opt.act].n + '，每月约 ¥' + U.money(CARE_MODES[opt.act].monthly) + ((s.fam.siblings || []).length ? '，与兄弟姐妹分摊' : '') + '。');
        } else if (opt.act === 'doctor') {
          s.st.money -= 3000; pl.totalPaid += 3000;
          pl.hp = U.clamp(pl.hp + 5, 0, 100); pl.bond = U.clamp(pl.bond + 3, 0, 100);
          pl.lastVisitMonth = monthKeyOf(s);
          addLog(s, 'family', '你陪' + label + '做了全面体检，调整了用药，老人健康回升。');
        } else if (opt.act === 'none') {
          pl.care = 'none'; pl.supportAmt = 0;
          pl.bond = U.clamp(pl.bond - 4, 0, 100);
          addLog(s, 'family', '你取消了对' + label + '的照护安排，老人说自己能行。');
        }
      }
    });
  }

  /* ---------------- 4) 子女双向金钱流 ---------------- */
  function ensureAdult(c, s) {
    if (!c.adult) c.adult = { career: '', income: 0, married: false, spouse: '', kids: 0, city: s.loc.city, score: 60, stage: '求学' };
    var a = c.adult;
    if (!a.status) a.status = a.career ? '就业' : (c.age >= 22 ? '待业' : '求学');
    if (typeof a.incomeBase !== 'number') a.incomeBase = a.income || 0;
    if (typeof a.urgeCount !== 'number') a.urgeCount = 0;
    if (typeof a.askCount !== 'number') a.askCount = 0;
    if (typeof a.lastAskMonth !== 'number') a.lastAskMonth = -99;
    if (typeof a.filialTotal !== 'number') a.filialTotal = 0;
    if (typeof a.away !== 'boolean') a.away = !!(a.city && s.loc && a.city !== s.loc.city);
    return a;
  }
  G.ensureAdult = ensureAdult;
  var AWAY_CITIES = ['北京市', '上海市', '深圳市', '杭州市', '成都市', '武汉市', '西安市', '南京市'];
  /* 成年子女状态机：就业/失业/离异/定居异地/创业成败 */
  function kidStatusYearly(s, c) {
    var a = ensureAdult(c, s);
    if (c.age < 22) return;
    if (!a.career) { a.status = c.age >= 25 ? '待业' : '求学'; return; }
    if (a.status === '失业') {
      a.unemployedYears = (a.unemployedYears || 0) + 1;
      if (U.chance(0.45 + (a.score || 50) / 250)) {
        a.status = '就业';
        a.income = Math.round(Math.max(3500, (a.incomeBase || 6000) * U.rand(0.85, 1.1)));
        a.incomeBase = a.income;
        addLog(s, 'family', c.name + '重新找到工作（' + a.career + '），月收入约 ¥' + U.money(a.income) + '，失业的日子总算熬过去了。', true);
      } else {
        a.income = 0;
        c.bond = U.clamp(c.bond - 2, 0, 100);
        addLog(s, 'family', c.name + '失业已 ' + a.unemployedYears + ' 年，投了许多简历没有回音，人越来越消沉。');
      }
      return;
    }
    a.status = '就业';
    a.unemployedYears = 0;
    a.incomeBase = a.income || a.incomeBase;
    var jobLossP = 0.028 + ((a.score || 60) < 45 ? 0.03 : 0) + (a.career === '创业者' ? 0.05 : 0) + (c.age >= 45 ? 0.015 : 0);
    if (U.chance(jobLossP)) {
      a.status = '失业'; a.unemployedYears = 0; a.justLostJobYear = s.date.y;
      addLog(s, 'family', c.name + (a.career === '创业者' ? '的创业项目失败了，公司注销' : '被公司裁员了') + '，暂时没了收入。', true);
      a.income = 0;
      s.st.stress = U.clamp(s.st.stress + 4, 0, 100);
      return;
    }
    /* 离婚 */
    if (a.married && U.chance(0.012 + (c.bond < 40 ? 0.008 : 0))) {
      a.married = false; a.divorced = true;
      var exName = a.spouse; a.spouse = '';
      a.income = Math.round(a.income * 0.9);
      if (a.kids > 0) a.income = Math.round(a.income * 0.92); /* 抚养费 */
      addLog(s, 'family', c.name + '与' + exName + '离婚了' + (a.kids ? '，孩子由' + (U.chance(0.6) ? c.name : '对方') + '抚养，抚养费每月支出' : '') + '。你劝孩子想开点，日子还得往前过。', true);
      c.bond = U.clamp(c.bond + 3, 0, 100);
      return;
    }
    if (a.divorced && !a.married && c.age <= 50 && U.chance(0.10)) {
      a.married = true; a.divorced = false;
      a.spouse = G.randomName ? G.randomName(c.gender === '男' ? '女' : '男') : '伴侣';
      addLog(s, 'family', c.name + '再婚了，配偶是' + a.spouse + '，这次看着踏实多了。', true);
      return;
    }
    /* 定居异地 */
    if (!a.away && c.age >= 24 && c.age <= 42 && U.chance(0.035)) {
      a.away = true;
      a.city = U.pick(AWAY_CITIES.filter(function (x) { return x !== s.loc.city; }));
      a.income = Math.round(a.income * 1.12);
      a.incomeBase = a.income;
      addLog(s, 'family', c.name + '决定定居' + a.city + '发展，收入涨了，但离家远了，逢年过节才能回来。', true);
    }
  }
  /* 啃老开口：失业/低收入/买房结婚时向父母求助（博弈：给/半给/拒绝） */
  function kidAskPopup(s, c, need, reason) {
    var a = ensureAdult(c, s);
    a.askCount++;
    a.lastAskMonth = monthKeyOf(s);
    var half = Math.min(Math.round(need / 2), Math.max(0, Math.round(s.st.money * 0.5)));
    var full = Math.min(need, Math.max(0, s.st.money));
    s.pending = {
      kind: 'choice', eyebrow: '子 女 开 口', title: c.name + '向你求助',
      desc: c.name + '今年 ' + c.age + ' 岁，' + reason + '，开口想让你支持 ¥' + U.money(need) + '。你现有现金 ¥' + U.money(Math.max(0, s.st.money)) + '，亲子关系 ' + Math.round(c.bond) + '/100。',
      options: [
        { t: '量力支持一半（¥' + U.money(half) + '）', d: '帮一把但不包办 · 亲子关系+5', cost: half, act: 'half' },
        { t: '全额支持（¥' + U.money(full) + '）', d: '父母全力托举 · 亲子关系+9，孩子可能形成依赖', cost: full, act: 'full' },
        { t: '拒绝，帮孩子想别的办法', d: '亲子关系-7 · 孩子可能自立自强，也可能记恨', act: 'refuse' }
      ],
      onPick: function (i, opt) {
        if (opt.act === 'refuse') {
          c.bond = U.clamp(c.bond - 7, 0, 100);
          if (U.chance(0.45)) {
            a.score = U.clamp((a.score || 50) + 5, 0, 100);
            addLog(s, 'family', '你拒绝了' + c.name + '的求助，陪孩子一起算账、找门路。孩子咬牙自己扛了过去，人成熟了不少。');
          } else {
            addLog(s, 'family', '你拒绝了' + c.name + '。孩子沉默了很久，之后联系明显少了。');
          }
          return;
        }
        var amt = opt.act === 'half' ? half : full;
        s.st.money -= amt;
        c.bond = U.clamp(c.bond + (opt.act === 'full' ? 9 : 5), 0, 100);
        if (a.status === '失业') {
          a.score = U.clamp((a.score || 50) + 3, 0, 100);
          if (U.chance(opt.act === 'full' ? 0.35 : 0.5)) {
            a.status = '就业';
            a.income = Math.round(Math.max(4000, (a.incomeBase || 6500) * U.rand(0.9, 1.05)));
            a.incomeBase = a.income;
            addLog(s, 'family', '你的支持帮' + c.name + '渡过难关，孩子重新就业，月收入约 ¥' + U.money(a.income) + '。', true);
            return;
          }
        }
        if (opt.act === 'full' && U.chance(0.3)) a.dependent = true; /* 全额包办养出依赖，下次开口更理直气壮 */
        addLog(s, 'family', '你支持了' + c.name + ' ¥' + U.money(amt) + '。' + (a.dependent ? '孩子似乎习惯了有事找爸妈。' : '孩子连声道谢，说以后一定孝顺你们。'));
      }
    };
  }
  /* 催婚催生连续博弈 */
  function urgePopup(s, c, kind) {
    var a = ensureAdult(c, s);
    var isMarry = kind === 'marry';
    s.pending = {
      kind: 'choice', eyebrow: isMarry ? '催 婚 博 弈' : '催 生 博 弈',
      title: (isMarry ? '催' : '催') + c.name + (isMarry ? '结婚' : '生孩子'),
      desc: c.name + '今年 ' + c.age + ' 岁，' + (isMarry ? '还没成家' : '结婚了还没孩子') + '。你已经催过 ' + a.urgeCount + ' 次，亲子关系 ' + Math.round(c.bond) + '/100。催得越急，孩子越抗拒；完全不催，又怕耽误了。',
      options: [
        { t: '温和提醒，介绍靠谱对象/聊聊育儿', d: '亲子关系-1 · 成家/生育意愿小幅提升', act: 'soft' },
        { t: '强硬施压：再不' + (isMarry ? '结婚' : '生') + '就别回家', d: '亲子关系大幅下降 · 可能妥协，也可能翻脸搬走', act: 'hard' },
        { t: '尊重孩子，不催了', d: '亲子关系+6 · 孩子自己做主', act: 'free' }
      ],
      onPick: function (i, opt) { urgeResolve(s, c, kind, opt.act); }
    };
  }
  function urgeResolve(s, c, kind, act) {
    var a = ensureAdult(c, s);
    if (act === 'free') {
      c.bond = U.clamp(c.bond + 6, 0, 100);
      a.urgeCount = Math.max(0, a.urgeCount - 1);
      addLog(s, 'family', '你告诉' + c.name + '：' + (kind === 'marry' ? '结婚' : '生孩子') + '的事你自己做主，爸妈不催了。孩子明显松了口气，主动陪你聊了很久。');
      return;
    }
    a.urgeCount++;
    var resist = Math.min(0.75, 0.18 + a.urgeCount * 0.11 - (c.bond - 50) / 300);
    if (act === 'soft') {
      c.bond = U.clamp(c.bond - 1, 0, 100);
      if (kind === 'marry') a.marryBoost = true; else a.babyBoost = true;
      addLog(s, 'family', '你温和地催了催' + c.name + (kind === 'marry' ? '的婚事，还张罗介绍对象' : '，聊了聊带孙辈的快乐') + '。孩子嘴上敷衍，心里多少听进去一点。');
      return;
    }
    /* 强硬施压：连续博弈，抗拒随催促次数上升 */
    if (U.chance(resist)) {
      c.bond = U.clamp(c.bond - 14, 0, 100);
      if (a.urgeCount >= 3 && U.chance(0.4)) {
        a.away = true; a.city = U.pick(AWAY_CITIES);
        addLog(s, 'family', c.name + '被催急了，搬去' + a.city + '定居，过年都不回来，电话也很少接。催婚催成了疏远。', true);
      } else {
        addLog(s, 'family', c.name + '和你大吵一架：我的' + (kind === 'marry' ? '婚姻' : '人生') + '我自己做主！亲子关系明显受损。');
      }
      s.st.stress = U.clamp(s.st.stress + 5, 0, 100);
    } else {
      c.bond = U.clamp(c.bond - 6, 0, 100);
      if (kind === 'marry') {
        a.married = true; a.divorced = false;
        a.spouse = G.randomName ? G.randomName(c.gender === '男' ? '女' : '男') : '伴侣';
        addLog(s, 'family', '在你的强硬催促下，' + c.name + '妥协结婚了，配偶是' + a.spouse + '。婚礼办了，孩子脸上的笑却有点勉强。', true);
      } else {
        a.kids = (a.kids || 0) + 1;
        if (G.syncGrandchildren) G.syncGrandchildren(s);
        addLog(s, 'family', '在你的催促下，' + c.name + '有了孩子，你当上了' + (s.gender === '男' ? '爷爷/外公' : '奶奶/外婆') + '。', true);
      }
    }
  }
  /* 子女年度（2月结算，避开 v6 成年线时序）：状态机 + 啃老 + 反哺 + 催婚催生 */
  function kidsYearly(s) {
    var L = ensureLife(s);
    if (L.kidYear === s.date.y) return;
    L.kidYear = s.date.y;
    var adults = (s.children || []).filter(function (c) { return c.age >= 22; });
    adults.forEach(function (c) { kidStatusYearly(s, c); });
    /* 反哺：父母年长/退休后，成年子女按收入与亲情年度养老钱 */
    adults.forEach(function (c) {
      var a = ensureAdult(c, s);
      if ((s.age >= 55 || s.flags.retired) && a.status === '就业' && a.income >= 7000 && c.bond >= 45) {
        var rate = 0.02 + Math.max(0, c.bond - 50) / 100 * 0.07;
        if (a.away) rate *= 0.55; /* 定居异地：钱少但节日红包补 */
        var amt = Math.round(Math.min(120000, a.income * 12 * rate));
        if (s.st.money < 0) amt = Math.round(amt * 1.8); /* 父母困难时救急 */
        if (amt >= 3000) {
          s.st.money += amt;
          a.filialTotal += amt;
          if (a.away) amt += 0; /* 红包已含在日志口径 */
          addLog(s, 'family', c.name + '今年给你转了 ¥' + U.money(amt) + ' 养老钱' + (a.away ? '（定居' + a.city + '，节日还发了红包）' : '') + '。养儿防老，莫过如此。');
        }
      }
    });
    if (s.pending) return;
    /* 啃老开口（每年至多一个孩子） */
    for (var i = 0; i < adults.length; i++) {
      var c = adults[i], a = ensureAdult(c, s);
      if (monthKeyOf(s) - a.lastAskMonth < 18) continue;
      var need = 0, reason = '';
      if ((a.status === '失业' || a.justLostJobYear === s.date.y) && s.age < 75) { need = U.int(30000, 90000); reason = '失业在家，房租和生活费快撑不住了'; }
      else if (a.status === '就业' && a.income > 0 && a.income < 5500 && c.age <= 35 && U.chance(0.35)) { need = U.int(20000, 60000); reason = '收入不高，攒不下钱'; }
      else if (a.married && c.age >= 26 && c.age <= 36 && !a.houseHelped && U.chance(0.16)) { need = U.int(100000, 300000); reason = '想买房安家，首付还差一截'; a.houseHelped = true; }
      else if (a.dependent && U.chance(0.3)) { need = U.int(20000, 80000); reason = '又遇到了用钱的地方，习惯性地找爸妈'; }
      if (need && s.st.money > 20000) { kidAskPopup(s, c, need, reason); return; }
    }
    /* 催婚催生（每年至多一次，孩子26岁后） */
    if (L.urgeYear === s.date.y) return;
    for (var j = 0; j < adults.length; j++) {
      var c2 = adults[j], a2 = ensureAdult(c2, s);
      if (!a2.married && c2.age >= 27 && c2.age <= 40 && U.chance(0.55)) {
        L.urgeYear = s.date.y; urgePopup(s, c2, 'marry'); return;
      }
      if (a2.married && !a2.kids && c2.age >= 29 && c2.age <= 40 && U.chance(0.45)) {
        L.urgeYear = s.date.y; urgePopup(s, c2, 'baby'); return;
      }
    }
  }
  G.kidsYearly = kidsYearly;
  function openKidFamily(s) {
    s = s || G.state;
    var adults = (s.children || []).map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return x.c.age >= 18; });
    if (!adults.length) { lifeToast('还没有成年子女', 'bad'); return; }
    beginChoice(s, {
      cancellable: true, cancelLabel: '关闭', eyebrow: '子 女 往 来', title: '成年子女状态',
      desc: '子女状态会随年份变化：就业/失业/离婚/定居异地。你年长后，子女会按收入与亲情反哺养老钱；子女困难时也可能开口求助。',
      options: adults.map(function (x) {
        var a = ensureAdult(x.c, s);
        return {
          t: x.c.name + '（' + x.c.age + '岁 · ' + a.status + '）',
          d: (a.career || '摸索中') + (a.income ? ' · 月入 ¥' + U.money(a.income) : ' · 无收入') +
            ' · ' + (a.married ? '已婚' : a.divorced ? '离异' : '未婚') + (a.kids ? ' · ' + a.kids + '个孩子' : '') +
            ' · ' + (a.away ? '定居' + a.city : '在本地') + ' · 亲子关系 ' + Math.round(x.c.bond) + '/100' +
            (a.filialTotal ? ' · 累计反哺 ¥' + U.money(a.filialTotal) : ''),
          idx: x.i
        };
      }),
      onPick: function (i, opt) { openKidMenu(s, opt.idx); }
    });
  }
  G.openKidFamily = openKidFamily;
  function openKidMenu(s, idx) {
    var c = s.children[idx];
    if (!c) return;
    var a = ensureAdult(c, s);
    var opts = [
      { t: '打电话聊聊近况', d: '亲子关系+3，你压力-2', act: 'call' },
      { t: '资助 ¥50,000', d: '亲子关系+5，孩子事业/生活改善', cost: 50000, act: 'give' }
    ];
    if (!a.married && c.age >= 24) opts.push({ t: '催婚', d: '已催 ' + a.urgeCount + ' 次 · 催得越急越抗拒', act: 'urgeMarry' });
    if (a.married && !a.kids && c.age >= 26) opts.push({ t: '催生', d: '已催 ' + a.urgeCount + ' 次 · 催得越急越抗拒', act: 'urgeBaby' });
    if (s.age >= 55 || s.flags.retired) opts.push({ t: '聊聊养老安排', d: '探探孩子反哺与照护意愿', act: 'pension' });
    beginChoice(s, {
      cancellable: true, cancelLabel: '返回', eyebrow: '子 女 往 来', title: c.name + '（' + c.age + '岁 · ' + a.status + '）',
      desc: (a.career || '摸索中') + (a.income ? ' · 月入 ¥' + U.money(a.income) : '') + ' · ' + (a.away ? '定居' + a.city : '在本地') + ' · 亲子关系 ' + Math.round(c.bond) + '/100',
      options: opts,
      onPick: function (i, opt) {
        if (opt.act === 'call') {
          c.bond = U.clamp(c.bond + 3, 0, 100);
          s.st.stress = U.clamp(s.st.stress - 2, 0, 100);
          addLog(s, 'family', '你和' + c.name + '通了很久电话，聊工作、聊生活，关系又近了一点。');
        } else if (opt.act === 'give') {
          s.st.money -= 50000;
          c.bond = U.clamp(c.bond + 5, 0, 100);
          a.score = U.clamp((a.score || 50) + 3, 0, 100);
          if (a.status === '失业' && U.chance(0.5)) {
            a.status = '就业';
            a.income = Math.round(Math.max(4000, (a.incomeBase || 6500) * 0.95));
            a.incomeBase = a.income;
            addLog(s, 'family', '你的资助帮' + c.name + '重新就业，月收入约 ¥' + U.money(a.income) + '。', true);
          } else addLog(s, 'family', '你资助了' + c.name + ' ¥50,000，孩子很感激。');
        } else if (opt.act === 'urgeMarry') urgePopup(s, c, 'marry');
        else if (opt.act === 'urgeBaby') urgePopup(s, c, 'baby');
        else if (opt.act === 'pension') {
          if (c.bond >= 60 && a.status === '就业') {
            c.bond = U.clamp(c.bond + 2, 0, 100);
            addLog(s, 'family', c.name + '拍着胸脯说：爸妈养老的事包在我身上，每年养老钱只多不少。');
          } else if (a.away) {
            addLog(s, 'family', c.name + '在' + a.city + '安了家，说只能多打钱、少陪伴，语气里有些愧疚。');
          } else {
            c.bond = U.clamp(c.bond - 2, 0, 100);
            addLog(s, 'family', '聊到养老，' + c.name + '支支吾吾，自己日子也不宽裕。');
          }
        }
      }
    });
  }

  /* ---------------- 5) 医保保险 ---------------- */
  function medicalType(s) {
    var L = ensureLife(s);
    var months = (s.social && s.social.months) || 0;
    if (s.flags.retired && months >= 180) return { k: '职工退休医保', rate: 0.80, deductible: 800, cap: 400000 };
    if ((s.job && s.job.insured !== false && s.job.special !== 'biz') || months >= 12) return { k: '职工医保', rate: 0.75, deductible: 1000, cap: 300000 };
    if (L.ins.residentYear === s.date.y) return { k: '居民医保', rate: 0.55, deductible: 800, cap: 150000 };
    if (s.age < 18) return { k: '居民医保（家庭参保）', rate: 0.55, deductible: 800, cap: 150000 };
    return { k: '无医保', rate: 0, deductible: 0, cap: 0 };
  }
  G.medicalType = medicalType;
  var POLICY_DEFS = {
    million: { n: '百万医疗险', desc: '医保报销后自付超1万免赔额部分100%赔付（年上限200万），等待期90天', maxAge: 65 },
    critical: { n: '重疾险（保额30万）', desc: '确诊重疾（重症/恶性肿瘤等）一次性赔付30万，等待期90天，赔付后保单终止', maxAge: 60 },
    accident: { n: '意外险', desc: '意外医疗自付部分赔80%，大额意外另给付2万伤残/康复金，无等待期', maxAge: 70 }
  };
  G.POLICY_DEFS = POLICY_DEFS;
  function insurancePremium(s, key) {
    var age = s.age;
    var base = key === 'million' ? 280 + age * 16 : key === 'critical' ? 1800 + age * 85 : 300;
    var sick = ensureV4(s).diseases.some(function (d) { return d.sev >= 2; });
    if (sick && key !== 'accident') base = Math.round(base * 1.5); /* 带病投保加费 */
    return Math.round(base);
  }
  G.insurancePremium = insurancePremium;
  /* 医疗结算：医保报销 → 百万医疗/意外险理赔 → 重疾给付，返回自付净额与明细 */
  function medicalSettle(s, gross, kind, diseaseName, sev) {
    gross = Math.max(0, Math.round(U.finite(gross, 0)));
    var L = ensureLife(s), ins = L.ins;
    var mt = medicalType(s);
    var rate = mt.rate;
    if (!L.move.settled && rate > 0) rate = Math.max(0, rate - 0.10); /* 异地就医未备案/未落户报销打折 */
    var reimburse = gross > mt.deductible ? Math.min(mt.cap, Math.round((gross - mt.deductible) * rate)) : 0;
    var selfPay = gross - reimburse;
    var claim = 0, notes = [];
    if (reimburse > 0) notes.push(mt.k + '报销 ¥' + U.money(reimburse));
    var mk = monthKeyOf(s);
    var pol = ins.policies;
    if (pol.million && pol.million.active && mk >= pol.million.waitingUntil && selfPay > 10000) {
      var c1 = Math.min(2000000, selfPay - 10000);
      claim += c1; selfPay -= c1;
      pol.million.claims = (pol.million.claims || 0) + c1;
      notes.push('百万医疗险理赔 ¥' + U.money(c1));
    }
    if (kind === 'accident' && pol.accident && pol.accident.active && selfPay > 0) {
      var c2 = Math.round(selfPay * 0.8) + (gross >= 50000 ? 20000 : 0);
      claim += c2; selfPay = Math.max(0, selfPay - Math.round(selfPay * 0.8));
      pol.accident.claims = (pol.accident.claims || 0) + c2;
      notes.push('意外险理赔 ¥' + U.money(c2));
    }
    var isCritical = sev >= 3 || /恶性肿瘤|脑卒中|心肌梗死|冠心病/.test(diseaseName || '');
    if (kind === 'disease' && isCritical && pol.critical && pol.critical.active && mk >= pol.critical.waitingUntil) {
      claim += 300000;
      pol.critical.claims = (pol.critical.claims || 0) + 300000;
      pol.critical.active = false; /* 重疾赔付后保单终止 */
      notes.push('重疾险一次性赔付 ¥30万（保单终止）');
    }
    ins.totalReimburse += reimburse;
    ins.totalClaim += claim;
    var net = gross - reimburse - claim; /* 自付净额：重疾/伤残金超出医疗费时为负（净收入） */
    ins.lastSettle = { year: s.date.y, gross: gross, reimburse: reimburse, claim: claim, net: net, type: mt.k };
    return { gross: gross, reimburse: reimburse, claim: claim, net: net, type: mt.k, note: notes.join('，') };
  }
  G.medicalSettle = medicalSettle;
  function openInsurance(s) {
    s = s || G.state;
    var L = ensureLife(s), ins = L.ins, mt = medicalType(s);
    var opts = [];
    if (mt.k === '无医保' || ins.residentYear !== s.date.y) {
      opts.push({ t: '缴纳居民医保（¥400/年）', d: '住院报销55%，无职工医保时的兜底保障', cost: 400, act: 'resident' });
    }
    Object.keys(POLICY_DEFS).forEach(function (key) {
      var def = POLICY_DEFS[key], p = ins.policies[key];
      if (p && p.active) {
        opts.push({ t: def.n + '（已投保）', d: '年保费 ¥' + U.money(p.premium) + ' · 累计理赔 ¥' + U.money(p.claims || 0) + (monthKeyOf(s) < p.waitingUntil ? ' · 等待期中' : ' · 保障中') + ' · 点击退保', act: 'cancel_' + key });
      } else if (s.age <= def.maxAge) {
        var prem = insurancePremium(s, key);
        opts.push({ t: '投保' + def.n + '（¥' + U.money(prem) + '/年）', d: def.desc + (ensureV4(s).diseases.some(function (d) { return d.sev >= 2; }) && key !== 'accident' ? ' · 有既往症，保费加费50%' : ''), cost: prem, act: 'buy_' + key });
      } else {
        opts.push({ t: def.n + '（超龄不可投）', d: '投保年龄上限 ' + def.maxAge + ' 岁', act: 'none' });
      }
    });
    beginChoice(s, {
      cancellable: true, cancelLabel: '关闭', eyebrow: '医 保 保 险', title: '医疗保障',
      desc: '当前医保：' + mt.k + (mt.rate ? '（住院报销约' + Math.round(mt.rate * 100) + '%，起付线 ¥' + mt.deductible + (L.move.settled ? '' : '，异地未落户再打折10%') + '）' : '（生病全自费！）') +
        ' · 累计保费 ¥' + U.money(ins.totalPremium) + ' · 累计医保报销 ¥' + U.money(ins.totalReimburse) + ' · 累计商业理赔 ¥' + U.money(ins.totalClaim) +
        '。商业保险每年1月自动续保扣费，余额不足将失效。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.act === 'resident') {
          s.st.money -= 400; ins.residentYear = s.date.y; ins.totalPremium += 400;
          addLog(s, 'health', '你缴纳了居民医保 ¥400，本年度住院可报销约55%。');
          return;
        }
        if (opt.act.indexOf('buy_') === 0) {
          var key = opt.act.slice(4), prem = insurancePremium(s, key);
          s.st.money -= prem; ins.totalPremium += prem;
          ins.policies[key] = { active: true, sinceYear: s.date.y, premium: prem, claims: 0, waitingUntil: monthKeyOf(s) + (key === 'accident' ? 0 : 3) };
          addLog(s, 'health', '你投保了' + POLICY_DEFS[key].n + '，年保费 ¥' + U.money(prem) + (key === 'accident' ? '，立即生效。' : '，等待期90天后生效。'), true);
          return;
        }
        if (opt.act.indexOf('cancel_') === 0) {
          var k2 = opt.act.slice(7);
          ins.policies[k2].active = false;
          addLog(s, 'health', '你退保了' + POLICY_DEFS[k2].n + '，今后不再自动续保。');
        }
      }
    });
  }
  G.openInsurance = openInsurance;
  /* 保费年度续保（1月月结） */
  function insuranceYearly(s) {
    var L = ensureLife(s);
    if (L.premiumYear === s.date.y) return;
    L.premiumYear = s.date.y;
    var ins = L.ins;
    Object.keys(ins.policies).forEach(function (key) {
      var p = ins.policies[key];
      if (!p || !p.active || p.sinceYear === s.date.y) return;
      var prem = insurancePremium(s, key);
      if (s.st.money >= prem) {
        s.st.money -= prem; ins.totalPremium += prem; p.premium = prem;
        addLog(s, 'health', POLICY_DEFS[key].n + '自动续保，扣除年保费 ¥' + U.money(prem) + '。');
      } else {
        p.active = false;
        addLog(s, 'health', '现金不足，' + POLICY_DEFS[key].n + '续保失败，保障失效。', true);
      }
    });
    if (ins.residentYear && ins.residentYear === s.date.y - 1 && medicalType(s).k === '无医保') {
      if (s.st.money >= 400) {
        s.st.money -= 400; ins.residentYear = s.date.y; ins.totalPremium += 400;
        addLog(s, 'health', '居民医保自动续缴 ¥400。');
      } else addLog(s, 'health', '居民医保未续缴，今年生病将全自费。', true);
    }
  }

  /* ---------------- 6) 法律维权 ---------------- */
  var DISPUTE_TYPES = {
    labor: { n: '劳动纠纷', stages: ['与公司协商', '劳动调解', '劳动仲裁', '法院诉讼'], stageP: [0.42, 0.55, 0.68, 0.72] },
    consumer: { n: '消费纠纷', stages: ['与商家协商', '12315投诉', '消协调解', '法院诉讼'], stageP: [0.45, 0.58, 0.62, 0.70] },
    traffic: { n: '交通事故索赔', stages: ['与对方协商', '交警调解', '保险理赔谈判', '法院诉讼'], stageP: [0.40, 0.55, 0.65, 0.74] },
    scam: { n: '被骗追赃', stages: ['报警立案', '警方追赃', '检察院起诉', '法院判决执行'], stageP: [0.30, 0.38, 0.50, 0.60] }
  };
  G.DISPUTE_TYPES = DISPUTE_TYPES;
  function spawnDispute(s, type, amount, opp, why) {
    var L = ensureLife(s);
    if (L.legal.cases.some(function (c) { return c.type === type; })) return null; /* 同类纠纷不叠加 */
    var evidence = U.clamp(45 + (s.attrs.eq || 50) * 0.3 + (monthKeyOf(s) < L.legal.evidenceUntil ? 18 : 0) + U.rand(-8, 12), 5, 95);
    var c = {
      id: 'D' + (L.legal.seq++), type: type, amount: Math.round(amount), opp: opp || '对方',
      stage: 0, evidence: Math.round(evidence), startedMonth: monthKeyOf(s), nextMonth: monthKeyOf(s), why: why || ''
    };
    L.legal.cases.push(c);
    L.legal.lastSpawnMonth = monthKeyOf(s);
    addLog(s, 'event', '【' + DISPUTE_TYPES[type].n + '】' + why + ' 涉及金额约 ¥' + U.money(c.amount) + '，证据强度 ' + c.evidence + '/100。可在「主动行动·法律维权」按流程推进：' + DISPUTE_TYPES[type].stages.join(' → ') + '（12个月内须解决，逾期失效）。', true);
    return c;
  }
  G.spawnDispute = spawnDispute;
  function legalAct(s, caseId, approach) {
    var L = ensureLife(s);
    var c = L.legal.cases.filter(function (x) { return x.id === caseId; })[0];
    if (!c) return null;
    var def = DISPUTE_TYPES[c.type];
    if (monthKeyOf(s) < c.nextMonth) { lifeToast('流程推进中，' + (c.nextMonth - monthKeyOf(s)) + ' 个月后可进入下一步', 'bad'); return null; }
    var lawyerCost = approach === 'lawyer' ? Math.max(3000, Math.round(c.amount * 0.06)) : 0;
    if (lawyerCost && s.st.money < lawyerCost) { lifeToast('现金不足请律师（需 ¥' + U.money(lawyerCost) + '）', 'bad'); return null; }
    if (lawyerCost) { s.st.money -= lawyerCost; L.legal.totalPaid += lawyerCost; }
    var p = def.stageP[c.stage] + (c.evidence - 55) / 220 + (approach === 'lawyer' ? 0.16 : approach === 'soft' ? -0.04 : 0.03);
    p = U.clamp(p, 0.05, 0.95);
    s.st.stress = U.clamp(s.st.stress + (approach === 'hard' ? 5 : 3), 0, 100);
    var stageName = def.stages[c.stage];
    if (U.chance(p)) {
      var rate = approach === 'soft' ? U.rand(0.55, 0.8) : U.rand(0.8, 1.05);
      var got = Math.round(c.amount * rate);
      s.st.money += got;
      L.legal.totalRecovered += got;
      L.legal.cases = L.legal.cases.filter(function (x) { return x.id !== c.id; });
      addLog(s, 'event', '【维权成功】' + def.n + '在「' + stageName + '」阶段解决：' + c.opp + '赔付 ¥' + U.money(got) + (lawyerCost ? '（律师费 ¥' + U.money(lawyerCost) + '）' : '') + '，案件了结。', true);
      return { ok: true, got: got };
    }
    c.stage++;
    c.evidence = U.clamp(c.evidence + 6, 0, 98); /* 推进过程补充证据 */
    c.nextMonth = monthKeyOf(s) + (c.stage >= 3 ? 2 : 1);
    if (c.stage >= def.stages.length) {
      L.legal.cases = L.legal.cases.filter(function (x) { return x.id !== c.id; });
      s.st.rep = U.clamp(s.st.rep - 2, -50, 100);
      addLog(s, 'event', '【维权失败】' + def.n + '走完所有流程仍未获赔，¥' + U.money(c.amount) + ' 打了水漂。吃一堑长一智，今后留好证据。', true);
      return { ok: false, done: true };
    }
    addLog(s, 'event', '【' + def.n + '】「' + stageName + '」未谈拢，进入下一阶段「' + def.stages[c.stage] + '」（' + (c.nextMonth - monthKeyOf(s)) + ' 个月后可推进，证据强度升至 ' + c.evidence + '）。');
    return { ok: false, stage: c.stage };
  }
  G.legalAct = legalAct;
  function openLegal(s) {
    s = s || G.state;
    var L = ensureLife(s);
    var opts = L.legal.cases.map(function (c) {
      var def = DISPUTE_TYPES[c.type];
      var wait = Math.max(0, c.nextMonth - monthKeyOf(s));
      return {
        t: def.n + ' · ¥' + U.money(c.amount) + '（' + def.stages[c.stage] + '）',
        d: c.why + ' · 证据 ' + c.evidence + '/100 · ' + (wait ? wait + ' 个月后可推进' : '可立即推进') + ' · 已历 ' + (monthKeyOf(s) - c.startedMonth) + '/12 个月',
        caseId: c.id
      };
    });
    opts.push({ t: '日常留存证据（¥500）', d: '合同/聊天记录/发票归档12个月 · 未来纠纷证据强度+18', cost: 500, act: 'evidence' });
    opts.push({ t: '法律咨询（¥1,000）', d: '律师答疑 · 现有案件证据+8，情商+0.5', cost: 1000, act: 'consult' });
    beginChoice(s, {
      cancellable: true, cancelLabel: '关闭', eyebrow: '法 律 维 权', title: L.legal.cases.length ? '进行中的纠纷（' + L.legal.cases.length + '）' : '暂无纠纷',
      desc: '劳动/消费/交通事故/被骗纠纷按 协商→投诉调解→仲裁→诉讼 推进，每阶段有成功率（证据、律师、态度影响），耗时耗神但能追回损失。累计追回 ¥' + U.money(L.legal.totalRecovered) + '，维权支出 ¥' + U.money(L.legal.totalPaid) + '。',
      options: opts,
      onPick: function (i, opt) {
        if (opt.act === 'evidence') {
          s.st.money -= 500; L.legal.totalPaid += 500;
          L.legal.evidenceUntil = monthKeyOf(s) + 12;
          addLog(s, 'event', '你把合同、发票、聊天记录都归档备份了。真遇到纠纷，证据就是底气。');
          return;
        }
        if (opt.act === 'consult') {
          s.st.money -= 1000; L.legal.totalPaid += 1000;
          L.legal.cases.forEach(function (c) { c.evidence = U.clamp(c.evidence + 8, 0, 98); });
          s.attrs.eq = U.clamp(s.attrs.eq + 0.5, 1, 100);
          addLog(s, 'event', '你咨询了律师，理清了维权路径与证据清单。');
          return;
        }
        var c = L.legal.cases.filter(function (x) { return x.id === opt.caseId; })[0];
        if (!c) return;
        var def = DISPUTE_TYPES[c.type];
        var lawyerCost = Math.max(3000, Math.round(c.amount * 0.06));
        beginChoice(s, {
          cancellable: true, cancelLabel: '暂不推进', eyebrow: '法 律 维 权',
          title: def.n + ' · ' + def.stages[c.stage],
          desc: c.why + ' 涉及 ¥' + U.money(c.amount) + '，证据强度 ' + c.evidence + '/100。选择推进方式：',
          options: [
            { t: '强硬推进', d: '成功率略升，压力+5，获赔比例高', approach: 'hard' },
            { t: '温和协商', d: '成功率略降，获赔比例打折，伤和气少', approach: 'soft' },
            { t: '请律师代理（¥' + U.money(lawyerCost) + '）', d: '成功率显著提升', cost: lawyerCost, approach: 'lawyer' }
          ],
          onPick: function (j, o2) { legalAct(s, c.id, o2.approach); }
        });
      }
    });
  }
  G.openLegal = openLegal;
  /* 纠纷自然触发（月结小概率 + 事件钩子）与过期清理 */
  function legalMonthly(s) {
    var L = ensureLife(s);
    var mk = monthKeyOf(s);
    L.legal.cases = L.legal.cases.filter(function (c) {
      if (mk - c.startedMonth > 12) {
        addLog(s, 'event', '【纠纷过期】' + DISPUTE_TYPES[c.type].n + '拖过12个月仍未解决，超过维权时效，¥' + U.money(c.amount) + ' 无法再追回。', true);
        return false;
      }
      return true;
    });
    if (s.age < 18 || mk - L.legal.lastSpawnMonth < 10) return;
    /* 被骗：电信/投资诈骗，钱先损失，追赃走流程 */
    if (s.st.money > 60000 && U.chance(0.0016 + (s.age >= 60 ? 0.0012 : 0))) {
      var lost = Math.round(Math.min(s.st.money * U.rand(0.05, 0.22), U.int(20000, 260000)));
      s.st.money -= lost;
      s.st.stress = U.clamp(s.st.stress + 12, 0, 100);
      spawnDispute(s, 'scam', lost, '诈骗团伙', '你遭遇电信诈骗，账户被转走 ¥' + U.money(lost) + '，已报警。');
      return;
    }
    /* 消费纠纷：大额消费后商家跑路/货不对板 */
    var consumed = s.finance && s.finance.consumed ? Object.keys(s.finance.consumed).length : 0;
    if (consumed >= 2 && U.chance(0.0018)) {
      spawnDispute(s, 'consumer', U.int(8000, 60000), '商家', '你预付的消费卡商家突然关门跑路，余额无法退还。');
    }
  }

  /* ==========================================================
     批次4：新增玩法第二组 + 系统补全
     爱好宠物健身 / 年度规划 / 传承规划中心 / AI长期弧线(引擎侧) /
     童年抉择 / 恋爱期 / 大学校园补全 / 创业经营回路(合伙人等) /
     退役适应期+战友 / 新手引导。状态统一挂 s.life，旧存档补默认。
     约束变更记录：考试难度真实化与登顶概率下调已获用户采纳，
     但按排期留到下一批专门调整，本批次不顺手改这两处。
     ========================================================== */
  var HOBBIES = {
    read: { n: '读书', attr: 'int', cost: 120, desc: '每月读一本书，智力与心境' },
    calligraphy: { n: '书法绘画', attr: 'mor', cost: 200, desc: '笔墨养性，品德与耐心' },
    music: { n: '乐器音乐', attr: 'cha', cost: 300, desc: '练琴唱歌，魅力与表达' },
    photo: { n: '摄影', attr: 'eq', cost: 250, desc: '记录生活，观察与审美' },
    cook: { n: '烹饪烘焙', attr: 'eq', cost: 180, desc: '下厨做饭，家人受益' },
    garden: { n: '园艺种花', attr: 'mor', cost: 100, desc: '侍弄花草，解压长寿' },
    chess: { n: '棋类桌游', attr: 'int', cost: 60, desc: '对弈交友，思维与社交' },
    fishing: { n: '钓鱼', attr: 'luck', cost: 150, desc: '江边垂钓，心态与运气' }
  };
  G.HOBBIES = HOBBIES;
  var PET_TYPES = {
    cat: { n: '猫', cost: 800, food: 220, lifeYears: 15, desc: '独立黏人，适合忙碌的人' },
    dog: { n: '狗', cost: 1200, food: 380, lifeYears: 13, desc: '忠诚陪伴，需要遛弯' },
    rabbit: { n: '兔子', cost: 300, food: 120, lifeYears: 9, desc: '安静温顺，占地小' },
    fish: { n: '观赏鱼', cost: 500, food: 80, lifeYears: 6, desc: '一缸清水，赏心悦目' },
    bird: { n: '鹦鹉', cost: 600, food: 100, lifeYears: 18, desc: '学舌逗趣，陪伴长久' }
  };
  G.PET_TYPES = PET_TYPES;
  var SPORTS = {
    run: { n: '跑步', cost: 0, con: 1.0, desc: '晨跑夜跑，心肺与耐力，马拉松的根基' },
    strength: { n: '力量训练', cost: 150, con: 1.1, desc: '器械自重，肌肉与骨骼' },
    ball: { n: '球类运动', cost: 80, con: 0.9, desc: '篮球足球羽毛球，社交+体能' },
    swim: { n: '游泳瑜伽', cost: 120, con: 0.9, desc: '低冲击，关节友好，老少皆宜' }
  };
  G.SPORTS = SPORTS;
  var RACES = [
    { k: '5k', n: '5公里健康跑', needRunLv: 1, fee: 60, baseMin: 38 },
    { k: '10k', n: '10公里精英赛', needRunLv: 2, fee: 120, baseMin: 72 },
    { k: 'half', n: '半程马拉松', needRunLv: 3, fee: 200, baseMin: 155 },
    { k: 'full', n: '全程马拉松', needRunLv: 5, fee: 300, baseMin: 330 }
  ];
  G.RACES = RACES;
  function hobbyItem(L, k) {
    if (!L.hobby.items[k]) L.hobby.items[k] = { lv: 0, xp: 0, habit: 0, lastMonth: -99, count: 0 };
    return L.hobby.items[k];
  }
  function sportItem(L, k) {
    if (!L.sport.items[k]) L.sport.items[k] = { lv: 0, xp: 0, habit: 0, lastMonth: -99, count: 0 };
    return L.sport.items[k];
  }
  function gainXp(s, item, amt, label) {
    item.xp += amt; item.count++;
    var need = 30 + item.lv * 25;
    if (item.xp >= need && item.lv < 10) {
      item.xp -= need; item.lv++;
      s.st.rep = U.clamp(s.st.rep + 1, -50, 100);
      addLog(s, 'event', '【' + label + '】坚持有了回报，你的' + label + '升到 ' + item.lv + ' 级。', item.lv >= 5);
      if (item.lv === 5 || item.lv === 10) s.honors.push({ name: label + item.lv + '级', year: s.date.y, age: s.age });
      return true;
    }
    return false;
  }
  function habitTouch(item, mk) {
    if (mk - item.lastMonth === 1) item.habit++;
    else if (mk - item.lastMonth > 1) item.habit = 1;
    item.lastMonth = mk;
    return item.habit;
  }

  function openHobbyPet(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), mk = monthKeyOf(s), opts = [];
    /* 免费出路：现金不足时弹窗里也有可结算项，不只剩取消键 */
    opts.push({ t: '先在小区里散散步（免费）', d: '不花钱，绕着小区走两圈，压力-2', act: 'walk_free' });
    Object.keys(HOBBIES).forEach(function (k) {
      var h = HOBBIES[k], it = hobbyItem(L, k);
      var done = it.lastMonth === mk;
      opts.push({ t: h.n + (it.lv ? '（' + it.lv + '级·习惯' + it.habit + '月）' : ''), d: h.desc + ' · ¥' + h.cost + '/次 · 每月一次' + (done ? ' · 本月已做' : ''), act: 'hobby_' + k, cost: h.cost });
    });
    var pet = L.pet;
    if (pet.active) {
      opts.push({ t: '陪伴' + pet.name + '（' + PET_TYPES[pet.species].n + '·' + Math.floor(pet.ageMonths / 12) + '岁·亲密度' + Math.round(pet.bond) + '）',
        d: '健康' + Math.round(pet.hp) + '/100 · 月粮费¥' + PET_TYPES[pet.species].food + (pet.ill ? ' · 【生病中】点此带它就医' : ' · 遛弯玩耍增进感情'), act: 'pet_care' });
    } else {
      Object.keys(PET_TYPES).forEach(function (k) {
        var p = PET_TYPES[k];
        opts.push({ t: '领养一只' + p.n, d: p.desc + ' · 领养¥' + p.cost + ' · 月粮费¥' + p.food + ' · 寿命约' + p.lifeYears + '年', act: 'pet_adopt_' + k, cost: p.cost });
      });
    }
    beginChoice(s, {
      cancellable: true, cancelLabel: '先忙别的', eyebrow: '爱 好 与 宠 物', title: '闲暇时光',
      desc: '爱好每月可练一次，连续坚持形成习惯（习惯≥3个月每月自动减压）；宠物是家人，会长大、生病、老去，陪伴减压但要花粮费与心思。当前现金 ¥' + U.money(s.st.money) + '。',
      options: opts,
      onPick: function (i, opt) { hobbyPetAct(s, opt); }
    });
  }
  G.openHobbyPet = openHobbyPet;
  function hobbyPetAct(s, opt) {
    var L = ensureLife(s), mk = monthKeyOf(s);
    if (opt.act === 'walk_free') {
      s.st.stress = U.clamp(s.st.stress - 2, 0, 100);
      addLog(s, 'event', '你在小区里慢慢散了会儿步，看看花草和下棋的老人，心里松快了些（压力-2）。');
      return;
    }
    if (opt.act.indexOf('hobby_') === 0) {
      var k = opt.act.slice(6), h = HOBBIES[k], it = hobbyItem(L, k);
      if (it.lastMonth === mk) { lifeToast('这个月已经练过' + h.n + '了，下个月再来', 'bad'); return; }
      if (s.age < 18 && s.st.money < h.cost) { /* 未成年零花钱口径：父母支持，不扣负 */ }
      else if (s.st.money < h.cost) { lifeToast('现金不足 ¥' + h.cost, 'bad'); return; }
      else s.st.money -= h.cost;
      var habit = habitTouch(it, mk);
      if (!L.hobby.main) L.hobby.main = k;
      var gain = 0.4 + it.lv * 0.05;
      s.attrs[h.attr] = U.clamp(s.attrs[h.attr] + gain, 1, 100);
      s.st.stress = U.clamp(s.st.stress - (4 + Math.min(4, habit)), 0, 100);
      gainXp(s, it, 12 + habit * 2, h.n);
      addLog(s, 'event', '你花时间' + h.n + '（习惯连续 ' + habit + ' 个月，' + h.n + ' ' + it.lv + ' 级），心情舒展了不少。');
      return;
    }
    if (opt.act.indexOf('pet_adopt_') === 0) {
      var sp = opt.act.slice(10), def = PET_TYPES[sp];
      if (s.st.money < def.cost) { lifeToast('现金不足，领养需 ¥' + def.cost, 'bad'); return; }
      s.st.money -= def.cost;
      var names = { cat: ['小咪', '汤圆', '年糕', '团子'], dog: ['旺财', '豆豆', '大黄', '可乐'], rabbit: ['雪球', '小白', '棉花'], fish: ['金金', '小红', '泡泡'], bird: ['小绿', '皮皮', '多多'] };
      L.pet = { active: true, name: U.pick(names[sp]), species: sp, ageMonths: U.int(2, 8), hp: U.int(82, 96), bond: 45,
        lastCareMonth: mk, adoptedMonth: mk, ill: false, totalCost: def.cost };
      addLog(s, 'family', '你领养了一只' + def.n + '，取名「' + L.pet.name + '」。从今天起，家里多了一个等你回家的小家伙。', true);
      lifeToast('领养了' + L.pet.name, 'good');
      return;
    }
    if (opt.act === 'pet_care') {
      var pet = L.pet;
      if (!pet.active) return;
      if (pet.ill) {
        var vet = U.int(600, 2400);
        if (s.st.money < vet) { lifeToast('宠物就医需 ¥' + vet + '，现金不足', 'bad'); return; }
        s.st.money -= vet; pet.totalCost += vet; pet.ill = false;
        pet.hp = U.clamp(pet.hp + 22, 0, 100); pet.bond = U.clamp(pet.bond + 6, 0, 100);
        addLog(s, 'family', '你带' + pet.name + '去宠物医院，花了 ¥' + U.money(vet) + '，它慢慢好起来，蹭了蹭你的手。', true);
      } else {
        pet.bond = U.clamp(pet.bond + 5, 0, 100);
        pet.hp = U.clamp(pet.hp + 2, 0, 100);
        s.st.stress = U.clamp(s.st.stress - 5, 0, 100);
        addLog(s, 'family', '你陪' + pet.name + '玩了好一会儿（亲密度 ' + Math.round(pet.bond) + '/100），一天的疲惫都散了。');
      }
      pet.lastCareMonth = mk;
    }
  }
  G.hobbyPetAct = hobbyPetAct;

  function openSport(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), mk = monthKeyOf(s), opts = [];
    Object.keys(SPORTS).forEach(function (k) {
      var d = SPORTS[k], it = sportItem(L, k);
      opts.push({ t: d.n + (it.lv ? '（' + it.lv + '级·习惯' + it.habit + '月）' : ''), d: d.desc + (d.cost ? ' · ¥' + d.cost + '/次' : ' · 免费') + ' · 每月选一项坚持', act: 'sport_' + k, cost: d.cost });
    });
    RACES.forEach(function (r) {
      var run = sportItem(L, 'run');
      var best = L.sport.races.best[r.k];
      var doneYear = L.sport.races.lastYear[r.k] === s.date.y;
      opts.push({ t: '报名' + r.n, d: '需跑步' + r.needRunLv + '级（当前' + run.lv + '级）· 报名费¥' + r.fee + (best ? ' · 个人最佳 ' + best + ' 分钟' : '') + (doneYear ? ' · 今年已参赛' : ' · 每年一次'),
        act: 'race_' + r.k, cost: r.fee });
    });
    beginChoice(s, {
      cancellable: true, cancelLabel: '今天歇着', eyebrow: '健 康 运 动', title: '动起来',
      desc: '体质 ' + Math.round(s.attrs.con) + '/100 · 健康 ' + Math.round(s.st.hp) + '/100。运动每月坚持一次涨体质（边际递减），形成习惯后每月自动减压回血；跑步升级可报名马拉松赛事。' +
        (mk < L.sport.injuryUntil ? '【伤病恢复中】本月不宜剧烈运动。' : ''),
      options: opts,
      onPick: function (i, opt) { sportAct(s, opt); }
    });
  }
  G.openSport = openSport;
  function sportAct(s, opt) {
    var L = ensureLife(s), mk = monthKeyOf(s);
    if (opt.act.indexOf('sport_') === 0) {
      var k = opt.act.slice(6), d = SPORTS[k], it = sportItem(L, k);
      if (L.sport.lastMonth === mk) { lifeToast('这个月已经运动过了，坚持贵在每月不断', 'bad'); return; }
      if (mk < L.sport.injuryUntil && k !== 'swim') { lifeToast('伤病恢复中，只能做游泳瑜伽这类低冲击运动', 'bad'); return; }
      if (s.st.money < d.cost) { lifeToast('现金不足 ¥' + d.cost, 'bad'); return; }
      s.st.money -= d.cost;
      L.sport.lastMonth = mk;
      var habit = habitTouch(it, mk);
      var conGain = d.con * (s.attrs.con < 70 ? 1 : s.attrs.con < 85 ? 0.55 : 0.25);
      s.attrs.con = U.clamp(s.attrs.con + conGain, 1, 100);
      s.st.hp = U.clamp(s.st.hp + 2, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 6, 0, 100);
      gainXp(s, it, 12 + habit * 2, d.n);
      var injuryP = (s.age > 55 ? 0.05 : 0.02) + (s.attrs.con < 40 ? 0.03 : 0);
      if (U.chance(injuryP)) {
        L.sport.injuryUntil = mk + 2;
        s.st.hp = U.clamp(s.st.hp - 6, 0, 100);
        addLog(s, 'health', '你' + d.n + '时不慎拉伤，医生叮嘱休养两个月，期间只能低冲击运动。', true);
      } else {
        addLog(s, 'health', '你坚持' + d.n + '（习惯连续 ' + habit + ' 个月，' + d.n + ' ' + it.lv + ' 级），体质升至 ' + Math.round(s.attrs.con) + '。');
      }
      return;
    }
    if (opt.act.indexOf('race_') === 0) {
      var rk = opt.act.slice(5), race = null;
      RACES.forEach(function (r) { if (r.k === rk) race = r; });
      var run = sportItem(L, 'run');
      if (run.lv < race.needRunLv) { lifeToast(race.n + '需跑步 ' + race.needRunLv + ' 级，先把跑步习惯练起来', 'bad'); return; }
      if (L.sport.races.lastYear[rk] === s.date.y) { lifeToast('今年已经参加过' + race.n, 'bad'); return; }
      if (s.st.money < race.fee) { lifeToast('报名费 ¥' + race.fee + '，现金不足', 'bad'); return; }
      s.st.money -= race.fee;
      L.sport.races.lastYear[rk] = s.date.y;
      var finishP = U.clamp(0.55 + run.lv * 0.06 + (s.attrs.con - 50) / 200 - Math.max(0, s.age - 50) * 0.008, 0.15, 0.97);
      if (U.chance(finishP)) {
        var mins = Math.round(race.baseMin * (1.25 - run.lv * 0.045 - (s.attrs.con - 50) / 400) * U.rand(0.94, 1.06));
        var prevBest = L.sport.races.best[rk];
        var isPB = !prevBest || mins < prevBest;
        if (isPB) L.sport.races.best[rk] = mins;
        L.sport.races.done.push({ k: rk, year: s.date.y, mins: mins });
        s.st.rep = U.clamp(s.st.rep + (rk === 'full' ? 5 : rk === 'half' ? 3 : 2), -50, 100);
        s.attrs.con = U.clamp(s.attrs.con + 1, 1, 100);
        s.st.stress = U.clamp(s.st.stress - 10, 0, 100);
        if (rk === 'full' || rk === 'half') s.honors.push({ name: race.n + '完赛（' + mins + '分钟）', year: s.date.y, age: s.age });
        addLog(s, 'health', '你完成' + race.n + '，成绩 ' + mins + ' 分钟' + (isPB ? '，刷新个人最佳！' : '。') + '冲过终点那一刻，什么烦恼都值了。', true);
        lifeToast(race.n + '完赛 ' + mins + ' 分钟', 'good');
      } else {
        s.st.hp = U.clamp(s.st.hp - 5, 0, 100);
        L.sport.injuryUntil = mk + 1;
        addLog(s, 'health', '你在' + race.n + '中途体力不支退赛，医护人员扶你到路边休息。明年再战。', true);
      }
    }
  }
  G.sportAct = sportAct;

  /* ---------------- 年度规划 ---------------- */
  function planMetric(s, k) {
    var L = ensureLife(s);
    if (k === 'save') return Math.max(0, s.st.money);
    if (k === 'con') return Math.round(s.attrs.con);
    if (k === 'perf') return s.job ? Math.round(s.job.perf || 60) : 0;
    if (k === 'family') {
      var v = s.marriage ? s.marriage.rel : 50;
      if (s.children.length) v = (v + s.children.reduce(function (a, c) { return a + (c.bond || 60); }, 0) / s.children.length) / 2;
      return Math.round(v);
    }
    if (k === 'learn') return (s.certs || []).length * 10 + Math.round(s.attrs.int);
    if (k === 'sport') return Object.keys(L.sport.items).reduce(function (a, kk) { return a + (L.sport.items[kk].count || 0); }, 0);
    if (k === 'media') return L.media.followers;
    if (k === 'debt') return -Math.round((s.finance.loans || []).reduce(function (a, l) { return a + (l.balance || 0); }, 0));
    return 0;
  }
  var PLAN_DEFS = [
    { k: 'save', n: '攒钱目标', delta: function (s) { return Math.max(20000, Math.round(Math.max(0, s.st.money) * 0.15)); }, fmt: function (v) { return '¥' + U.money(v); } },
    { k: 'con', n: '体质提升', delta: function () { return 5; }, fmt: function (v) { return v + ' 点'; } },
    { k: 'perf', n: '工作绩效', delta: function () { return 12; }, fmt: function (v) { return v + ' 分'; }, need: function (s) { return !!s.job; } },
    { k: 'family', n: '陪伴家人', delta: function () { return 10; }, fmt: function (v) { return v + ' 分'; } },
    { k: 'learn', n: '学习成长', delta: function () { return 8; }, fmt: function (v) { return v + ' 分'; } },
    { k: 'sport', n: '运动习惯', delta: function () { return 8; }, fmt: function (v) { return '累计' + v + ' 次'; } },
    { k: 'media', n: '副业涨粉', delta: function (s) { return Math.max(2000, Math.round(ensureLife(s).media.followers * 0.5)); }, fmt: function (v) { return U.money(v) + ' 粉'; }, need: function (s) { return ensureLife(s).media.active; } },
    { k: 'debt', n: '还清债务', delta: function (s) { return Math.max(10000, Math.round(-planMetric(s, 'debt') * 0.4)); }, fmt: function (v) { return '负债降至 ¥' + U.money(-v); }, need: function (s) { return planMetric(s, 'debt') < 0; } }
  ];
  function planDef(k) { var r = null; PLAN_DEFS.forEach(function (d) { if (d.k === k) r = d; }); return r; }
  function planProgress(s) {
    var L = ensureLife(s), p = L.plan;
    if (!p.goal) return null;
    var cur = planMetric(s, p.goal.k);
    var span = p.goal.target - p.goal.base;
    var pct = span > 0 ? U.clamp((cur - p.goal.base) / span, 0, 1) : (cur >= p.goal.target ? 1 : 0);
    return { goal: p.goal, cur: cur, pct: pct, done: cur >= p.goal.target };
  }
  G.planProgress = planProgress;
  function openAnnualPlan(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), prog = planProgress(s);
    if (prog && L.plan.year === s.date.y && !prog.done) {
      beginChoice(s, {
        cancellable: true, cancelLabel: '继续努力', eyebrow: '年 度 规 划', title: s.date.y + ' 年目标：' + prog.goal.n,
        desc: '进度 ' + Math.round(prog.pct * 100) + '%（当前 ' + planDef(prog.goal.k).fmt(prog.cur) + ' / 目标 ' + planDef(prog.goal.k).fmt(prog.goal.target) + '）。年底达成奖励：声誉+3、压力-8' + (prog.goal.k === 'save' || prog.goal.k === 'perf' ? '、奖金' : '') + '。也可以换一个目标（进度清零）。',
        options: [{ t: '换一个年度目标', d: '重新选择，进度按新目标计算', act: 'replan' }],
        onPick: function () { chooseAnnualPlan(s); }
      });
      return;
    }
    chooseAnnualPlan(s);
  }
  G.openAnnualPlan = openAnnualPlan;
  function chooseAnnualPlan(s) {
    var opts = PLAN_DEFS.filter(function (d) { return !d.need || d.need(s); }).map(function (d) {
      var base = planMetric(s, d.k), target = base + d.delta(s);
      return { t: d.n, d: '今年从 ' + d.fmt(base) + ' 做到 ' + d.fmt(target) + '，达成有奖励', planK: d.k };
    });
    beginChoice(s, {
      cancellable: true, cancelLabel: '今年随缘', eyebrow: '年 度 规 划', title: '定下 ' + s.date.y + ' 年的目标',
      desc: '一年只定一个主目标，进度每月自动追踪，达成即发奖励；没达成也不惩罚，明年再来。',
      options: opts,
      onPick: function (i, opt) {
        var d = planDef(opt.planK), base = planMetric(s, d.k);
        ensureLife(s).plan = { year: s.date.y, goal: { k: d.k, n: d.n, base: base, target: base + d.delta(s), rewarded: false },
          doneCount: ensureLife(s).plan.doneCount || 0, totalDone: ensureLife(s).plan.totalDone || 0 };
        addLog(s, 'event', '【年度规划】你定下 ' + s.date.y + ' 年目标：' + d.n + '（' + d.fmt(base) + ' → ' + d.fmt(ensureLife(s).plan.goal.target) + '）。', true);
        lifeToast('年度目标：' + d.n, 'good');
      }
    });
  }
  function planMonthly(s) {
    var L = ensureLife(s), p = L.plan;
    if (s.age < 12) return;
    if (p.goal && p.year < s.date.y) { /* 跨年未结算：按上一年底口径结一次 */
      var prog0 = planProgress(s);
      if (prog0 && !prog0.done) addLog(s, 'event', '【年度规划】' + p.year + ' 年目标「' + p.goal.n + '」未达成（进度 ' + Math.round(prog0.pct * 100) + '%），不惩罚，明年继续。');
      p.goal = null;
    }
    if (p.goal && p.year === s.date.y && !p.goal.rewarded) {
      var prog = planProgress(s);
      if (prog.done) {
        p.goal.rewarded = true; p.doneCount = (p.doneCount || 0) + 1; p.totalDone = (p.totalDone || 0) + 1;
        s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
        s.st.stress = U.clamp(s.st.stress - 8, 0, 100);
        var bonus = (p.goal.k === 'save' || p.goal.k === 'perf') ? U.int(3000, 12000) : 0;
        if (bonus) s.st.money += bonus;
        addLog(s, 'event', '【年度规划达成】' + s.date.y + ' 年目标「' + p.goal.n + '」完成！声誉+3、压力-8' + (bonus ? '，另获奖金 ¥' + U.money(bonus) : '') + '。自律的人运气不会差。', true);
        lifeToast('年度目标达成：' + p.goal.n, 'good');
      }
    }
    if (!p.goal && s.date.m === 1 && s.age >= 16 && p.remindedYear !== s.date.y) {
      p.remindedYear = s.date.y;
      addLog(s, 'event', '新的一年开始了。可以在「主动行动→生活保障→年度规划」定一个今年的主目标，进度自动追踪。');
    }
  }

  /* ---------------- 传承规划中心 ---------------- */
  function legacyPrompt(s, why) {
    var L = ensureLife(s);
    if (L.legacy.prompted[why]) return;
    L.legacy.prompted[why] = true;
    addLog(s, 'family', '【传承规划】' + why + '——这是立遗嘱、做传承安排的好时机。可在「主动行动→生活保障→传承规划中心」自定义分配比例、指定受益人（含孙辈）、生前赠与或安排公司接班。');
  }
  G.legacyPrompt = legacyPrompt;
  function setLegacyPlan(s, plan, label) {
    var v = ensureV4(s);
    v.will = { children: plan.children || 0, spouse: plan.spouse || 0, donate: plan.donate || 0,
      grandchildren: plan.grandchildren || 0, favoredIdx: plan.favoredIdx != null ? plan.favoredIdx : -1,
      label: label, year: s.date.y, custom: true };
    ensureLife(s).legacy.plan = v.will;
    addLog(s, 'family', '你在传承规划中心订立/修订遗嘱：「' + label + '」——配偶' + v.will.spouse + '%、子女' + v.will.children + '%、孙辈' + v.will.grandchildren + '%、捐赠' + v.will.donate + '%（不存在的受益人份额自动归剩余受益人）。', true);
    lifeToast('遗嘱已更新：' + label, 'good');
    return v.will;
  }
  G.setLegacyPlan = setLegacyPlan;
  function legacyGift(s, who, amount) {
    var L = ensureLife(s);
    amount = Math.round(U.finite(amount, 0));
    if (amount <= 0 || s.st.money < amount) { lifeToast('现金不足，赠与 ¥' + U.money(amount) + ' 无法完成', 'bad'); return { ok: false }; }
    s.st.money -= amount;
    L.legacy.giftTotal += amount;
    L.legacy.gifts.push({ who: who, amount: amount, year: s.date.y });
    if (who === 'spouse' && s.marriage) {
      s.marriage.rel = U.clamp(s.marriage.rel + 5, 0, 100);
      addLog(s, 'family', '你生前赠与配偶 ' + s.marriage.name + ' ¥' + U.money(amount) + '（转入对方个人账户），感情更深了。', true);
    } else if (who.indexOf('kid') === 0) {
      var idx = Number(who.slice(3)), c = (s.children || [])[idx];
      if (c) {
        c.bond = U.clamp((c.bond || 60) + 6, 0, 100);
        c.giftTotal = (c.giftTotal || 0) + amount;
        if (c.adult) c.adult.income = Math.round((c.adult.income || 0) + amount * 0.004);
        else c.talentScore = U.clamp((c.talentScore || 60) + Math.min(4, amount / 50000), 1, 100);
        addLog(s, 'family', '你生前赠与子女 ' + c.name + ' ¥' + U.money(amount) + (c.adult ? '，帮他安家立业' : '，存入教育金账户') + '，亲子关系提升。', true);
      }
    } else if (who === 'grandkid') {
      addLog(s, 'family', '你为孙辈设立教育金，生前赠与 ¥' + U.money(amount) + '，隔代亲情都化在里面。', true);
      s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
    } else if (who === 'donate') {
      ensureV4(s).donated = (ensureV4(s).donated || 0) + amount;
      s.st.rep = U.clamp(s.st.rep + Math.min(6, 1 + amount / 100000), -50, 100);
      addLog(s, 'family', '你生前捐赠 ¥' + U.money(amount) + ' 用于公益，声誉提升。', true);
    }
    return { ok: true, amount: amount };
  }
  G.legacyGift = legacyGift;
  function openLegacy(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), v = ensureV4(s);
    var nw = Math.max(0, G.netWorth(s));
    var grand = G.syncGrandchildren ? G.syncGrandchildren(s) : 0;
    var cur = v.will ? ('现行遗嘱「' + v.will.label + '」：配偶' + (v.will.spouse || 0) + '% 子女' + (v.will.children || 0) + '% 孙辈' + (v.will.grandchildren || 0) + '% 捐赠' + (v.will.donate || 0) + '%') : '尚未立遗嘱（无遗嘱时配偶与子女均分）';
    var opts = [
      { t: '自定义比例：均衡安排', d: '配偶30% · 子女50% · 孙辈10% · 捐赠10%', act: 'plan', plan: { spouse: 30, children: 50, grandchildren: 10, donate: 10 }, label: '均衡安排' },
      { t: '自定义比例：配偶优先', d: '配偶60% · 子女30% · 孙辈5% · 捐赠5%', act: 'plan', plan: { spouse: 60, children: 30, grandchildren: 5, donate: 5 }, label: '配偶优先' },
      { t: '自定义比例：子女优先', d: '配偶15% · 子女70% · 孙辈10% · 捐赠5%', act: 'plan', plan: { spouse: 15, children: 70, grandchildren: 10, donate: 5 }, label: '子女优先' },
      { t: '自定义比例：孙辈教育金', d: '配偶20% · 子女40% · 孙辈35% · 捐赠5%（无孙辈时份额归子女）', act: 'plan', plan: { spouse: 20, children: 40, grandchildren: 35, donate: 5 }, label: '孙辈教育金' },
      { t: '自定义比例：多做慈善', d: '配偶20% · 子女40% · 孙辈10% · 捐赠30%', act: 'plan', plan: { spouse: 20, children: 40, grandchildren: 10, donate: 30 }, label: '多做慈善' }
    ];
    (s.children || []).forEach(function (c, i) {
      if ((s.children || []).length > 1) opts.push({ t: '指定受益人：偏爱' + c.name, d: c.name + '独得子女份额大头 · 子女共60% · 配偶25% · 孙辈5% · 捐赠10%', act: 'plan',
        plan: { spouse: 25, children: 60, grandchildren: 5, donate: 10, favoredIdx: i }, label: '偏爱' + c.name });
    });
    if (s.marriage) opts.push({ t: '生前赠与配偶 ¥10万', d: '转入配偶个人账户，感情+5', act: 'gift', who: 'spouse', amount: 100000 });
    (s.children || []).forEach(function (c, i) {
      opts.push({ t: '生前赠与' + c.name + ' ¥10万', d: c.adult ? '帮子女安家立业，亲子关系+6' : '存入子女教育金，天赋与亲子关系提升', act: 'gift', who: 'kid' + i, amount: 100000 });
    });
    if (grand > 0) opts.push({ t: '生前赠与孙辈教育金 ¥5万', d: '隔代赠与，声誉+2', act: 'gift', who: 'grandkid', amount: 50000 });
    opts.push({ t: '生前捐赠公益 ¥5万', d: '声誉提升，遗爱人间不必等身后', act: 'gift', who: 'donate', amount: 50000 });
    if (s.biz) {
      opts.push({ t: '公司传承：子女接班', d: '指定成年子女接班经营，你退居幕后仍享分红', act: 'biz_succeed' });
      opts.push({ t: '公司传承：出售股权', d: '交棒出售套现，正式退休', act: 'biz_sell' });
      opts.push({ t: '公司传承：清算关闭', d: '遣散员工后按持股清算（扣税费）', act: 'biz_liquidate' });
      opts.push({ t: '预设身后公司安排', d: '在接班/出售/清算中预先选定，去世后按此执行', act: 'biz_plan' });
    }
    beginChoice(s, {
      cancellable: true, cancelLabel: '以后再说', eyebrow: '传 承 规 划 中 心', title: '身后事，生前安排',
      desc: '当前净资产约 ¥' + U.money(nw) + (s.biz ? '（含公司股权约 ¥' + U.money(Math.max(0, G.bizEquityValue(s))) + '）' : '') + '。' + cur +
        '。结婚、生子、买房、创业后都可提前规划，不必等到60岁。累计生前赠与 ¥' + U.money(L.legacy.giftTotal) + '。',
      options: opts,
      onPick: function (i, opt) { legacyAct(s, opt); }
    });
  }
  G.openLegacy = openLegacy;
  function legacyAct(s, opt) {
    var L = ensureLife(s);
    if (opt.act === 'plan') { setLegacyPlan(s, opt.plan, opt.label); return; }
    if (opt.act === 'gift') { legacyGift(s, opt.who, opt.amount); return; }
    if (opt.act === 'biz_sell') { G.bizRetire(s); return; }
    if (opt.act === 'biz_liquidate') { bizClose(s); return; }
    if (opt.act === 'biz_plan') {
      beginChoice(s, {
        cancellable: true, cancelLabel: '取消', eyebrow: '公 司 传 承 预 设', title: '身后公司怎么办',
        desc: '预先选定，去世结算时按此口径处理公司股权价值。',
        options: [
          { t: '子女接班', d: '股权价值完整传承，子女继续经营', mode: 'succeed' },
          { t: '出售股权', d: '按估值折价变现分给继承人', mode: 'sell' },
          { t: '清算关闭', d: '遣散清算后分配剩余', mode: 'liquidate' }
        ],
        onPick: function (i, o2) {
          L.legacy.bizPlan = o2.mode;
          addLog(s, 'family', '你预设身后公司安排：' + o2.t + '，已写入传承规划。', true);
          lifeToast('公司传承预设：' + o2.t, 'good');
        }
      });
      return;
    }
    if (opt.act === 'biz_succeed') {
      var adults = (s.children || []).map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return x.c.age >= 18; });
      if (!adults.length) { lifeToast('还没有成年子女可接班，可先预设身后安排', 'bad'); return; }
      beginChoice(s, {
        cancellable: true, cancelLabel: '取消接班', eyebrow: '公 司 接 班', title: '谁来接班',
        desc: '接班后你退居幕后，公司继续经营并向你分红；接班人天赋影响公司增长。',
        options: adults.map(function (x) {
          return { t: x.c.name + '接班', d: x.c.age + '岁 · 天赋' + Math.round(x.c.talentScore || 60) + (x.c.adult && x.c.adult.career ? ' · 现从事' + x.c.adult.career : ''), kidIdx: x.i };
        }),
        onPick: function (i, o2) {
          var c = s.children[o2.kidIdx];
          s.biz.successor = c.name;
          s.biz.successorTalent = c.talentScore || 60;
          L.legacy.bizPlan = 'succeed';
          c.bond = U.clamp((c.bond || 60) + 8, 0, 100);
          if (c.adult) c.adult.career = '家族企业接班人';
          s.flags.retired = true; s.phase = 'retired';
          if (!s.pension) s.pension = Math.round(3000 + Math.min(5000, (s.social ? s.social.months : 0) * 8));
          s.retireJob = { name: s.biz.typeName, rankName: '创始人（已交棒' + c.name + '）', cat: 'biz', concurrent: [] };
          if (s.job && s.job.special === 'biz') { s.job.rankName = '创始人（已交棒）'; }
          addLog(s, 'work', '你正式将' + s.biz.typeName + '交棒给' + c.name + '接班经营，自己退居幕后享分红。家业有了传人。', true);
          lifeToast(c.name + '已接班', 'good');
        }
      });
    }
  }
  G.legacyAct = legacyAct;

  /* ---------------- 童年抉择 ---------------- */
  var CHILDHOOD = {
    6: { title: '六岁：兴趣启蒙', desc: '上小学了。课外时间，爸妈问你最想学什么？选定的兴趣会成为你一生的爱好种子。',
      options: [
        { t: '学画画书法', d: '笔墨丹青', hobby: 'calligraphy', fx: { mor: 2 } },
        { t: '学乐器唱歌', d: '舞台感', hobby: 'music', fx: { cha: 2 } },
        { t: '踢球跑步', d: '运动少年', sport: 'ball', fx: { con: 2 } },
        { t: '看书下棋', d: '安静专注', hobby: 'read', fx: { int: 2 } }
      ] },
    9: { title: '九岁：友谊与霸凌', desc: '班里几个大孩子总抢你的零花钱，还笑话你。最好的朋友也看着你，等你拿主意。',
      options: [
        { t: '告诉老师和爸妈', d: '寻求帮助不丢人', fx: { eq: 2, mor: 1 }, bond: 6, friend: 8 },
        { t: '和朋友一起反抗', d: '并肩作战', fx: { con: 1, eq: 1 }, bond: 0, friend: 14 },
        { t: '默默忍着', d: '心里留下阴影', fx: { eq: 1 }, bond: -4, friend: -6, trauma: 8 }
      ] },
    12: { title: '十二岁：青春期', desc: '身体和心思都在变，开始和爸妈顶嘴，也开始在意同学的眼光。这段时间怎么过？',
      options: [
        { t: '和爸妈好好聊聊', d: '亲子关系修复', fx: { eq: 2 }, bond: 10 },
        { t: '埋头学习运动', d: '用成长回应烦恼', fx: { int: 1, con: 1 }, bond: 2 },
        { t: '叛逆到底', d: '谁的话也不听', fx: { cha: 1 }, bond: -10, trauma: 4 }
      ] },
    15: { title: '十五岁：中考志愿', desc: '中考临近。老师问你的志愿方向，这会影响你对未来的想象（不改变考试难度，只影响心气与积累）。',
      options: [
        { t: '冲重点高中', d: '目标明确', fx: { int: 2 }, bond: 4, track: '重点高中' },
        { t: '学一门手艺', d: '职高技校也出彩', fx: { con: 1, eq: 1 }, bond: 2, track: '技能路线' },
        { t: '艺体特长', d: '把爱好练成特长', fx: { cha: 2 }, bond: 2, track: '艺体特长' }
      ] }
  };
  function childhoodCheck(s) {
    if (!s || s.dead || s.pending || s.age > 17) return false;
    var L = ensureLife(s), ch = L.childhood;
    var ages = [6, 9, 12, 15];
    for (var i = 0; i < ages.length; i++) {
      var a = ages[i];
      if (s.age >= a && s.age <= a + 1 && !ch.done[a]) {
        var def = CHILDHOOD[a];
        ch.done[a] = true;
        beginChoice(s, {
          cancellable: false, eyebrow: '童 年 抉 择', title: def.title, desc: def.desc + '（与父母亲密度 ' + Math.round(ch.bond) + '/100）',
          options: def.options.map(function (o) { return { t: o.t, d: o.d, raw: o }; }),
          onPick: function (j, opt) {
            var o = opt.raw;
            if (o.fx) Object.keys(o.fx).forEach(function (k) { s.attrs[k] = U.clamp(s.attrs[k] + o.fx[k], 1, 100); });
            if (o.bond) ch.bond = U.clamp(ch.bond + o.bond, 0, 100);
            if (o.trauma) ch.trauma = U.clamp((ch.trauma || 0) + o.trauma, 0, 100);
            if (o.hobby) { ch.interest = o.hobby; var it = hobbyItem(L, o.hobby); it.xp += 20; L.hobby.main = o.hobby; }
            if (o.sport) { ch.interest = o.sport; sportItem(L, o.sport).xp += 20; }
            if (a === 9) {
              if (!ch.friend.name) ch.friend.name = G.randomName(U.chance(0.5) ? '男' : '女');
              ch.friend.rel = U.clamp((ch.friend.rel || 55) + (o.friend || 0), 0, 100);
            }
            if (o.track) ch.track = o.track;
            s.st.stress = U.clamp(s.st.stress - 3, 0, 100);
            addLog(s, 'family', '【童年】' + def.title + '：你选择「' + o.t + '」。与父母亲密度 ' + Math.round(ch.bond) + '/100' +
              (ch.friend.name && a === 9 ? '，和好友' + ch.friend.name + '的关系 ' + Math.round(ch.friend.rel) + '/100' : '') + '。', true);
          }
        });
        return true;
      }
    }
    return false;
  }
  G.childhoodCheck = childhoodCheck;

  /* ---------------- 恋爱期 ---------------- */
  var ROMANCE_STAGES = ['相识', '约会交往', '确定关系', '见家长', '订婚'];
  function startRomance(s, c, source) {
    var L = ensureLife(s);
    L.romance = { stage: 1, cand: c, affection: 45 + Math.round((c.meetBoost || 0) * 60), dates: c.looked ? 1 : 0,
      stageMonth: monthKeyOf(s), startedMonth: monthKeyOf(s), lastDateMonth: c.looked ? monthKeyOf(s) : -99, familyOk: false, source: source || '相亲市场' };
    s.partner = { name: c.name, stage: '约会交往' };
    addLog(s, 'family', '你和' + c.name + '开始约会交往（' + L.romance.source + '相识）。感情要慢慢培养：约会→确定关系→见家长→订婚→结婚，不再相亲当天就领证。', true);
    lifeToast('与' + c.name + '开始交往', 'good');
    return { ok: true, romance: true, name: c.name };
  }
  G.startRomance = startRomance;
  function finalizeMarriage(s, c, affection) {
    var vHist = ensureV4(s);
    var preSnap = premaritalSnapshot(s);
    var bp = Math.round(c.bridePrice * 10000);
    if (vHist.lastMarriageEndMonth && monthKeyOf(s) - vHist.lastMarriageEndMonth < 36) bp = Math.round(bp * 0.5);
    var loaned = 0;
    if (s.gender === '男') {
      if (s.st.money < bp) {
        var short = bp - Math.max(0, s.st.money);
        var amt = Math.ceil(short / 10000) * 10000;
        var r = G.fin.takeLoan(s, 'consumer', amt, amt > 150000 ? 5 : 3, '彩礼消费贷');
        if (!r.ok) {
          addLog(s, 'family', '婚事谈到彩礼，' + c.name + '父母坚持 ' + U.money(bp) + ' 元，你凑不齐，婚事只能推迟。', true);
          lifeToast('彩礼不足：' + r.msg, 'bad');
          return { ok: false, insufficient: true };
        }
        loaned = amt;
        addLog(s, 'family', '为凑齐彩礼，你向银行申请了' + U.money(amt) + '元消费贷。');
      }
      s.st.money -= bp;
    } else {
      s.st.money += bp;
      addLog(s, 'family', c.name + '（男方）按' + c.province + '习俗向你给付彩礼 ' + U.money(bp) + ' 元，彩礼已存入你的个人账户。', true);
    }
    var wedding = Math.round(50000 * (s.loc.tier <= 2 ? 1.5 : 1));
    if (s.gender === '男') s.st.money -= wedding;
    var baseRel = Math.round(U.clamp(62 + ((c.eq || 55) + (c.mor || 55) - 100) * 0.08, 55, 78));
    s.marriage = {
      name: c.name, age: c.age, gender: c.gender, job: c.job, edu: c.edu, income: c.income,
      cha: c.cha, eq: c.eq, mor: c.mor, family: c.family, famDetail: c.famDetail || '',
      houseDesc: c.houseDesc || '', carDesc: c.carDesc || '',
      rel: Math.round(U.clamp(baseRel + Math.max(0, (affection || 50) - 50) * 0.25, 55, 92)),
      compat: Math.round(U.clamp(((c.eq || 55) + (c.mor || 55) - s.attrs.eq - s.attrs.mor) * 0.12 + U.rand(-6, 6), -10, 10)),
      marryYear: s.date.y, province: c.province, city: c.city,
      bridePrice: bp, brideCustom: c.brideNote, wealth: 0, source: '恋爱结婚', marryMonthKey: monthKeyOf(s),
      premarital: preSnap
    };
    s.partner = null;
    ensureLife(s).romance = { stage: 0, cand: null, affection: 0, dates: 0, stageMonth: 0, startedMonth: 0, lastDateMonth: -99, familyOk: false, source: '' };
    ensureV4(s).marriages++;
    ensureV4(s).lastSpouseName = c.name;
    addLog(s, 'family', '你和' + c.name + '（' + c.age + '岁 · ' + c.job + ' · ' + c.edu + '）经历约会、确定关系、见家长、订婚，终于结婚了。' +
      (s.gender === '男' ? '按' + c.province + '习俗支付彩礼 ' + U.money(bp) + ' 元，' + (loaned ? '其中部分来自银行贷款，' : '') : '男方按' + c.province + '习俗给付你彩礼 ' + U.money(bp) + ' 元，') +
      '婚礼花费 ' + U.money(wedding) + ' 元' + (s.gender === '女' ? '（由男方承担）' : '') + '。初始感情 ' + s.marriage.rel + '/100。', true);
    s.jobHistory.push({ year: s.date.y, text: '与' + c.name + '结婚（彩礼' + U.money(bp) + '）' });
    legacyPrompt(s, '新婚成家');
    return { ok: true, bridePrice: bp, married: true };
  }
  G.finalizeMarriage = finalizeMarriage;
  function openRomance(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), r = L.romance;
    if (!r.cand) { lifeToast('还没有交往对象，先去相亲市场或校园里认识一个人', 'bad'); return; }
    var c = r.cand, mk = monthKeyOf(s);
    var stageName = ROMANCE_STAGES[r.stage] || '交往';
    var next = ['约会交往', '确定关系', '见家长', '订婚', '结婚'][r.stage] || '';
    var opts = [
      { t: '约会一次（¥300）', d: '吃饭看电影散步，好感+6~10 · 每月一次' + (r.lastDateMonth === mk ? ' · 本月已约会' : ''), act: 'date' }
    ];
    if (r.stage === 1) opts.push({ t: '表白确定关系', d: '需约会≥2次且好感≥55（当前约会' + r.dates + '次·好感' + Math.round(r.affection) + '）', act: 'confirm' });
    if (r.stage === 2) opts.push({ t: '带回家见家长（¥2000）', d: '双方家长见面，好感与家庭条件决定顺利程度', act: 'parents' });
    if (r.stage === 3) opts.push({ t: '订婚（戒指+订婚宴 ¥3万）', d: '需见家长顺利且好感≥65', act: 'engage' });
    if (r.stage === 4) opts.push({ t: '结婚领证办婚礼', d: '彩礼按' + c.province + '习俗约 ¥' + U.money(c.bridePrice * 10000) + '，婚后感情起点更高', act: 'marry' });
    opts.push({ t: '分手', d: '好聚好散，各自安好', act: 'breakup' });
    beginChoice(s, {
      cancellable: true, cancelLabel: '先这样', eyebrow: '恋 爱 期', title: '与' + c.name + ' · ' + stageName,
      desc: c.name + '（' + c.age + '岁 · ' + c.job + ' · ' + c.edu + ' · ' + (c.houseDesc || '') + ' ' + (c.carDesc || '') + '）。好感 ' + Math.round(r.affection) + '/100，已约会 ' + r.dates + ' 次，交往 ' + Math.max(0, mk - r.startedMonth) + ' 个月。下一阶段：' + next + '（阶段推进至少间隔一个月，感情急不得）。',
      options: opts,
      onPick: function (i, opt) { romanceAct(s, opt.act); }
    });
  }
  G.openRomance = openRomance;
  function romanceAct(s, act) {
    var L = ensureLife(s), r = L.romance, c = r.cand, mk = monthKeyOf(s);
    if (!c) return { ok: false };
    if (act === 'date') {
      if (r.lastDateMonth === mk) { lifeToast('这个月已经约会过了', 'bad'); return { ok: false }; }
      if (s.st.money < 300) { lifeToast('约会需 ¥300，现金不足', 'bad'); return { ok: false }; }
      s.st.money -= 300; r.lastDateMonth = mk; r.dates++;
      var gain = U.int(6, 10) + (s.attrs.eq > 65 ? 2 : 0);
      r.affection = U.clamp(r.affection + gain, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 5, 0, 100);
      addLog(s, 'family', '你和' + c.name + '约会了一次（第 ' + r.dates + ' 次），好感升至 ' + Math.round(r.affection) + '/100。');
      return { ok: true };
    }
    if (act === 'breakup') {
      addLog(s, 'family', '你和' + c.name + '和平分手了。交往 ' + Math.max(0, mk - r.startedMonth) + ' 个月，好聚好散。', true);
      s.st.stress = U.clamp(s.st.stress + 8, 0, 100);
      L.romance = { stage: 0, cand: null, affection: 0, dates: 0, stageMonth: 0, startedMonth: 0, lastDateMonth: -99, familyOk: false, source: '' };
      s.partner = null;
      return { ok: true, breakup: true };
    }
    if (mk - r.stageMonth < 1) { lifeToast('感情需要时间沉淀，下个月再推进下一阶段', 'bad'); return { ok: false, tooFast: true }; }
    if (act === 'confirm') {
      if (r.dates < 2 || r.affection < 55) { lifeToast('还不够熟：需约会≥2次且好感≥55', 'bad'); return { ok: false }; }
      if (U.chance(U.clamp(0.45 + r.affection / 150, 0.5, 0.95))) {
        r.stage = 2; r.stageMonth = mk; s.partner = { name: c.name, stage: '确定关系' };
        addLog(s, 'family', '你向' + c.name + '表白，对方红着脸答应了。你们正式确定恋爱关系。', true);
        lifeToast('与' + c.name + '确定关系', 'good');
        return { ok: true, stage: 2 };
      }
      r.affection = U.clamp(r.affection - 8, 0, 100);
      addLog(s, 'family', '你向' + c.name + '表白，对方说想再多了解了解。好感暂时回落，继续约会培养吧。');
      return { ok: false, rejected: true };
    }
    if (act === 'parents') {
      if (s.st.money < 2000) { lifeToast('见家长备礼需 ¥2000', 'bad'); return { ok: false }; }
      s.st.money -= 2000;
      var okP = U.clamp(0.5 + r.affection / 250 + (s.finance.houses.length ? 0.1 : 0) + (s.job || s.biz ? 0.08 : -0.1), 0.25, 0.95);
      if (U.chance(okP)) {
        r.stage = 3; r.stageMonth = mk; r.familyOk = true;
        r.affection = U.clamp(r.affection + 6, 0, 100);
        addLog(s, 'family', '你带' + c.name + '回家见家长，又去对方家里拜访。两边老人都挺满意，婚事提上日程。', true);
        return { ok: true, stage: 3 };
      }
      r.affection = U.clamp(r.affection - 5, 0, 100);
      addLog(s, 'family', '见家长不太顺利，对方父母对你的工作/住房有些顾虑。你们约好先把日子过稳，再谈婚事。', true);
      return { ok: false, rejected: true };
    }
    if (act === 'engage') {
      if (!r.familyOk || r.affection < 65) { lifeToast('需见家长顺利且好感≥65才能订婚', 'bad'); return { ok: false }; }
      if (s.st.money < 30000) { lifeToast('订婚戒指+宴席需 ¥3万，现金不足', 'bad'); return { ok: false }; }
      s.st.money -= 30000;
      r.stage = 4; r.stageMonth = mk;
      r.affection = U.clamp(r.affection + 5, 0, 100);
      addLog(s, 'family', '你和' + c.name + '订婚了。戒指戴上的那一刻，两家人都笑开了花。', true);
      lifeToast('与' + c.name + '订婚', 'good');
      return { ok: true, stage: 4 };
    }
    if (act === 'marry') {
      if (s.age < G.marryAge(s)) { lifeToast('未到法定婚龄，不能领证', 'bad'); return { ok: false }; }
      return finalizeMarriage(s, c, r.affection);
    }
    return { ok: false };
  }
  G.romanceAct = romanceAct;

  /* ---------------- 大学校园补全 ---------------- */
  var CLUBS = ['学生会', '专业社团', '志愿者协会', '文艺社团', '体育社团', '创业协会'];
  var CLUB_ROLES = ['成员', '干事', '部长', '主席/社长'];
  function campusInit(s) {
    var L = ensureLife(s), cp = L.campus;
    if (!cp.roommates.length) {
      for (var i = 0; i < 3; i++) cp.roommates.push({ name: G.randomName(s.gender), rel: U.int(45, 70) });
      addLog(s, 'edu', '宿舍里住进了三位室友：' + cp.roommates.map(function (x) { return x.name; }).join('、') + '。四年的同窗情谊从这里开始。');
    }
    if (!cp.club.name) { cp.club.name = U.pick(CLUBS); cp.club.role = 0; cp.club.xp = 0; }
    return cp;
  }
  function campusScoreOf(s) {
    var cp = ensureLife(s).campus;
    return Math.round((cp.gpa || 0) * 10 + (cp.club.role || 0) * 8 + (cp.intern.months || 0) * 2 + (cp.scholarships || 0) * 3 +
      (cp.roommates.length ? cp.roommates.reduce(function (a, x) { return a + x.rel; }, 0) / cp.roommates.length / 10 : 0));
  }
  G.campusScoreOf = campusScoreOf;
  function campusSemesterHook(s, score) {
    if (s.phase !== 'college' && s.phase !== 'grad') return;
    var cp = campusInit(s);
    var logs = s.edu.semesterLog || [];
    var avg = logs.length ? logs.reduce(function (a, x) { return a + x.score; }, 0) / logs.length : score;
    cp.gpa = Math.round(U.clamp(avg / 25, 0, 4) * 100) / 100;
    s.st.gpa = cp.gpa;
    /* 奖学金与 GPA/学期分挂钩，每学年(偶数学期)评一次 */
    if (s.edu.semIndex % 2 === 0) {
      var award = score >= 85 && cp.gpa >= 3.4 ? 8000 : score >= 78 && cp.gpa >= 3.1 ? 3000 : 0;
      if (award) {
        cp.scholarships++;
        s.st.money += award;
        addLog(s, 'edu', '【奖学金】本学年 GPA ' + cp.gpa.toFixed(2) + '，你获得' + (award >= 8000 ? '一等' : '二等') + '奖学金 ¥' + U.money(award) + '。', true);
        if (award >= 8000) s.honors.push({ name: '一等奖学金（GPA' + cp.gpa.toFixed(2) + '）', year: s.date.y, age: s.age });
      } else {
        addLog(s, 'edu', '本学年 GPA ' + cp.gpa.toFixed(2) + '，未达到奖学金线（需学期分≥78且GPA≥3.1）。');
      }
    }
    /* 社团自然积累与晋升 */
    cp.club.xp += U.int(4, 10);
    if (cp.club.role < 3 && cp.club.xp >= 30 + cp.club.role * 35 && U.chance(0.55 + s.attrs.eq / 250)) {
      cp.club.role++;
      s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
      addLog(s, 'edu', '你在' + cp.club.name + '表现出色，晋升为' + CLUB_ROLES[cp.club.role] + '。这段经历写进简历，校招与选调都加分。', true);
    }
    /* 室友关系自然波动 */
    cp.roommates.forEach(function (x) { x.rel = U.clamp(x.rel + U.int(-3, 5), 0, 100); });
    if (cp.intern.active) {
      cp.intern.months += 6;
      addLog(s, 'edu', '实习满 ' + cp.intern.months + ' 个月，带教老师评价不错，校招时这段经历是硬通货。');
    }
  }
  G.campusSemesterHook = campusSemesterHook;
  function openCampus(s) {
    s = s || G.state; if (!s) return;
    var cp = campusInit(s), mk = monthKeyOf(s);
    var opts = [
      { t: '社团活动（' + cp.club.name + '·' + CLUB_ROLES[cp.club.role] + '）', d: '组织活动攒经验，晋升干事/部长/主席，校招加分 · 每月一次', act: 'club' },
      { t: '室友聚餐（¥200）', d: cp.roommates.map(function (x) { return x.name + '关系' + Math.round(x.rel); }).join(' · ') + ' · 每月一次', act: 'roommate' },
      { t: cp.intern.active ? '实习中（已' + cp.intern.months + '个月·月薪¥' + U.money(cp.intern.pay) + '）' : '找一份实习', d: cp.intern.active ? '实习工资每月到账，毕业校招薪资加成' : '大三起最佳，实习经历与校招挂钩', act: 'intern' },
      { t: '换一个社团', d: '当前' + cp.club.name + '，换社团职务清零', act: 'club_switch' }
    ];
    if (s.age >= 18 && !s.marriage && !ensureLife(s).romance.cand) {
      opts.push({ t: '校园恋爱', d: '认识一位同校同学，从约会开始慢慢了解', act: 'campus_love' });
    }
    beginChoice(s, {
      cancellable: true, cancelLabel: '回宿舍', eyebrow: '大 学 校 园', title: (s.edu.uni || '大学') + '校园生活',
      desc: 'GPA ' + (cp.gpa ? cp.gpa.toFixed(2) : '—') + ' · 奖学金 ' + cp.scholarships + ' 次 · 校园综合分 ' + campusScoreOf(s) + '（GPA+社团职务+实习+奖学金，校招薪资与机会挂钩）。',
      options: opts,
      onPick: function (i, opt) { campusAct(s, opt.act); }
    });
  }
  G.openCampus = openCampus;
  function campusAct(s, act) {
    var L = ensureLife(s), cp = campusInit(s), mk = monthKeyOf(s);
    if (act === 'club') {
      if (cp.lastClubMonth === mk) { lifeToast('这个月已经参加过社团活动', 'bad'); return; }
      cp.lastClubMonth = mk; cp.club.xp += 14;
      s.attrs.eq = U.clamp(s.attrs.eq + 0.6, 1, 100);
      s.st.stress = U.clamp(s.st.stress - 4, 0, 100);
      if (cp.club.role < 3 && cp.club.xp >= 30 + cp.club.role * 35) {
        cp.club.role++;
        s.st.rep = U.clamp(s.st.rep + 3, -50, 100);
        addLog(s, 'edu', '你牵头办了一场' + cp.club.name + '活动，晋升为' + CLUB_ROLES[cp.club.role] + '。', true);
      } else addLog(s, 'edu', '你参加' + cp.club.name + '活动（' + CLUB_ROLES[cp.club.role] + '，经验 ' + cp.club.xp + '），组织能力见长。');
      return;
    }
    if (act === 'roommate') {
      if (cp.lastRoomMonth === mk) { lifeToast('这个月已经和室友聚过了', 'bad'); return; }
      if (s.st.money < 200) { lifeToast('聚餐需 ¥200', 'bad'); return; }
      s.st.money -= 200; cp.lastRoomMonth = mk;
      cp.roommates.forEach(function (x) { x.rel = U.clamp(x.rel + U.int(4, 8), 0, 100); });
      s.st.stress = U.clamp(s.st.stress - 6, 0, 100);
      addLog(s, 'edu', '你和室友' + cp.roommates.map(function (x) { return x.name; }).join('、') + '搓了一顿，聊到熄灯。毕业后这都是人脉。');
      return;
    }
    if (act === 'intern') {
      if (cp.intern.active) { lifeToast('已经在实习了，工资每月到账', ''); return; }
      if (s.edu.semIndex < 3) { lifeToast('大二下学期起再找实习更合适，先打好基础', 'bad'); return; }
      var p = U.clamp(0.45 + (cp.gpa || 2.8) / 8 + cp.club.role * 0.06 + s.attrs.int / 400, 0.3, 0.95);
      if (U.chance(p)) {
        cp.intern = { active: true, months: 0, pay: U.int(2000, 4500), sinceMonth: mk };
        addLog(s, 'edu', '你找到一份实习，月薪 ¥' + U.money(cp.intern.pay) + '。实习经历将与毕业校招直接挂钩。', true);
      } else addLog(s, 'edu', '投了几份实习简历都石沉大海。提升 GPA、社团职务或下学期再试。');
      return;
    }
    if (act === 'club_switch') {
      var others = CLUBS.filter(function (x) { return x !== cp.club.name; });
      cp.club = { name: U.pick(others), role: 0, xp: 0 };
      addLog(s, 'edu', '你退出了原社团，加入' + cp.club.name + '从成员做起。');
      return;
    }
    if (act === 'campus_love') {
      var cands = genCandidates(s, 1);
      var c = cands[0];
      c.age = U.clamp(s.age + U.int(-2, 2), 18, 30);
      c.job = '在校学生'; c.income = 0; c.bridePrice = Math.round(c.bridePrice * 0.7 * 10) / 10;
      startRomance(s, c, '校园');
    }
  }
  G.campusAct = campusAct;

  /* ---------------- 退役适应期 + 战友 ---------------- */
  function startVeteranLife(s, why) {
    var L = ensureLife(s), vt = L.veteran;
    if (!vt.comrades.length) {
      for (var i = 0; i < 3; i++) vt.comrades.push({ name: G.randomName('男'), rel: U.int(62, 85) });
    }
    vt.adaptUntil = monthKeyOf(s) + 18;
    vt.adapt = 35;
    vt.dischargedMonth = monthKeyOf(s);
    s.flags.veteran = true;
    addLog(s, 'work', '【退役适应期】脱下军装的第一年多最难熬：作息、节奏、人际都要重新适应（约18个月）。战友' +
      vt.comrades.map(function (x) { return x.name; }).join('、') + '说好了互相照应。可在「主动行动」参加适应培训、战友聚会或请战友内推。', true);
    return vt;
  }
  G.startVeteranLife = startVeteranLife;
  function openVeteran(s) {
    s = s || G.state; if (!s) return;
    var L = ensureLife(s), vt = L.veteran, mk = monthKeyOf(s);
    if (!vt.comrades.length && s.flags.veteran) startVeteranLife(s);
    var adapting = mk < vt.adaptUntil;
    beginChoice(s, {
      cancellable: true, cancelLabel: '先忙别的', eyebrow: '退 役 适 应 与 战 友', title: '军装脱下，情谊还在',
      desc: (adapting ? '适应期还剩 ' + (vt.adaptUntil - mk) + ' 个月，适应度 ' + Math.round(vt.adapt) + '/100（适应培训/聚会可加速，硬扛压力上升）。' : '已度过适应期，适应度 ' + Math.round(vt.adapt) + '/100。') +
        '战友：' + vt.comrades.map(function (x) { return x.name + '（关系' + Math.round(x.rel) + '）'; }).join('、') + '。',
      options: [
        { t: '参加退役适应培训', d: '职业技能+心理调适，适应度+18，压力-10 · 适应期内每季一次', act: 'train' },
        { t: '战友聚会（¥800）', d: '把酒话当年，战友关系+8，压力-12 · 每年一次', act: 'gather' },
        { t: '请战友内推工作', d: '战友关系≥60时有机会介绍岗位/合伙机会 · 每2年一次', act: 'refer' },
        { t: '帮战友一把（¥5000）', d: '战友家里有难处，出钱出力，关系+12声誉+2', act: 'help' }
      ],
      onPick: function (i, opt) { veteranAct(s, opt.act); }
    });
  }
  G.openVeteran = openVeteran;
  function veteranAct(s, act) {
    var L = ensureLife(s), vt = L.veteran, mk = monthKeyOf(s);
    if (act === 'train') {
      if (mk - (vt.lastTrainMonth || -99) < 3) { lifeToast('适应培训每季一次', 'bad'); return; }
      vt.lastTrainMonth = mk;
      vt.adapt = U.clamp(vt.adapt + 18, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 10, 0, 100);
      s.attrs.eq = U.clamp(s.attrs.eq + 1, 1, 100);
      if (vt.adapt >= 85 && mk < vt.adaptUntil) { vt.adaptUntil = mk; addLog(s, 'work', '你提前适应了地方生活，退役适应期顺利结束。', true); }
      else addLog(s, 'work', '你参加退役军人适应培训（技能+心理），适应度升至 ' + Math.round(vt.adapt) + '/100。');
      return;
    }
    if (act === 'gather') {
      if (vt.gatherYear === s.date.y) { lifeToast('今年已经聚过了', 'bad'); return; }
      if (s.st.money < 800) { lifeToast('聚会需 ¥800', 'bad'); return; }
      s.st.money -= 800; vt.gatherYear = s.date.y;
      vt.comrades.forEach(function (x) { x.rel = U.clamp(x.rel + 8, 0, 100); });
      vt.adapt = U.clamp(vt.adapt + 6, 0, 100);
      s.st.stress = U.clamp(s.st.stress - 12, 0, 100);
      addLog(s, 'family', '你和战友' + vt.comrades.map(function (x) { return x.name; }).join('、') + '聚了一场，聊起当年拉练站岗，笑声震天。', true);
      return;
    }
    if (act === 'refer') {
      if (s.date.y - (vt.helpYear || 0) < 2) { lifeToast('人情不能常用，过两年再说', 'bad'); return; }
      var best = vt.comrades.slice().sort(function (a, b) { return b.rel - a.rel; })[0];
      if (!best || best.rel < 60) { lifeToast('战友关系还不够铁，先聚聚', 'bad'); return; }
      vt.helpYear = s.date.y;
      best.rel = U.clamp(best.rel - 6, 0, 100);
      if (!s.job && !s.biz && s.age < 50) {
        var j = entryJobFor(s, false);
        if (j) { s.job = j; s.phase = 'work'; addLog(s, 'work', '战友' + best.name + '内推你入职' + j.company + '（' + j.name + '）。退役不褪色，岗位上见真章。', true); return; }
      }
      var amt = U.int(15000, 60000);
      s.st.money += amt;
      addLog(s, 'work', '战友' + best.name + '拉你入伙一个小项目，分到 ¥' + U.money(amt) + '。战友情谊就是生产力。', true);
      return;
    }
    if (act === 'help') {
      if (s.st.money < 5000) { lifeToast('现金不足 ¥5000', 'bad'); return; }
      s.st.money -= 5000;
      var worst = vt.comrades.slice().sort(function (a, b) { return a.rel - b.rel; })[0];
      if (worst) worst.rel = U.clamp(worst.rel + 12, 0, 100);
      s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
      addLog(s, 'family', '你拿出 ¥5,000 帮战友' + (worst ? worst.name : '') + '渡过难关。当年在部队说好的，谁有难处都搭把手。', true);
    }
  }
  G.veteranAct = veteranAct;

  /* ---------------- AI 长期弧线（引擎侧记录） ---------------- */
  function aiArcRecord(s, scene, choice, result) {
    var L = ensureLife(s), arc = L.aiArc;
    arc.lastChoice = { scene: String(scene || '').slice(0, 160), choice: String(choice || '').slice(0, 80),
      result: String(result || '').slice(0, 120), year: s.date.y, age: s.age, echoed: false };
    arc.history.push(arc.lastChoice);
    if (arc.history.length > 8) arc.history.shift();
    return arc.lastChoice;
  }
  G.aiArcRecord = aiArcRecord;
  function aiEchoDue(s) {
    var arc = ensureLife(s).aiArc;
    return !!(arc.lastChoice && !arc.lastChoice.echoed && s.date.y > arc.lastChoice.year);
  }
  G.aiEchoDue = aiEchoDue;

  /* ---------------- 新手引导 ---------------- */
  function guideSteps(s) {
    var L = ensureLife(s);
    var steps = [
      { t: '推进时间：点「一个月」或「推进到下一个重要事件」', d: s.stat.days > 0 },
      { t: '打开「主动行动」看看当前能做什么', d: !!(L.guide.done.actions) },
      { t: '童年抉择：6岁选兴趣、9岁友谊、12岁青春期、15岁志愿', d: s.age >= 16 },
      { t: '升学：中考→高考→大学（社团/室友/GPA/实习）', d: G.eduRank(s) >= 4 || s.age >= 23 },
      { t: '成年后：找工作/考公/入伍/创业，定年度目标', d: !!(s.job || s.biz) },
      { t: '恋爱结婚：相亲→约会→确定关系→见家长→订婚→结婚', d: !!s.marriage },
      { t: '传承规划：结婚生子买房创业后立遗嘱', d: !!ensureV4(s).will }
    ];
    return steps;
  }
  G.guideSteps = guideSteps;

  /* ---------------- 批次4月结 ---------------- */
  function batch4Monthly(s) {
    var L = ensureLife(s), mk = monthKeyOf(s);
    /* 宠物：粮费、长大、生病、老去、陪伴减压 */
    var pet = L.pet;
    if (pet.active) {
      var def = PET_TYPES[pet.species];
      pet.ageMonths++;
      if (s.age >= 18) { s.st.money -= def.food; pet.totalCost += def.food; }
      var ageY = pet.ageMonths / 12;
      var decay = ageY > def.lifeYears * 0.7 ? 1.6 : ageY > def.lifeYears * 0.45 ? 0.7 : 0.25;
      if (mk - pet.lastCareMonth > 3) { decay += 0.8; pet.bond = U.clamp(pet.bond - 2, 0, 100); }
      pet.hp = U.clamp(pet.hp - decay, 0, 100);
      if (!pet.ill && U.chance(0.012 + Math.max(0, ageY - def.lifeYears * 0.6) * 0.01)) {
        pet.ill = true;
        addLog(s, 'family', pet.name + '生病了，蔫蔫地趴着不吃东西。可在「爱好与宠物」带它就医，拖久了健康会继续下降。', true);
      }
      if (pet.ill) pet.hp = U.clamp(pet.hp - 3, 0, 100);
      var deathP = pet.hp <= 5 ? 0.5 : ageY > def.lifeYears ? 0.06 + (ageY - def.lifeYears) * 0.05 : ageY > def.lifeYears * 0.85 ? 0.012 : 0;
      if (U.chance(deathP)) {
        var years = Math.max(1, Math.round(ageY));
        addLog(s, 'family', '陪伴你 ' + years + ' 年的' + pet.name + '（' + def.n + '）离开了这个世界。你把它埋在常去的树下，哭了很久。谢谢你来过。', true);
        s.st.stress = U.clamp(s.st.stress + 14, 0, 100);
        s.honors.push({ name: '与' + pet.name + '相伴' + years + '年', year: s.date.y, age: s.age });
        L.pet = { active: false, name: '', species: '', ageMonths: 0, hp: 0, bond: 0, lastCareMonth: -99, adoptedMonth: 0, ill: false, totalCost: 0, memorial: pet.name };
      } else {
        s.st.stress = U.clamp(s.st.stress - (pet.bond >= 60 ? 1.2 : 0.6), 0, 100);
      }
    }
    /* 爱好/运动习惯buff：连续≥3个月每月自动减压 */
    var habitBuff = 0;
    Object.keys(L.hobby.items).forEach(function (k) { if (L.hobby.items[k].habit >= 3 && mk - L.hobby.items[k].lastMonth <= 1) habitBuff += 0.8; });
    Object.keys(L.sport.items).forEach(function (k) { if (L.sport.items[k].habit >= 3 && mk - L.sport.items[k].lastMonth <= 1) habitBuff += 0.8; });
    if (habitBuff) { s.st.stress = U.clamp(s.st.stress - Math.min(3, habitBuff), 0, 100); s.st.hp = U.clamp(s.st.hp + 0.4, 0, 100); }
    /* 年度规划 */
    planMonthly(s);
    /* 童年抉择（弹窗空闲时触发，窗口内补触发） */
    childhoodCheck(s);
    /* 恋爱好感自然维护：久不约会回落 */
    var r = L.romance;
    if (r.cand && mk - r.lastDateMonth >= 3) {
      r.affection = U.clamp(r.affection - 3, 0, 100);
      if (r.affection < 25 && U.chance(0.3)) {
        addLog(s, 'family', '你和' + r.cand.name + '久不联系，感情淡了，对方提出了分手。', true);
        L.romance = { stage: 0, cand: null, affection: 0, dates: 0, stageMonth: 0, startedMonth: 0, lastDateMonth: -99, familyOk: false, source: '' };
        s.partner = null;
      }
    }
    /* 校园实习工资 */
    if ((s.phase === 'college' || s.phase === 'grad') && L.campus.intern.active) {
      s.st.money += L.campus.intern.pay;
    }
    /* 退役适应期压力与自然适应 */
    var vt = L.veteran;
    if (vt.adaptUntil && mk < vt.adaptUntil) {
      vt.adapt = U.clamp(vt.adapt + 2.5, 0, 100);
      if (vt.adapt < 60) s.st.stress = U.clamp(s.st.stress + 1.5, 0, 100);
      if (mk + 1 >= vt.adaptUntil) addLog(s, 'work', '退役适应期结束，你已经完全融入地方生活。军旅生涯成了最硬的底色。', true);
    }
    /* AI弧线回响提示 */
    if (aiEchoDue(s) && !L.aiArc.echoHinted) {
      L.aiArc.echoHinted = true;
      addLog(s, 'event', '【AI长期弧线】去年那次抉择（「' + L.aiArc.lastChoice.choice + '」）的后续正在发酵。下次打开 AI 人生事件，故事会接着上次的人物与选择往下讲。');
    }
    if (L.aiArc.lastChoice && L.aiArc.lastChoice.echoed) L.aiArc.echoHinted = false;
  }
  G.batch4Monthly = batch4Monthly;

  /* ==========================================================
     事件引导：副业自媒体 / 迁居落户 / 爱好宠物
     这三套玩法只有主动行动入口，被动玩家容易整局错过。
     月结末尾、弹窗空闲时低概率评估（每月至多一个候选，
     优先弹得最少的系统）；任意两个引导间隔≥6个月；
     每系统最多弹3次，进入过对应系统后永不再弹；
     拒绝（选「以后再说」或取消弹窗）1次冷却36个月且
     概率×0.35，拒绝2次永久停弹；小额体验冷却24个月、
     概率×0.6^次数。已在玩该系统的人不再引导。
     ========================================================== */
  var GUIDE_KEYS = ['media', 'move', 'pet'];
  var GUIDE_BASE_CHANCE = { media: 0.06, move: 0.065, pet: 0.065 };
  function guidePlayed(s, key) {
    var L = ensureLife(s);
    if (key === 'media') return !!(L.media.active || L.media.niche || L.media.months > 0 || L.media.totalIncome > 0);
    if (key === 'move') return L.move.moves > 0;
    if (key === 'pet') return !!(L.pet.active || L.pet.memorial || L.pet.totalCost > 0);
    return false;
  }
  function guideRetired(s) { return !!(s.flags && s.flags.retired) || s.phase === 'retired'; }
  /* 资格：年龄/身份一致性 + 未进入/未在玩/未超次数/未永久拒绝/不在冷却。
     全局6个月间隔只在 guideEventsMonthly 评估时把关。 */
  function guideEventEligible(s, key) {
    if (!s || s.dead) return key ? false : [];
    var L = ensureLife(s), mk = monthKeyOf(s);
    function one(k) {
      var g = L.guideEvents[k];
      if (!g || g.entered || g.shown >= 3 || g.declines >= 2) return false;
      if (mk < g.coolUntil) return false;
      if (guidePlayed(s, k)) return false;
      var student = G.isStudent(s), military = G.isMilitary(s);
      var working = !!(s.job || s.biz), married = !!s.marriage;
      if (k === 'media') {
        if (s.age < 18 || s.age > 65 || military) return false;
        if (student && s.phase !== 'college' && s.phase !== 'grad') return false;
        if ((s.st.stress || 0) >= 88) return false; /* 压力爆表时不推副业 */
        return true;
      }
      if (k === 'move') {
        if (s.age < 22 || s.age > 65) return false;
        if (!working && !married) return false;
        if (moveBlockReason(s)) return false; /* 学生/现役军人/未退休公务员与迁居系统同一口径 */
        return true;
      }
      if (k === 'pet') {
        if (s.age < 22 || s.age > 75 || student || military) return false;
        var hasHouse = !!((s.finance && s.finance.houses) || []).length;
        if (!working && !married && !guideRetired(s) && !hasHouse) return false;
        return true;
      }
      return false;
    }
    if (key) return GUIDE_KEYS.indexOf(key) >= 0 ? one(key) : false;
    return GUIDE_KEYS.filter(one);
  }
  G.guideEventEligible = guideEventEligible;
  function guideChance(s, key) {
    var g = ensureLife(s).guideEvents[key];
    if (!g || g.declines >= 2) return 0;
    var p = GUIDE_BASE_CHANCE[key] || 0;
    if (g.declines === 1) p *= 0.35;
    p *= Math.pow(0.6, g.soft || 0);
    return p;
  }
  G.guideEventChance = guideChance;
  function guideDecline(s, key) {
    var g = ensureLife(s).guideEvents[key];
    g.declines++;
    g.coolUntil = monthKeyOf(s) + 36;
  }
  function openGuideEvent(s, key) {
    s = s || G.state;
    if (!s || s.pending || !guideEventEligible(s, key)) return false;
    var L = ensureLife(s), mk = monthKeyOf(s), g = L.guideEvents[key];
    g.shown++; g.lastMonth = mk; L.guideEvents.lastAnyMonth = mk;
    var title, eyebrow, desc, enterT, enterD, softOpt, entry, logCat;
    if (key === 'media') {
      eyebrow = '副 业 自 媒 体'; title = '要不要开个账号做副业？'; logCat = 'work';
      entry = '主动行动 → 工作事业 → 副业自媒体';
      var who = isCivilJob(s)
        ? '你是公务员，先说清红线：不得从事营利性兼职，账号收益封顶 ¥3,000/月，粉丝或收入过高会引来纪检谈话甚至处分。想清楚再决定。'
        : (s.phase === 'college' || s.phase === 'grad')
          ? '课余时间与其刷手机，不如把见闻做成内容：选个赛道开账号，课余更新涨粉，粉丝多了能接广告、带货变现。'
          : guideRetired(s)
            ? '退休后时间宽裕，把大半辈子的经验讲给年轻人听，也是一种传承：开个账号分享见闻，粉丝多了还有一份额外收入。'
            : !(s.job || s.biz)
              ? '待业期间收入断档，与其干等，不如多开一条路：开个自媒体账号积累粉丝，找工作之余也能有一份副业收入。'
              : '主业之外再开一条收入路：选赛道开账号，持续更新涨粉，粉丝多了能直播带货、接广告变现。';
      desc = who + '\n玩法：选赛道（知识科普/美食探店/旅行记录/职场经验/搞笑日常/财经解读）开账号，每月结算粉丝与收入，断更掉粉，带货接广告来钱快但积累限流风险，也占精力、涨压力。' +
        '\n入口：「' + entry + '」，随时可去。';
      enterT = '现在就去看看，选个赛道开账号'; enterD = '打开副业自媒体流程，选赛道即可开号（也可取消）';
      softOpt = { t: '先花 ¥500 买个补光灯，试拍一条', d: '小额体验：魅力+0.3、压力-2，先找找感觉', act: 'soft',
        fx: { money: -500, cha: 0.3, stress: -2 },
        res: '你花 ¥500 买了补光灯和手机支架，对着镜头试拍了一条，删了又录、录了又删，最后看着成品笑了。真想认真做，入口在「' + entry + '」。' };
    } else if (key === 'move') {
      eyebrow = '迁 居 落 户'; title = '要不要换个城市生活？'; logCat = 'family';
      entry = '主动行动 → 生活保障 → 迁居落户';
      var mv = L.move;
      var minorKids = (s.children || []).filter(function (c) { return c.age < 18; }).length;
      desc = '你现在住在' + s.loc.city + '（' + G.cityTierName(s.loc.tier) + '），户口在' + mv.hukouCity +
        (mv.settled ? '，已在居住地落户。' : '，尚未在居住地落户（异地医保报销打折' + (minorKids ? '，子女入学可能要交借读费' : '') + '）。') +
        '\n玩法：迁往其他城市后工资与物价随居住地调整；落户看积分（学历/社保年限/房产/年龄/证书），落户后教育、医保、购房资格按本地居民待遇。' +
        (minorKids ? '\n你有 ' + minorKids + ' 个未成年子女：迁居时要决定随迁还是留守，随迁转学安家多花钱，留守则亲子关系逐年疏远。' : '') +
        '\n入口：「' + entry + '」，可以先看各目的地生活成本与你的落户积分。';
      enterT = '现在就去看看目的地与落户积分'; enterD = '打开迁居落户流程，选目的地看积分（也可取消）';
      softOpt = { t: '先花 ¥800 去意向城市踩踩点', d: '小额体验：情商+0.3、压力-2，先实地感受再决定', act: 'soft',
        fx: { money: -800, eq: 0.3, stress: -2 },
        res: '你花 ¥800 去了趟心里惦记的城市，逛了菜市场、看了房租、挤了早高峰地铁，心里对「换个城市」有了实感。真要迁，入口在「' + entry + '」。' };
    } else {
      eyebrow = '爱 好 与 宠 物'; title = '给生活添点陪伴和爱好？'; logCat = 'family';
      entry = '主动行动 → 健康运动 → 爱好与宠物';
      desc = (guideRetired(s) ? '退休生活最怕空落落。' : '日子不能只有工作和账单。') +
        '读书、书法、音乐、摄影、烹饪、园艺、棋类、钓鱼，坚持成习惯每月自动减压；也可以领养一只猫狗兔鱼鸟，它会长大、生病、老去，陪伴减压，但要花粮费与心思。' +
        '\n入口：「' + entry + '」。同一「健康运动」分类里还有跑步、力量训练、球类、游泳瑜伽和马拉松赛事。';
      enterT = '现在就去看看爱好与宠物'; enterD = '打开爱好与宠物列表，练爱好或领养宠物（也可取消）';
      softOpt = { t: '先花 ¥300 去宠物咖啡馆坐坐', d: '小额体验：压力-4、健康+1，先感受陪伴的治愈', act: 'soft',
        fx: { money: -300, stress: -4, hp: 1 },
        res: '你花 ¥300 在宠物咖啡馆坐了一下午，猫在膝盖上打呼噜，整个人都软下来了。想把这份陪伴带回家，入口在「' + entry + '」。' };
    }
    beginChoice(s, {
      cancellable: true, cancelLabel: '取消', eyebrow: eyebrow, title: title, desc: desc,
      options: [
        { t: enterT, d: enterD, act: 'enter' },
        softOpt,
        { t: '以后再说', d: '这次先不考虑，入口在「' + entry + '」，想好了随时去', act: 'decline' }
      ],
      onPick: function (i, opt) {
        if (opt.act === 'enter') {
          g.entered = true; /* 进入过对应系统流程后永不再弹 */
          if (key === 'media') openMedia(s);
          else if (key === 'move') openMove(s);
          else openHobbyPet(s);
        } else if (opt.act === 'soft') {
          g.soft++; g.coolUntil = mk + 24;
        } else {
          guideDecline(s, key);
          addLog(s, logCat, '你想了想，暂时放下了这个念头（入口在「' + entry + '」，以后想好了可以自己去）。');
        }
      },
      onCancel: function () { guideDecline(s, key); } /* 取消弹窗计为拒绝 */
    });
    return true;
  }
  G.openGuideEvent = openGuideEvent;
  /* 月结评估：弹窗空闲、距上次引导≥6个月才评估；每月至多一个候选
     （优先弹得最少的系统，同数按副业→迁居→宠物），概率不中本月不弹。 */
  function guideEventsMonthly(s) {
    if (!s || s.dead || s.pending) return false;
    var L = ensureLife(s), mk = monthKeyOf(s);
    if (mk - L.guideEvents.lastAnyMonth < 6) return false;
    var cands = guideEventEligible(s);
    if (!cands.length) return false;
    cands.sort(function (a, b) {
      var d = L.guideEvents[a].shown - L.guideEvents[b].shown;
      return d !== 0 ? d : GUIDE_KEYS.indexOf(a) - GUIDE_KEYS.indexOf(b);
    });
    var key = cands[0];
    if (!U.chance(guideChance(s, key))) return false;
    return openGuideEvent(s, key);
  }
  G.guideEventsMonthly = guideEventsMonthly;

  /* ---------------- 月结/年结钩子 ---------------- */
  function lifeMonthly(s) {
    if (!s || s.dead) return;
    var L = ensureLife(s);
    mediaMonthly(s);
    /* 父母照护月付 */
    if (s.age >= 18) {
      ['father', 'mother'].forEach(function (who) {
        var fam = s.fam && s.fam[who], pl = L.parents[who];
        if (!fam || !fam.alive || !pl) return;
        var cost = careMonthlyCost(s, who);
        if (cost > 0) { s.st.money -= cost; pl.totalPaid += cost; }
        if (pl.care === 'together') pl.lastVisitMonth = monthKeyOf(s);
      });
    }
    legalMonthly(s);
    batch4Monthly(s); /* 批次4月结 */
    if (s.date.m === 1) insuranceYearly(s);
    if (s.date.m === 2 && s.age >= 30) kidsYearly(s);
    if (s.date.m === 3 && s.age >= 18) moveYearly(s);
    guideEventsMonthly(s); /* 事件引导：月结末尾、弹窗空闲时才评估，不与其它弹窗叠弹 */
  }
  G.lifeMonthly = lifeMonthly;

  G.actions = function () {
    var s = G.state;
    var list = [];
    if (!s || s.dead) return list;
    if (s.pending) return list;

    if (s.unemployment) {
      var uc = G.canClaimUnemployment(s);
      if (uc.ok) list.push({ k: 'claim_unemployment', n: uc.initial ? '申领失业补助' : '领取本年度失业补助', d: uc.msg + ' · 找到工作即停' });
    }
    if ((s.edu.degree === '大专' || s.edu.degree === '专科') && !G.isStudent(s) && !G.isMilitary(s) && !s.flags.retired) {
      list.push({ k: 'upgrade_degree', n: '专升本（全日制2年）', d: '大专升本科 · 毕业后本科学历、校招薪资更高（在职需辞职）' });
    }
    if (G.eduRank(s) < 4 && s.age >= 16 && !G.isStudent(s) && !G.isMilitary(s) && !s.flags.retired) {
      if (s.selfStudy && s.selfStudy.active) {
        list.push({ k: 'self_study', n: '自考成人大学（在读）', d: '专业：' + s.selfStudy.major + ' · 已通过 ' + s.selfStudy.semIndex + '/4 个考期 · 毕业颁发大专毕业证书' });
      } else {
        list.push({ k: 'self_study', n: '自考成人大学', d: '未考上大专可报 · 半工半读2年4考期 · 毕业颁发大专毕业证书入个人档案' });
      }
    }
    if (ensureLife(s).romance.cand && !s.marriage) list.push({ k: 'romance', n: '恋爱期：与' + ensureLife(s).romance.cand.name, d: ['相识','约会交往','确定关系','见家长','订婚'][ensureLife(s).romance.stage] + ' · 好感' + Math.round(ensureLife(s).romance.affection) + '/100 · 约会/推进阶段' });
    if (s.age >= G.marryAge(s) && !s.marriage && !ensureLife(s).romance.cand) list.push({ k: 'date', n: '相亲市场', d: s.gender === '女' ? '查看男性对象 · 车房家庭 · 男方按习俗给彩礼' : '查看女性对象 · 车房家庭 · 按女方省份习俗付彩礼' });
    if (s.marriage && s.children.length < 3) list.push({ k: 'child', n: '生育子女', d: '家庭支出会增加' });
    if (s.marriage) list.push({ k: 'couple', n: '经营婚姻', d: '陪伴/沟通/旅行 · 感情可回升（当前 ' + Math.round(s.marriage.rel) + '/100）' });
    if (s.flags.retired || s.age >= 60) list.push({ k: 'retire_life', n: '退休生活', d: '带孙辈/广场舞/旅游/返聘/写回忆录' });
    if (s.marriage || s.children.length || (s.finance.houses || []).length || s.biz || s.age >= 40) list.push({ k: 'will', n: ensureV4(s).will ? '修订遗嘱' : '立遗嘱', d: '分配遗产给子女/配偶/捐赠 · 影响评语与继承' });
    if (s.biz && s.age >= 60) list.push({ k: 'biz_retire', n: '交棒退休', d: '出售公司股权，安享晚年' });
    if (s.children.length) list.push({ k: 'child_train', n: '培养子女', d: '发掘天赋 · 提升亲子关系 · 子女大事征求意见' });
    if (s.marriage && !s.affair) list.push({ k: 'affair', n: '婚外情', d: '危险：一旦被发现将净身出户' });
    if (s.affair) list.push({ k: 'end_affair', n: '结束婚外情', d: '及时止损，有 12% 概率被对方闹大' });
    if (s.partyInfo.party === '群众' && s.age >= 13 && s.age <= 15 && (s.phase === 'junior' || G.isStudent(s)) && s.flags.youthTriedYear !== s.date.y) {
      list.push({ k: 'join_league', n: '申请青年团组织', d: '共青团及各党派青年团共 ' + G.YOUTH_LEAGUES.length + ' 个 · 条件各不相同' });
    }
    if (s.age >= 16 && (!G.isPartyMember(s) || (s.partyInfo.application && s.partyInfo.application.stage === 'probationary'))) {
      var pas = G.partyApplyStatus(s);
      list.push({ k: 'apply_party', n: s.partyInfo.application ? '入党申请进度' : (s.partyInfo.party === 'youth' ? '申请入党（青年团成员）' : '申请入党'), d: pas.text });
      if (s.partyInfo.application && s.partyInfo.application.stage === 'activist') list.push({ k: 'leave_party', n: '撤回入党申请', d: '放弃积极分子考察进度' });
    }
    if (G.isPartyMember(s)) {
      if (s.age >= 18 && s.flags.partySwitchYear !== s.date.y) list.push({ k: 'switch_party', n: '转到其他党派', d: '需表达忠心并出卖原党派丑事 · 旧党公信力下降' });
      if (s.age >= 18 && s.flags.partyElectionYear !== s.date.y) {
        var pe = G.partyElectionCheck(s);
        if (!pe.done) list.push({ k: 'party_election', n: pe.ok ? ('竞选' + pe.pos.n) : ('竞选党内职务（' + (pe.pos ? pe.pos.n : '查看条件') + '）'), d: pe.ok ? (pe.kind === 'delegate' ? '按工作地逐级竞选党代会代表，当选可参加政策投票' : '逐级竞选中央领导机构成员') : '条件未满足：' + (pe.unmet || []).join('、') });
      }
      var pScope = G.policyScopeOf ? G.policyScopeOf(s) : null;
      if (s.age >= 18 && pScope && s.politics.lastPolicyYear[s.partyInfo.party] !== s.date.y) list.push({ k: 'party_policy', n: '发布政策', d: '以' + pScope.title + '身份在' + pScope.scope + '发布政策，争取民众支持' });
      if (s.age >= 18 && s.partyInfo.delegate && s.politics.lastVoteYear !== s.date.y) list.push({ k: 'party_vote', n: '参加政策投票', d: '作为党代会代表对政策提案投票' });
      if (s.partyInfo.lastActivityYear !== s.date.y) list.push({ k: 'branch_act', n: '参加支部活动', d: '积累支部贡献与所属党派支持度' });
      if (s.partyInfo.party === 'ccp' && s.partyInfo.branch && s.partyInfo.role !== '党支部书记') list.push({ k: 'branch_election', n: '竞选党支部书记', d: '需要声誉、情商与支部贡献' });
      if (s.age >= 18 && s.partyInfo.lastLobbyYear !== s.date.y) list.push({ k: 'party_lobby', n: '争取所属党派支持', d: '竞选市长至国家主席及党内职务须获得所属党派支持' });
      list.push({ k: 'leave_party', n: s.partyInfo.party === 'youth' ? '退出青年团组织' : '退党', d: '退出后将失去党内职务、辖区与支持度' });
    }
    if (s.job && s.job.cat === 'military') {
      list.push({ k: 'mil_track', n: '选择军旅发展路径', d: '指挥 / 技术 / 政工 / 后勤 / 纪检' });
      if (s.job.lastDrillYear !== s.date.y) list.push({ k: 'mil_drill', n: '参加演训比武', d: '争取军功与嘉奖，提升晋升考核' });
    }
    if (G.canCivilExam(s)) list.push({ k: 'civil', n: s.job ? '在职报考公务员' : '报考公务员', d: '国考竞争85:1/县乡12:1 · 已报' + ensureV4(s).civilAttempts + '次 · 备考积累' + ensureV4(s).civilPrep + '点' });
    if (s.job && s.job.special === 'civil') list.push({ k: 'integrity', n: '廉政自查', d: '当前廉政风险 ' + Math.round(s.st.corr) + '/100 · 主动说明问题可降风险' });
    if (!s.job && s.age >= 18 && s.age <= 26) list.push({ k: 'enlist', n: '应征入伍', d: '18—26岁 · 义务兵体质≥35（当前' + Math.round(s.attrs.con) + '）· 高中/中专学历可报' + (s.attrs.con < 35 ? ' · 未达标可体能训练后复检' : (G.eduRank(s) >= 5 && s.attrs.con >= 40 ? ' · 可直招军官' : ' · 义务兵通道')) }); /* v10 */
    if (!s.job && s.age >= 18 && !s.biz) {
      var canGrad = G.eduRank(s) >= 4 && s.edu.thesis && !s.flags.gradBizUsed && !s.flags.bizFailCount;
      if (canGrad) list.push({ k: 'startbiz', n: '大学生自主创业', d: '可申请 50 万元创业扶持基金' });
      else if (s.st.money >= (s.flags.bizFailCount ? 50000 : 80000)) list.push({ k: 'startbiz', n: s.flags.bizFailCount ? '东山再起（再次创业）' : '自主创业', d: s.flags.bizFailCount ? '失败经验加成 · 小额担保贷款启动资金打七折' : '用自有资金创业（≥8万元）' });
    }
    if (s.age >= 18 && !G.hasCert(s, '驾驶证')) list.push({ k: 'license', n: G.isMilitary(s) ? '考军车驾驶证' : '考驾照', d: G.isMilitary(s) ? '军内驾驶岗位可用 · 退役后换地方驾驶证解锁司机岗位' : 'C1 驾驶证 · 解锁司机岗位' });
    if (s.job && s.job.special === 'civil' && !G.civilIsLeadingPost(s.job)) list.push({ k: 'transfer', n: '申请平级调任', d: '换一个单位积累履历（任现职务年限重新计算，每年一次）' });
    if (s.job && s.job.special === 'civil' && !s.job.civilProbation) list.push({ k: 'civil_second', n: '挂职 / 借调交流', d: '到基层或上级机关锻炼，积累履历' });
    if (s.job && s.job.cat === 'military') {
      if (s.job.id === 'soldier' && !G.isCadet(s) && s.age <= 23 && G.eduRank(s) >= 3) list.push({ k: 'mil_exam', n: '报考军校（提干）', d: '保留军籍军龄 · ' + (G.eduRank(s) >= 4 ? '大专士兵军校专升本2年' : '高中士兵军校本科4年') + ' · 免学费包吃住 · 毕业本科授少尉回部队' });
      var canTransfer = s.job.id === 'officer' ? s.job.rankI >= 2 : s.job.rankI >= 4;
      if (canTransfer) list.push({ k: 'transfer_civil', n: '转业安置', d: s.job.id === 'officer' ? '按军地对应安置到地方机关' : '安置到国有企业' });
    }
    if (s.biz) {
      list.push({ k: 'biz_ops', n: '经营公司业务', d: '跑业务 / 研发 / 市场投放 / 申请补贴' });
      list.push({ k: 'biz_recruit', n: '招聘员工', d: '查看简历 · HR 自动招聘 · 为员工缴五险一金' });
      if (!s.biz.listed && s.biz.stage >= 1) list.push({ k: 'biz_ipo', n: '申请公司上市（IPO）', d: '年营收≥' + U.money(G.BIZ_IPO.minArr) + ' · 成立≥' + G.BIZ_IPO.minMonths + '个月 · 团队≥' + G.BIZ_IPO.minEmp + '人 · 累计盈利（当前年营收约' + U.money(s.biz.rev * 12) + '）' }); /* v10 进度可见 */
    }
    if (s.biz && (s.biz.stage >= 1 || s.biz.months >= 6) && s.biz.equity > 30) list.push({ k: 'biz_finance', n: '公司融资', d: '出让 12% 股权，获取投资' + (s.biz.cash < 0 ? ' · 现金为负，融资可自救' : '') });
    if (s.biz) list.push({ k: 'biz_close', n: '关闭公司', d: '结清账款，回归个人' });
    if (s.job && s.age >= 20 && s.job.special !== 'biz') list.push({ k: 'resign', n: '辞职', d: '离开现在的岗位' });
    if (!G.jobhuntBlockReason(s, true)) {
      var cdLeft = (s.flags.jobhuntCooldownUntilMonth || 0) >= s.date.y * 12 + s.date.m;
      list.push({ k: 'jobhunt', n: '找工作', d: cdLeft ? '社会招聘 · 本月已投递未通过，下个月再投' : '社会招聘 · 按' + s.edu.degree + '学历匹配岗位（' + G.jobTierForEdu(s).n + '优先）· 年龄45岁以下（硕士/博士50岁以下）' });
    }
    if (G.fallbackJobEligible(s)) {
      list.push({ k: 'fallback_job', n: '基础就业渠道', d: (s.st.money < 0 ? '金钱为负先就业止血 · ' : G.unemployedMonthsOf(s) >= 6 ? '已待业' + G.unemployedMonthsOf(s) + '个月 · ' : '超社招年龄仍可就业 · ') + '零工/劳务/社区岗位 · 学历不限' });
    }
    if (G.isMilitary(s)) {
      /* 现役学习提升：军校进修/军事技能/学历提升 + 军内可用证书（转业兑现）；无关地方证书退役后再考，不显示 */
      if (!G.isCadet(s) && s.job.lastMilStudyYear !== s.date.y) {
        list.push({ k: 'mil_study', n: '军校进修培训', d: '任职培训/指挥培训 · 晋升考核加分', arg: 'academy' });
        list.push({ k: 'mil_study', n: '军事技能训练', d: '专业技能鉴定 · 军士晋升与岗位津贴', arg: 'skill' });
        list.push({ k: 'mil_study', n: '军内学历提升', d: '军队院校函授/自考助学 · 转业安置加分', arg: 'degree' });
      }
    }
    /* 批次3：新增玩法入口 */
    var life = ensureLife(s);
    if (s.age >= 16) {
      list.push({ k: 'media_side', n: life.media.active ? '副业自媒体（粉丝 ' + U.money(life.media.followers) + '）' : '副业自媒体', d: life.media.active ? '热度 ' + Math.round(life.media.heat) + ' · 月收入约 ¥' + U.money(mediaIncomeOf(s)) + (monthKeyOf(s) < life.media.throttledUntil ? ' · 限流中' : '') + ' · 更新/带货/接广告' : '开账号做副业，与主业并行涨粉变现' + (isCivilJob(s) ? '（公务员营利兼职有纪律风险）' : G.isMilitary(s) ? '（现役军人严禁）' : '') });
    }
    if (s.age >= 18) {
      list.push({ k: 'move_city', n: '迁居落户', d: '现居' + s.loc.city + ' · 户口在' + life.move.hukouCity + (life.move.settled ? '（已落户）' : '（未落户）') + ' · 工资物价随居住地' });
      var mtNow = medicalType(s);
      list.push({ k: 'insurance', n: '医保与保险', d: mtNow.k + (mtNow.rate ? '报销约' + Math.round(mtNow.rate * 100) + '%' : '，生病全自费') + ' · 百万医疗/重疾/意外险投保理赔' });
      list.push({ k: 'legal_aid', n: '法律维权' + (life.legal.cases.length ? '（' + life.legal.cases.length + ' 个纠纷进行中）' : ''), d: life.legal.cases.length ? '推进协商→调解→仲裁→诉讼，追回损失' : '劳动/消费/交通/被骗纠纷处理 · 日常留存证据' });
    }
    if (s.age >= 18 && ((s.fam.father && s.fam.father.alive) || (s.fam.mother && s.fam.mother.alive))) {
      var pDesc = ['father', 'mother'].filter(function (w) { return s.fam[w] && s.fam[w].alive; }).map(function (w) {
        return (w === 'father' ? '父' : '母') + parentAge(s, w) + '岁·健康' + Math.round(life.parents[w].hp);
      }).join(' ');
      list.push({ k: 'parents_care', n: '父母赡养', d: pDesc + ' · 探望/赡养费/同住/护工/养老院' });
    }
    if ((s.children || []).some(function (c) { return c.age >= 18; })) {
      list.push({ k: 'kid_family', n: '子女往来', d: '成年子女状态 · 催婚催生 · 资助与反哺养老钱' });
    }
    if (s.age >= 6) {
      var petNow = life.pet;
      list.push({ k: 'hobby_pet', n: petNow.active ? '爱好与宠物（' + petNow.name + '）' : '爱好与宠物', d: petNow.active ? petNow.name + '亲密度' + Math.round(petNow.bond) + (petNow.ill ? ' · 生病中需就医' : '') + ' · 爱好等级/习惯' : '读书书法音乐摄影烹饪园艺棋类钓鱼 · 领养宠物陪伴' });
      list.push({ k: 'sport', n: '健康运动', d: '跑步/力量/球类/游泳瑜伽 · 习惯等级 · 马拉松赛事（体质' + Math.round(s.attrs.con) + '）' });
    }
    if (s.age >= 12) {
      var progNow = planProgress(s);
      list.push({ k: 'annual_plan', n: '年度规划' + (progNow && life.plan.year === s.date.y ? '（' + progNow.goal.n + ' ' + Math.round(progNow.pct * 100) + '%）' : ''), d: progNow && life.plan.year === s.date.y ? '进度自动追踪，达成有奖励' : '自选今年主目标：攒钱/体质/绩效/陪家人/学习/运动' });
    }
    if (s.age >= 18) list.push({ k: 'legacy_center', n: '传承规划中心', d: (ensureV4(s).will ? '遗嘱「' + ensureV4(s).will.label + '」· ' : '尚未立遗嘱 · ') + '自定义比例/指定受益人含孙辈/生前赠与/公司接班出售清算' });
    if (s.phase === 'college' || s.phase === 'grad') list.push({ k: 'campus_life', n: '大学校园', d: '社团晋升 · 室友 · GPA奖学金 · 实习校招挂钩（综合分' + campusScoreOf(s) + '）' });
    if (s.flags.veteran && !G.isMilitary(s)) list.push({ k: 'veteran_life', n: '退役适应与战友', d: monthKeyOf(s) < life.veteran.adaptUntil ? '适应期还剩' + (life.veteran.adaptUntil - monthKeyOf(s)) + '个月 · 培训/聚会/内推' : '战友聚会 · 互助内推 · 帮战友一把' });
    if (s.age >= 18) {
      Object.keys(G.CERTS).forEach(function (cn) {
        if (s.certs.some(function (c) { return c.name === cn; })) return;
        if (G.isMilitary(s) && G.MIL_CERT_OK.indexOf(cn) < 0) return; /* 现役不考无关地方证书 */
        var def = G.CERTS[cn];
        if (G.eduRank(s) >= (G.EDU_RANK[def.need] || 0)) {
          var relv = G.certRelevance(s, cn);
          if (relv.level === 'blocked') return;
          list.push({ k: 'cert', n: '考「' + cn + '」', d: '难度' + '★'.repeat(def.diff) + ' · ' + relv.label + ' · 红利：' + G.certBenefit(cn), cert: cn });
        }
      });
    }
    return list;
  };

  /* v13 在职/退休/年龄守卫：返回拦截原因，无拦截返回 ''。ignoreCooldown 供行动列表判断可见性 */
  G.jobhuntBlockReason = function (s, ignoreCooldown) {
    s = s || G.state;
    if (!s) return '暂无人生进程。';
    if (G.isStudent(s)) return '在校学生以学业为重，毕业后可参加校招。';
    if (s.age < 18) return '未满18岁，不能参加社会招聘。';
    if (s.job && s.job.special === 'civil') return '你现在是公务员，在职期间不能参加社会招聘。如想换工作，请先辞职（辞去公职）后再找工作。';
    if (s.job && s.job.cat === 'military') return '你现在是现役军人，不能参加社会招聘。请先办理转业/退伍安置后再找工作。';
    if (s.biz || (s.job && s.job.special === 'biz')) return '你正在经营自己的公司，不能同时参加社会招聘。请先关闭公司或交棒退休后再找工作。';
    if (s.job) return '你现在在职（' + (s.job.rankName || s.job.name || '当前岗位') + '），不能同时参加社会招聘。请先辞职后再找工作。';
    if (s.flags && s.flags.retired) return '你已退休，不再参加社会招聘。可在「退休生活」中选择返聘、带孙辈、旅游等安排。';
    var ageLimit = G.eduRank(s) >= 6 ? 50 : 45;
    if (s.age > ageLimit) return '社会招聘年龄条件不满足：一般要求' + ageLimit + '岁以下（硕士/博士50岁以下），你今年' + s.age + '岁，已超过上限。可考虑自主创业或退休生活安排。';
    if (!ignoreCooldown && (s.flags.jobhuntCooldownUntilMonth || 0) >= s.date.y * 12 + s.date.m) return '本月已投递未通过，简历需要沉淀一下，下个月再找工作。';
    return '';
  };

  G.doAction = function (k, arg) {
    var s = G.state;
    if (!s || s.pending || s.dead) return;
    if (k === 'date') return G.openMarket();
    if (k === 'child') return G.haveChild();
    if (k === 'couple') return G.openCouple(s);
    if (k === 'retire_life') return G.openRetireLife(s);
    if (k === 'will') return G.openWill(s);
    if (k === 'biz_retire') return G.bizRetire(s);
    if (k === 'civil') return startCivilExam(s);
    if (k === 'integrity') {
      if (s.flags.integrityYear === s.date.y) { G.toast('今年已经自查过了'); return; }
      s.flags.integrityYear = s.date.y;
      s.st.corr = U.clamp(s.st.corr - 8, 0, 100);
      s.st.rep = U.clamp(s.st.rep + 2, -50, 100);
      addLog(s, 'corruption', '你主动向组织说明情况、退缴了以往收受的礼品礼金，廉政风险降至 ' + Math.round(s.st.corr) + '/100。', true);
      return;
    }
    if (k === 'enlist') return enlist(s);
    if (k === 'license') return G.takeCert('驾驶证');
    if (k === 'startbiz') {
      var canGrad = G.eduRank(s) >= 4 && s.edu.thesis && !s.flags.gradBizUsed;
      return startBusiness(s, canGrad);
    }
    if (k === 'biz_ops') return G.bizOpsOpen();
    if (k === 'biz_recruit') return G.bizRecruitOpen();
    if (k === 'biz_ipo') {
      var res = G.bizIPO(s);
      if (!res.ok) G.toast(res.msg, 'bad');
      else G.toast('公司在' + res.board + '成功上市，募资 ' + U.money(res.raise) + ' 元！', 'good');
      return;
    }
    if (k === 'biz_finance') return bizFinancing(s);
    if (k === 'biz_close') return bizClose(s);
    if (k === 'mil_exam') return milAcademy(s);
    if (k === 'mil_track') return G.milChooseTrack(s);
    if (k === 'mil_drill') return G.milDrill(s);
    if (k === 'mil_study') return G.milStudy(s, arg);
    if (k === 'child_train') return G.openChildTrain();
    if (k === 'affair') return G.openAffair(s);
    if (k === 'end_affair') return G.endAffair(s);
    if (k === 'join_league') return G.openYouthLeagues(s);
    if (k === 'apply_party') return G.applyParty(s);
    if (k === 'switch_party') return G.openSwitchParty(s);
    if (k === 'leave_party') return G.leaveParty(s);
    if (k === 'branch_act') return G.branchActivity(s);
    if (k === 'branch_election') return G.runBranchElection(s);
    if (k === 'party_lobby') return G.lobbyParty(s);
    if (k === 'party_election') return G.runPartyElection(s);
    if (k === 'party_policy') return G.publishPolicy(s);
    if (k === 'party_vote') return G.partyVote(s);
    if (k === 'transfer_civil') return transferCivil(s);
    if (k === 'resign') {
      if (!s.job) return;
      G.snapshotJob(s); /* v15 辞职保留曾任职务快照 */
      var was = s.job.special === 'civil' ? '公务员（' + s.job.org + '·' + s.job.rankName + '）' : s.job.name;
      s.job = null;
      s.phase = 'work';
      s.flags.unemployedMonths = 0;
      addLog(s, 'work', '你辞去了' + was + '的工作。', true);
      return;
    }
    if (k === 'transfer') { G.civilLateralTransfer(s); return; }
    if (k === 'civil_second') return G.civilSecondment(s);
    if (k === 'claim_unemployment') return G.claimUnemployment(s);
    if (k === 'upgrade_degree') return G.startUpgrade(s);
    if (k === 'self_study') return G.startSelfStudy(s);
    if (k === 'fallback_job') {
      if (!G.fallbackJobEligible(s)) { G.toast('基础就业渠道在待业满6个月、金钱为负或超社招年龄时开放。', 'bad'); return; }
      return openFallbackJobs(s);
    }
    if (k === 'jobhunt') {
      var blockReason = G.jobhuntBlockReason(s);
      if (blockReason) { G.toast(blockReason, 'bad'); addLog(s, 'work', blockReason); return; }
      /* v16 公司按学历匹配度排序并标注可投/匹配岗位数 */
      var ranked = G.rankCompaniesForJobhunt(s, G.COMPANIES, false, 6);
      return beginChoice(s, {
        cancellable: true, cancelLabel: '取消找工作',
        eyebrow: '社 会 招 聘', title: '选择要应聘的公司',
        desc: '公司已按你的' + s.edu.degree + '学历匹配度排序。岗位分基础/大专/本科/硕士/博士五层：低学历有基础岗位（学历不限/中专），高学历有高级岗位；本层匹配岗位排在最前。社招须满足学历、专业、经验、证书与年龄条件。入职后有试用期，转正后绩效不达标会先进入改进期预警，仍不达标被辞退时公司支付 2n+1 补偿。' + G.eduUpgradeHint(s) +
          (G.fallbackJobEligible(s) ? '你也可在「主动行动」走基础就业渠道（零工/劳务/社区岗位）。' : ''),
        options: ranked.map(function (r) {
          var c = r.co;
          return {
            t: c.name + ' · ' + c.city,
            d: c.industry + ' · 可投 ' + r.okCount + ' 个岗位 · 与你学历匹配 ' + r.matchCount + ' 个' +
              (r.bestMonthly ? ' · 匹配岗位预计月薪最高约 ¥' + U.money(r.bestMonthly) : ''),
            note: r.okCount ? (r.matchCount ? '学历匹配' : '可投递') : '无可投岗位',
            disabled: !r.okCount,
            disabledReason: r.okCount ? '' : '暂无符合你当前条件的岗位（学历/专业/经验/证书/年龄），换一家看看',
            co: c, match: r
          };
        }),
        onPick: function (i, opt) {
          openCompanyJobs(s, opt.co, false, function () { G.doAction('jobhunt'); });
        }
      });
    }
    if (k === 'cert') return G.takeCert(arg);
    if (k === 'media_side') return openMedia(s);
    if (k === 'move_city') return openMove(s);
    if (k === 'parents_care') return openParentsCare(s);
    if (k === 'kid_family') return openKidFamily(s);
    if (k === 'insurance') return openInsurance(s);
    if (k === 'legal_aid') return openLegal(s);
    if (k === 'hobby_pet') return openHobbyPet(s);
    if (k === 'sport') return openSport(s);
    if (k === 'annual_plan') return openAnnualPlan(s);
    if (k === 'legacy_center') return openLegacy(s);
    if (k === 'romance') return openRomance(s);
    if (k === 'campus_life') return openCampus(s);
    if (k === 'veteran_life') return openVeteran(s);
  };


  /* 证书与专业/职业相关性：执业类证书非相关专业不可考，跨专业大幅提高难度 */
  var CERT_RULES = {
    '医师资格证': { major: /临床医学|麻醉|医学影像|口腔|中医学|中西医|针灸|精神医学|眼视光/, careers: ['doctor'], hard: true },
    '护士执业证': { major: /护理/, careers: ['nurse'], hard: true },
    '执业药师证': { major: /药学|中药学|制药/, careers: ['pharmacist'], hard: true },
    '执业兽医资格证': { major: /动物医学/, careers: ['vet'], hard: true },
    '法律职业资格证': { major: /法学|知识产权|监狱学/, careers: ['lawyer', 'judge', 'prosecutor'], adjacentCats: ['gov', 'public'] },
    '民航飞行员执照': { major: /航空|飞行/, careers: ['pilot'], hard: true },
    '注册建筑师': { major: /建筑学|城乡规划/, careers: ['architect'], hard: true },
    '一级建造师': { major: /土木|建筑|水利|给排水|工程管理/, careers: ['civil_engineer', 'construction_worker'], adjacentMajor: /工学|机械|电气/ },
    '二级建造师': { major: /土木|建筑|水利|给排水|工程/, careers: ['civil_engineer', 'construction_worker'], adjacentMajor: /工学|机械|电气/ },
    '注册会计师CPA': { major: /会计|财务|审计|金融|经济/, careers: ['accountant', 'auditor', 'banker'], adjacentMajor: /管理|工商|市场营销/ },
    '初级会计职称': { major: /会计|财务|审计|金融|经济/, careers: ['accountant', 'auditor', 'banker'], open: true },
    '教师资格证': { major: /教育|师范|汉语言|数学|英语|物理|化学|历史|地理|生物|体育|音乐|美术/, careers: ['teacher_primary', 'teacher_junior', 'teacher_senior', 'teacher_college'] },
    '电工证': { major: /电气|自动化|电子/, careers: ['elec_engineer', 'factory_worker', 'construction_worker', 'power_grid'], open: true },
    '导游证': { major: /旅游|酒店|历史|地理|外语|英语/, careers: ['tour_guide'], open: true },
    '新闻记者证': { major: /新闻|传播|广播电视|广告|汉语言/, careers: ['journalist', 'writer'] },
    '社会工作者职业资格': { major: /社会工作|社会学|心理学|公共事业/, careers: ['social_worker'], open: true },
    '中式烹调师': { major: /烹饪|食品|营养/, careers: ['chef', 'self_employed'], open: true },
    '计算机等级证书': { major: /计算机|软件|信息|数据/, careers: ['programmer', 'algorithm_engineer'], open: true },
    '普通话水平证书': { major: /汉语言|教育|新闻|播音/, careers: ['teacher_primary', 'journalist', 'actor'], open: true },
    '驾驶证': { major: /./, careers: ['driver'], open: true }
  };
  G.certRelevance = function (s, name, ignoreCap) { /* v10 */
    var rule = CERT_RULES[name];
    if (!rule) return { level: 'adjacent', label: '职业分类题', count: 7, passAdd: 0 };
    var major = (s.edu && s.edu.major) || '';
    var majorCat = (s.edu && s.edu.majorCat) || '';
    var jobId = s.job ? s.job.id : '';
    var jobCat = s.job ? s.job.cat : '';
    var related = (major && rule.major.test(major)) || (jobId && rule.careers.indexOf(jobId) >= 0) ||
      (s.biz && name === '中式烹调师' && s.biz.typeKey === 'catering');
    if (related) return { level: 'related', label: '与你的专业/职业相关 · 红利：' + G.certBenefit(name), count: name === '驾驶证' ? 8 : 6, passAdd: 0 };
    if (rule.hard) return { level: 'blocked', label: '需相关专业学历/从业背景，非相关不可报考', count: 0, passAdd: 0 };
    if (s.age > 55 && G.CERTS[name] && G.CERTS[name].diff >= 4) {
      return { level: 'blocked', label: '55岁后跨专业报考高难度证书精力不济，不予受理', count: 0, passAdd: 0 };
    }
    if (s.age > 72 && G.CERTS[name] && G.CERTS[name].diff >= 3) {
      return { level: 'blocked', label: '高龄跨专业报考难度过高，不予受理', count: 0, passAdd: 0 };
    }
    if (!ignoreCap && (s.certs || []).length >= 6 && !(s.certs || []).some(function(c){return c.name===name;})) return { level: 'blocked', label: '已有6张证书，精力有限，请专精本职相关证书', count: 0, passAdd: 0 }; /* v10 集邮上限(相关证书豁免) */
    var adjacent = (rule.adjacentMajor /* v10 开放类证书非相关也按无关处理,抑制集邮 */ && (rule.adjacentMajor.test(major) || rule.adjacentMajor.test(majorCat))) ||
      (rule.adjacentCats && rule.adjacentCats.indexOf(jobCat) >= 0) ||
      (name === '教师资格证' && G.eduRank(s) >= 5);
    if (adjacent) return { level: 'adjacent', label: '跨专业报考 · 难度提高（7题）', count: 7, passAdd: 0.08 }; /* 批次5 跨专业更难 */
    if (G.CERTS[name] && G.CERTS[name].diff >= 3) return { level: 'blocked', label: '与专业/职业无关的高难度证书不予受理，先从事相关工作再报考', count: 0, passAdd: 0 };
    return { level: 'unrelated', label: '与专业/职业无关 · 难度大幅提高（8题）· 收益仅：' + G.certBenefit(name) + '（转行/转业时兑现）', count: 8, passAdd: 0.15 };
  };

  G.takeCert = function (name) {
    var s = G.state;
    var def = G.CERTS[name];
    if (!def) return;
    if (G.hasCert(s, name)) return;
    if (s.age < (def.minAge || 18)) {
      if (G.toast) G.toast('未满18周岁不能报考职业资格证书。', 'bad');
      addLog(s, 'edu', '「' + name + '」报考条件不满足：需年满18周岁。');
      return;
    }
    if (G.isMilitary(s) && G.MIL_CERT_OK.indexOf(name) < 0 && name !== '驾驶证') {
      if (G.toast) G.toast('现役期间不考「' + name + '」，退役转业后再考；军内可考计算机/电工/会计/法律等', 'bad');
      addLog(s, 'edu', '现役军人以军内训练学习为主，「' + name + '」等地方证书退役后再考。');
      return;
    }
    var relv = G.certRelevance(s, name);
    if (relv.level === 'blocked') {
      if (G.toast) G.toast('「' + name + '」' + relv.label, 'bad');
      addLog(s, 'edu', '你想报考「' + name + '」，但' + relv.label + '（你的专业：' + (s.edu.major || '无') + '）。');
      return;
    }
    var certFee = relv.level === 'related' ? 800 : relv.level === 'adjacent' ? 3000 : 8000; /* v10 无关证书报考成本高 */
    /* 备考时间成本:每6个月至多参加一次证书考试,不能一天集满全部证书(考试难度不变) */
    var certMk = monthKeyOf(s);
    if (typeof s.flags.lastCertMonth === 'number' && certMk - s.flags.lastCertMonth < 6) {
      if (G.toast) G.toast('证书备考需要时间：上次考试后需间隔 6 个月备考下一张（还需 ' + (6 - (certMk - s.flags.lastCertMonth)) + ' 个月）。', 'bad');
      addLog(s, 'edu', '你想报考「' + name + '」，但备考周期未满，先把上一张证书的知识消化扎实再考下一张。');
      return;
    }
    if (s.st.money < certFee) { if (G.toast) G.toast('报考「' + name + '」需培训考试费约 ' + certFee + ' 元，现金不足。', 'bad'); return; }
    s.flags.lastCertMonth = certMk;
    s.st.money -= certFee;
    /* 批次5 真实通过线:入门证约2/3、进阶3/4、高难5/6;驾照科目一90分线口径(8题对6);
       随机猜(25%)通过率<4%,相关专业与智力有折算加成 */
    var pass = name === '驾驶证' ? 0.75
      : Math.min(0.92, (def.diff <= 2 ? 0.67 : def.diff === 3 ? 0.75 : 0.83) + relv.passAdd);
    beginQuiz(s, {
      title: '「' + name + '」资格考试', eyebrow: '资 格 考 试', cat: def.exam, count: relv.count, pass: pass,
      abilityBonus: G.examAbilityBonus(s, relv.level === 'related' ? 0.03 : 0),
      cancellable: true, cancelLabel: '放弃考试（报考费不退）',
      onCancel: function () { addLog(s, 'edu', '你放弃了「' + name + '」考试，报考费 ' + certFee + ' 元不退。'); },
      desc: def.desc + ' 共 ' + relv.count + ' 题（' + relv.label + '），正确率需达到 ' + Math.round(pass * 100) + '% 方可通过（智力与专业相关有折算加成）。',
      onDone: function (r) {
        if (r.ok) {
          s.certs.push({ name: name, year: s.date.y, age: s.age });
          var repGain = relv.level === 'related' ? 3 : relv.level === 'adjacent' ? 2 : 1;
          if (s.certs.length > 5) repGain = Math.max(1, Math.round(repGain / 2));
          s.st.rep = U.clamp(s.st.rep + repGain, -50, 100);
          /* 证书真红利：在职相关涨薪+考核分；现役记转业安置加分；创业资质 */
          var benefitTxt = G.certBenefit(name);
          if (s.job && s.job.cat === 'military') {
            s.job.perf = U.clamp((s.job.perf || 60) + 4, 0, 100);
            benefitTxt += '；现役考核加分，转业安置每证+2万元';
          } else if (s.job && relv.level === 'related') {
            s.job.salary = Math.round(s.job.salary * 1.06);
            s.job.perf = U.clamp((s.job.perf || 60) + 6, 0, 100);
            benefitTxt += '；在职相关证书已涨薪6%';
          } else if (s.job && relv.level === 'adjacent') {
            s.job.salary = Math.round(s.job.salary * 1.03);
            benefitTxt += '；跨专业证书已涨薪3%';
          }
          addLog(s, 'edu', '你通过了「' + name + '」考试（答对 ' + r.right + '/' + r.total + '），取得资格。红利：' + benefitTxt + '。', true);
          G.checkAchievements(s);
        } else {
          addLog(s, 'edu', '「' + name + '」考试未通过（答对 ' + r.right + '/' + r.total + '）' + (relv.level === 'unrelated' ? '。跨专业考试果然很难。' : '。'));
        }
      }
    });
  };

  /* ---------------- 存档 ---------------- */
  var SLOT = 'fusheng100_save_v1';
  var AUTO_SLOT = 'fusheng100_autosave_v1';

  function isPlainObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isFiniteNum(v) { return typeof v === 'number' && isFinite(v); }

  /* 嵌套损坏清洗:类型错/NaN/非对象条目逐项修复或剔除,核心字段完好即可继续玩 */
  function sanitizeSave(s) {
    if (!isPlainObj(s)) return s;
    if (isPlainObj(s.date)) {
      s.date.y = Math.round(U.finite(s.date.y, 2000));
      s.date.m = U.clamp(Math.round(U.finite(s.date.m, 1)), 1, 12);
      s.date.d = U.clamp(Math.round(U.finite(s.date.d, 1)), 1, 31);
    }
    s.age = U.clamp(U.finite(s.age, 0), 0, 130);
    if (isPlainObj(s.attrs)) ['int', 'con', 'cha', 'eq', 'mor', 'luck'].forEach(function (k) { s.attrs[k] = U.clamp(U.finite(s.attrs[k], 20), 0, 100); });
    if (isPlainObj(s.st)) {
      s.st.money = U.finite(s.st.money, 0);
      s.st.hp = U.clamp(U.finite(s.st.hp, 80), 0, 100);
      s.st.stress = U.clamp(U.finite(s.st.stress, 20), 0, 100);
      s.st.rep = U.clamp(U.finite(s.st.rep, 0), -50, 100);
      s.st.corr = U.clamp(U.finite(s.st.corr, 0), 0, 100);
    }
    ['log', 'timeline', 'honors', 'certs', 'jobHistory', 'ancestors'].forEach(function (k) {
      s[k] = Array.isArray(s[k]) ? s[k].filter(isPlainObj) : [];
    });
    s.children = Array.isArray(s.children) ? s.children.filter(isPlainObj) : [];
    s.children.forEach(function (c) {
      if (!isPlainObj(c.milestones)) c.milestones = {};
      if (c.adult != null && !isPlainObj(c.adult)) c.adult = null;
      c.age = U.clamp(U.finite(c.age, 0), 0, 120);
      c.bond = U.clamp(U.finite(c.bond, 65), 0, 100);
    });
    if (!isPlainObj(s.flags)) s.flags = {};
    if (!isPlainObj(s.eventSeen)) s.eventSeen = {};
    if (s.v4 != null && !isPlainObj(s.v4)) s.v4 = {};
    if (s.v6 != null && !isPlainObj(s.v6)) s.v6 = {};
    if (s.life != null && !isPlainObj(s.life)) s.life = null; /* 批次3：损坏则由 ensureLife 重建 */
    if (s.job != null && !isPlainObj(s.job)) s.job = null;
    if (s.marriage != null && !isPlainObj(s.marriage)) s.marriage = null;
    if (s.affair != null && !isPlainObj(s.affair)) s.affair = null;
    if (s.biz != null && !isPlainObj(s.biz)) s.biz = null;
    if (isPlainObj(s.biz)) {
      s.biz.employees = Array.isArray(s.biz.employees) ? s.biz.employees.filter(isPlainObj) : [];
      ['cash', 'rev', 'val', 'months', 'totalProfit'].forEach(function (k) { s.biz[k] = U.finite(s.biz[k], 0); });
      s.biz.equity = U.clamp(U.finite(s.biz.equity, 100), 0, 100);
      s.biz.employees.forEach(function (e) { e.salary = Math.max(0, U.finite(e.salary, 6000)); e.months = Math.max(0, U.finite(e.months, 0)); });
    }
    if (s.finance != null && !isPlainObj(s.finance)) s.finance = null;
    if (isPlainObj(s.finance)) {
      var f = s.finance;
      ['loans', 'houses', 'cars'].forEach(function (k) { f[k] = Array.isArray(f[k]) ? f[k].filter(isPlainObj) : []; });
      if (!isPlainObj(f.stocks)) f.stocks = {};
      if (!isPlainObj(f.mkt)) f.mkt = {};
      if (!isPlainObj(f.mktChg)) f.mktChg = {};
      f.loans.forEach(function (l) { l.balance = Math.max(0, U.finite(l.balance, 0)); l.monthly = Math.max(0, U.finite(l.monthly, 0)); l.rate = U.clamp(U.finite(l.rate, 0.05), 0, 0.5); l.monthsLeft = Math.max(0, U.finite(l.monthsLeft, 0)); });
      f.houses.forEach(function (h) { h.value = Math.max(0, U.finite(h.value, 0)); h.rent = Math.max(0, U.finite(h.rent, 0)); });
      f.cars.forEach(function (c) { c.value = Math.max(0, U.finite(c.value, 0)); c.upkeep = Math.max(0, U.finite(c.upkeep, 0)); });
      for (var code in f.stocks) {
        if (!isPlainObj(f.stocks[code]) || !isFiniteNum(f.stocks[code].shares) || f.stocks[code].shares <= 0) delete f.stocks[code];
      }
      for (var mc in f.mkt) if (!isFiniteNum(f.mkt[mc]) || f.mkt[mc] <= 0) delete f.mkt[mc];
    }
    if (s.social != null && !isPlainObj(s.social)) s.social = null;
    if (!isPlainObj(s.stat)) s.stat = { days: 0, yearsWorked: 0, jobsChanged: 0, promotions: 0, exams: 0, examPass: 0 };
    s.stat.days = Math.max(0, U.finite(s.stat.days, 0));
    return s;
  }
  G.sanitizeSave = sanitizeSave;

  function writeSlot(slot, s) {
    if (G._syncRngState) G._syncRngState(s); /* 种子随机流状态随档保存,读档后尽量复现 */
    var bak = s.pending;
    s.pending = null; /* 弹窗含函数不可序列化,存档不带 pending */
    try { localStorage.setItem(slot, JSON.stringify(s)); return true; }
    catch (e) { return false; }
    finally { s.pending = bak; }
  }

  G.save = function () {
    var s = G.state;
    if (!s) return false;
    if (s.pending && s.pending.kind !== 'death') { G.toast('请先处理完当前事件再存档。', 'bad'); return false; }
    if (writeSlot(SLOT, s)) { writeSlot(AUTO_SLOT, s); G.toast('已存档', 'good'); return true; }
    G.toast('存档失败：存储空间不足或不可用', 'bad');
    return false;
  };

  var lastAutoKey = '';
  G.autoSave = function (s) {
    s = s || G.state;
    if (!s || typeof localStorage === 'undefined') return false;
    var key = s.name + '|' + s.date.y + '-' + s.date.m + '|' + (s.dead ? 'dead' : '');
    if (key === lastAutoKey && !s.dead) return false; /* 每月至多写一次,防性能抖动 */
    if (writeSlot(AUTO_SLOT, s)) { lastAutoKey = key; return true; }
    return false;
  };

  G.hasSave = function () {
    try { return !!(localStorage.getItem(SLOT) || localStorage.getItem(AUTO_SLOT)); } catch (e) { return false; }
  };
  G.hasManualSave = function () {
    try { return !!localStorage.getItem(SLOT); } catch (e) { return false; }
  };

  /* 存档结构校验：{} / [] 等损坏存档不得读入软锁；只查关键字段，兼容旧存档迁移 */
  G.isValidSave = function (s) {
    if (!isPlainObj(s)) return false;
    if (typeof s.name !== 'string' || !s.name) return false;
    if (!isPlainObj(s.date) || !isFiniteNum(s.date.y) || !isFiniteNum(s.date.m) || !isFiniteNum(s.date.d)) return false;
    if (s.date.m < 1 || s.date.m > 12 || s.date.d < 1 || s.date.d > 31) return false;
    if (!isFiniteNum(s.age) || s.age < 0 || s.age > 130) return false;
    if (!isPlainObj(s.born) || !isFiniteNum(s.born.y)) return false;
    if (!isPlainObj(s.loc) || typeof s.loc.prov !== 'string' || typeof s.loc.city !== 'string') return false;
    if (!isPlainObj(s.fam) || typeof s.fam.clsKey !== 'string' || typeof s.fam.structKey !== 'string') return false;
    if (!isPlainObj(s.attrs) || !['int', 'con', 'cha', 'eq', 'mor', 'luck'].every(function (k) { return isFiniteNum(s.attrs[k]); })) return false;
    if (!isPlainObj(s.st) || !isFiniteNum(s.st.money) || !isFiniteNum(s.st.hp)) return false;
    if (!isPlainObj(s.edu) || typeof s.edu.degree !== 'string') return false;
    return true;
  };

  function restoreLoaded(s) {
    s.pending = null;
    G.migrate(s);
    G.state = s;
    if (G._restoreRngState) G._restoreRngState(s);
    if (s.dead) {
      /* dead 存档不软锁:重建人生终章弹窗(不重复结算捐赠/成就) */
      var v = ensureV4(s);
      var sc = v.scoreCache || G.lifeScore(s);
      s.pending = {
        kind: 'death', eyebrow: '人 生 终 章', title: s.name + ' · 享年 ' + s.age + ' 岁',
        summary: {
          name: s.name, reason: s.deathCause || '寿终正寝', age: s.age,
          birthYear: s.born.y, deathYear: s.deathYear || s.date.y, place: G.locName(s),
          degree: s.edu.degree || '无', finalJob: (s.retireJob && s.retireJob.rankName) || (s.job && s.job.rankName) || '无',
          netWorth: G.netWorth(s), peakNetWorth: v.peakNetWorth || 0, honors: (s.honors || []).length,
          marriage: s.marriage ? s.marriage.name : (v.lastSpouseName || ''),
          marriageYears: Math.max(marriageYears(s), v.maxMarriageYears || 0),
          marriages: v.marriages || 0, divorces: v.divorces || 0, widowed: v.widowed || 0,
          children: (s.children || []).length, grandchildren: v.grandchildren || 0,
          score: sc.score, title: sc.title, happiness: sc.happiness, dims: sc.dims,
          epitaph: G.epitaph ? G.epitaph(s, sc) : '', achievements: [],
          will: v.will ? { label: v.will.label, children: v.will.children, spouse: v.will.spouse, donate: v.will.donate, donateAmt: 0 } : null,
          diseases: (v.diseases || []).map(function (d) { return d.name; }),
          generation: s.generation || 1, highlights: [], party: '群众'
        },
        canInherit: (s.children || []).length > 0 || !!s.marriage,
        onClose: function () { }
      };
    }
    return true;
  }

  G.load = function () {
    try {
      var raw = localStorage.getItem(SLOT);
      if (!raw) {
        /* 无手动档时回退自动存档(关页恢复);手动档损坏则明确拒绝,不悄悄换档 */
        var autoRaw = localStorage.getItem(AUTO_SLOT);
        if (!autoRaw) return false;
        var as = JSON.parse(autoRaw);
        if (!G.isValidSave(as)) return false;
        if (G.toast) G.toast('已恢复自动存档', 'good');
        return restoreLoaded(as);
      }
      var s = JSON.parse(raw);
      if (!G.isValidSave(s)) {
        if (G.toast) G.toast('存档已损坏，无法读取。', 'bad');
        return false;
      }
      return restoreLoaded(s);
    } catch (e) { return false; }
  };

  G.clearSave = function () {
    try { localStorage.removeItem(SLOT); localStorage.removeItem(AUTO_SLOT); } catch (e) { }
    lastAutoKey = '';
  };

  /* ---------------- 汇总 ---------------- */
  G.summary = function () {
    var s = G.state;
    if (!s) return null;
    return {
      age: s.age, phase: G.phaseName(s), date: G.fmtDate(s.date),
      edu: s.edu.degree, school: s.edu.uni || s.edu.school,
      major: s.edu.major, job: s.job ? (s.job.org || s.job.company || '') + ' ' + s.job.rankName : '无'
    };
  };

  /* 供自测使用：自动跑完一生（模拟“理性玩家”决策） */
  function pickBest(s, p) {
    var best = 0, bestScore = -1e9;
    p.options.forEach(function (o, i) {
      var sc = Math.random() * 2.5;
      if (optionBlock(s, p, o, p.options).blocked) sc -= 1000; /* 不选禁用/付费被拦截项,避免原地循环耗尽护栏 */
      if (o.job) sc += 8.5;
      if (o.uni) sc += 6 + (7 - o.uni.tier) * 2;
      if (o.action === 'civil') sc += 9;
      if (o.action === 'postgrad') sc += 5;
      if (o.action === 'enlist') sc += 3;
      if (o.action === 'startup') sc += 9;
      if (o.track === '理科') sc += 1;
      if (o.transfer) sc += 3;
      if (o.trackOpt) sc += (6 - o.trackOpt.orgLevel) * 0.5;
      if (o.orgType) sc += 1;
      if (o.bizType) sc += 1;
      if (/复读|不读了|辍学|摆烂|糊弄|收下/.test(o.t)) sc -= 8;
      if (/继续读书|认真|咬牙|服从|继续观察/.test(o.t)) sc += 3;
      if (sc > bestScore) { bestScore = sc; best = i; }
    });
    return best;
  }

  G.autoPlay = function (years) {
    var s = G.state;
    var guard = 0;
    var lastPending = null, samePending = 0;
    s._autoPlayClears = 0;
    while (!s.dead && s.age < (years || 100) && guard < 8000) {
      guard++;
      if (s.pending) {
        var p = s.pending;
        if (p === lastPending) samePending++; else { lastPending = p; samePending = 0; }
        if (samePending > 20 && p.kind !== 'death') { /* 安全阀:同一弹窗反复解不掉才清除并计数,正常应为0 */
          s._autoPlayClears++; s.pending = null; lastPending = null; samePending = 0; continue;
        }
        if (p.kind === 'quiz') {
          G.gradeQuiz(s, p.questions.map(function (q) { return U.chance(0.72) ? q.a : U.int(0, 3); }));
        } else if (p.kind === 'choice') {
          G.resolvePending(pickBest(s, p));
        } else if (p.kind === 'market') {
          if (p.cands && p.cands.length) G.marketPropose(0);
          else s.pending = null;
        } else if (p.kind === 'daily') {
          var ev = p.events[p.idx], di = -1;
          (ev ? ev.opts : []).forEach(function (o, i) {
            if (di < 0 && !optionBlock(s, p, o, ev.opts).blocked) di = i;
          });
          G.resolvePending(di); /* di=-1 即跳过这件事(全部付费且现金不足时) */
        } else if (p.kind === 'recruit') {
          s.pending = null;
        } else {
          G.resolvePending(null);
        }
        continue;
      }
      lastPending = null; samePending = 0;
      /* 失业时主动找工作/考公；在职时偶尔考证；有闲钱偶尔投资 */
      if (!s.job && !s.flags.retired && s.age >= 20 && s.age <= 45) {
        if (U.chance(0.2)) {
          if (G.canCivilExam(s) && U.chance(0.5)) G.doAction('civil'); else G.doAction('jobhunt');
          continue;
        }
      } else if (s.job && U.chance(0.012)) {
        var certs = G.actions().filter(function (a) { return a.k === 'cert'; });
        if (certs.length) { G.doAction('cert', U.pick(certs).cert); continue; }
      } else if (s.age >= 22 && s.st.money > 120000 && U.chance(0.05)) {
        var codes = Object.keys(s.finance.mkt);
        var code = U.pick(codes);
        fin.buyStock(s, code, 2);
      } else if (s.marriage && s.children.length < 2 && s.age < 45 && U.chance(0.02)) {
        G.haveChild();
      } else if (s.age >= 23 && s.age <= 62 && !s.marriage && s.st.money > 50000 && U.chance(0.06)) {
        G.openMarket();
        continue;
      } else if (s.marriage && U.chance(0.012)) {
        G.openCouple(s);
        if (s.pending) continue;
      } else if ((s.flags.retired || s.age >= 62) && U.chance(0.035)) {
        G.openRetireLife(s);
        if (s.pending) continue;
      } else if (s.age >= 65 && !ensureV4(s).will && U.chance(0.03)) {
        G.openWill(s);
        if (s.pending) continue;
      } else if (s.biz && s.age >= 70 && U.chance(0.05)) {
        G.bizRetire(s);
      } else if (s.biz && !s.biz.listed && s.biz.stage >= 2 && U.chance(0.03)) {
        G.bizIPO(s);
      } else if (s.biz && (s.biz.employees || []).length < 4 && U.chance(0.02)) {
        G.bizRecruitOpen();
        if (s.pending && s.pending.kind === 'recruit') { G.bizRecruitHire(0); s.pending = null; }
      } else if (s.biz && U.chance(0.025)) {
        G.bizOpsOpen();
        if (s.pending) continue;
      }
      G.advance('month');
    }
    return s;
  };
})();
