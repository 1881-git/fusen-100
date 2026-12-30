/* ==========================================================
   党派政治体系数据：入党条件、青年团组织、地区党内职务、
   政策议程、投名状（转党效忠/揭发）与执政党选举规则
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});

  /* 各党派基础属性与加入条件（v7：年满18岁、条件符合即可申请；baseChance 为旧字段已不再使用，受理后考察1年→预备1年→转正） */
  var PARTY_EXT = {
    ccp: {
      cred: 76, approval: 60, ideology: '科学理论武装、全心全意为人民服务，强调组织纪律与群众路线',
      joinReq: { ageMin: 18, edu: 3, mor: 50, int: 40, eq: 35, cha: 0, con: 0, luck: 0, repMin: -10, baseChance: 0.36,
        desc: '高中/中专以上学历，品德≥50、智力≥40、情商≥35，需递交入党申请书并通过组织考察（青年团成员优先）' }
    },
    mge: {
      cred: 62, approval: 5, ideology: '继承孙中山先生爱国革命精神，侧重法治建设、社会法制与祖国统一',
      joinReq: { ageMin: 18, edu: 4, mor: 42, int: 35, eq: 35, cha: 35, con: 0, luck: 0, repMin: -20, baseChance: 0.58,
        desc: '大专以上（或高中+声誉≥10），品德≥42、情商≥35、魅力≥35，欢迎法律、历史、社科领域人士' }
    },
    mml: {
      cred: 64, approval: 8, ideology: '关注教育改革、文化繁荣与科技进步，以知识分子和文教界为主',
      joinReq: { ageMin: 18, edu: 4, mor: 40, int: 46, eq: 32, cha: 0, con: 0, luck: 0, repMin: -20, baseChance: 0.58,
        desc: '大专以上（或智力≥55），智力≥46、品德≥40，教育、文化、科技界人士优先' }
    },
    mjd: {
      cred: 63, approval: 7, ideology: '密切联系经济界，重视民营经济、市场活力与财税金融改革',
      joinReq: { ageMin: 18, edu: 4, mor: 38, int: 38, eq: 40, cha: 0, con: 0, luck: 0, repMin: -20, money: 80000, baseChance: 0.58,
        desc: '大专以上（或现金≥8万元/在营企业），情商≥40、智力≥38，经济、金融、企业界人士优先' }
    },
    mj: {
      cred: 62, approval: 5, ideology: '以教育、文化、出版界为主，倡导教育公平与文化传承',
      joinReq: { ageMin: 18, edu: 4, mor: 44, int: 42, eq: 34, cha: 0, con: 0, luck: 0, repMin: -20, baseChance: 0.58,
        desc: '大专以上（或智力≥52），品德≥44、智力≥42，教师、编辑、文艺工作者优先' }
    },
    ngd: {
      cred: 60, approval: 4, ideology: '以医药卫生、人口资源与生态环境界为主，关注健康与公共卫生',
      joinReq: { ageMin: 18, edu: 4, mor: 44, int: 38, eq: 32, cha: 0, con: 38, luck: 0, repMin: -20, baseChance: 0.56,
        desc: '大专以上（或体质≥52），品德≥44、体质≥38，医药、卫生、环保领域人士优先' }
    },
    zg: {
      cred: 60, approval: 3, ideology: '以归侨侨眷和海外联系人士为主，致力对外联谊与公共外交',
      joinReq: { ageMin: 18, edu: 3, mor: 40, int: 32, eq: 38, cha: 46, con: 0, luck: 38, repMin: -20, baseChance: 0.56,
        desc: '高中以上，魅力≥46、情商≥38、运气≥38，有海外交往或涉外工作经历者优先' }
    },
    jss: {
      cred: 64, approval: 5, ideology: '以科学技术界高、中级知识分子为主，强调科教兴国与创新驱动',
      joinReq: { ageMin: 18, edu: 5, mor: 40, int: 54, eq: 30, cha: 0, con: 0, luck: 0, repMin: -15, baseChance: 0.55,
        desc: '本科以上（或智力≥62），智力≥54，科技、教育、工程领域人才优先' }
    },
    tm: {
      cred: 58, approval: 3, ideology: '以台湾省籍人士为主，重视两岸交流与同胞福祉',
      joinReq: { ageMin: 18, edu: 3, mor: 40, int: 32, eq: 36, cha: 38, con: 0, luck: 42, repMin: -20, baseChance: 0.58,
        desc: '高中以上，情商≥36、魅力≥38或运气≥42，台胞台属及两岸交流人士优先' }
    }
  };
  G.PARTY_EXT = PARTY_EXT;
  G.partyJoinReq = function (k) {
    var p = G.partyByKey(k);
    var e = PARTY_EXT[k] || {};
    return { party: p, req: e.joinReq || { ageMin: 18, baseChance: 0.5, desc: '年满18岁即可申请' }, cred: e.cred || 60, approval: e.approval || 4, ideology: e.ideology || '' };
  };

  /*  diversify：各党派在 G.PARTIES 上挂载扩展数据 */
  G.PARTIES.forEach(function (p) {
    var e = PARTY_EXT[p.k] || {};
    p.cred = e.cred || 60;
    p.approval = e.approval || 4;
    p.ideology = e.ideology || '';
    p.joinReq = e.joinReq || { ageMin: 18, baseChance: 0.5, desc: '年满18岁即可申请' };
  });

  /* 初中阶段可加入的青年团组织（不只共青团） */
  G.YOUTH_LEAGUES = [
    { k: 'cyl', n: '中国共产主义青年团', short: '共青团', parent: 'ccp', color: '#b33a2b',
      req: { mor: 28, int: 25 }, desc: '党的助手和后备军，思想进步、品学兼优的初中生可申请' },
    { k: 'mge_youth', n: '民革青年联谊会', short: '民革青年会', parent: 'mge', color: '#3b6ea5',
      req: { cha: 28, eq: 26 }, desc: '学习法治与近代史，适合善于交流、热心公共事务的同学' },
    { k: 'mml_youth', n: '民盟青年学习会', short: '民盟青年会', parent: 'mml', color: '#4b7f52',
      req: { int: 28 }, desc: '开展读书会与学科互助，适合爱思考、爱钻研的同学' },
    { k: 'mjd_youth', n: '民建青年商会', short: '民建青年会', parent: 'mjd', color: '#8a6d3b',
      req: { eq: 28, luck: 26 }, desc: '模拟商业与社会实践，适合有商业兴趣的同学' },
    { k: 'mj_youth', n: '民进青年读书会', short: '民进青年会', parent: 'mj', color: '#7a5aa6',
      req: { mor: 26, int: 27 }, desc: '以阅读、写作与公益为主，适合文艺与教育爱好者' },
    { k: 'ngd_youth', n: '农工青年志愿团', short: '农工青年团', parent: 'ngd', color: '#2f8f8f',
      req: { con: 28, mor: 26 }, desc: '开展卫生与环保志愿服务，适合热心公益、体能较好的同学' },
    { k: 'zg_youth', n: '致公青年海归社', short: '致公青年社', parent: 'zg', color: '#c26b2b',
      req: { cha: 28, luck: 26 }, desc: '外语角与对外交流社团，适合开朗、有国际视野的同学' },
    { k: 'jss_youth', n: '九三青年科技社', short: '九三青年社', parent: 'jss', color: '#5b6b8c',
      req: { int: 30 }, desc: '科技制作与编程兴趣小组，适合数理见长的同学' },
    { k: 'tm_youth', n: '台盟青年联谊会', short: '台盟青年会', parent: 'tm', color: '#a05a7a',
      req: { cha: 27, luck: 28 }, desc: '两岸文化与学生交流社团，适合热情外向的同学' }
  ];
  G.youthByKey = function (k) {
    for (var i = 0; i < G.YOUTH_LEAGUES.length; i++) if (G.YOUTH_LEAGUES[i].k === k) return G.YOUTH_LEAGUES[i];
    return null;
  };

  /* v22 党内线正名：真实序列。partyPos = 最高党内身份下标（-1 普通党员）。
     产生方式分三类：支部书记由支部党员大会选举；党委委员/常委/书记、中央委员
     随领导职务自动获得（职务决定党内身份下限）；全国党代会代表、中央候补委员、
     政治局委员/常委、总书记逐级选举产生（党内身份决定职务上限，软门槛）。
     纪委书记为党委常委分工单列（县/市/省纪委书记，见 engine committeeRole）。 */
  G.PARTY_POSITIONS = [
    { k: 'branch_secretary', n: '党支部书记', title: '党支部书记', needSupport: 8, needRep: 0, ageMin: 18, serveYears: 0, baseWin: 0.5, regionLevel: 0, delegate: false, isLeader: false, scope: '所在支部', how: '支部党员大会选举', electable: false },
    { k: 'committee', n: '党委委员', title: '党委委员', needSupport: 20, needRep: 5, ageMin: 22, serveYears: 0, baseWin: 0, regionLevel: 1, delegate: false, isLeader: false, scope: '所在党委', how: '随领导职务自动获得', electable: false },
    { k: 'standing', n: '党委常委', title: '党委常委', needSupport: 34, needRep: 12, ageMin: 28, serveYears: 0, baseWin: 0, regionLevel: 2, delegate: false, isLeader: false, scope: '所在党委', how: '随领导职务自动获得（纪委书记/组织部长等常委分工）', electable: false },
    { k: 'secretary', n: '党委书记', title: '党委书记', needSupport: 48, needRep: 20, ageMin: 30, serveYears: 0, baseWin: 0, regionLevel: 3, delegate: false, isLeader: false, scope: '主政地区', how: '任乡镇/县/市/省委书记自动获得（主官异地交流）', electable: false },
    { k: 'delegate', n: '全国党代会代表', title: '全国党代会代表', needSupport: 62, needRep: 30, ageMin: 30, serveYears: 2, baseWin: 0.42, regionLevel: 4, delegate: true, isLeader: false, scope: '全国', how: '按工作地代表团逐级选举（县→市→省→全国）', electable: true },
    { k: 'alternate', n: '中央候补委员', title: '中央候补委员', needSupport: 68, needRep: 35, ageMin: 38, serveYears: 2, baseWin: 0.45, regionLevel: 4, delegate: true, isLeader: false, scope: '全国', how: '全国党代会选举（省部副职中产生）', electable: true, needPosI: 6 },
    { k: 'central', n: '中央委员', title: '中央委员', needSupport: 74, needRep: 42, ageMin: 42, serveYears: 0, baseWin: 0, regionLevel: 4, delegate: true, isLeader: false, scope: '全国', how: '任省部正职（省委书记/省长/部长）自动当选', electable: false },
    { k: 'politburo', n: '中央政治局委员', title: '中央政治局委员', needSupport: 80, needRep: 45, ageMin: 45, serveYears: 2, baseWin: 0.35, regionLevel: 5, delegate: true, isLeader: false, scope: '全国', how: '中央全会选举（省部正主官中产生）', electable: true, needPosI: 7 },
    { k: 'politburo_standing', n: '中央政治局常委', title: '中央政治局常委', needSupport: 88, needRep: 55, ageMin: 50, serveYears: 2, baseWin: 0.30, regionLevel: 5, delegate: true, isLeader: true, scope: '全国', how: '中央全会选举（政治局委员中产生）', electable: true, needPosI: 8 },
    { k: 'general_secretary', n: '中共中央总书记', title: '中共中央总书记', needSupport: 92, needRep: 60, ageMin: 52, serveYears: 2, baseWin: 0.25, regionLevel: 5, delegate: true, isLeader: true, scope: '全国', how: '中央全会选举（政治局常委中产生）', electable: true, needPosI: 8 }
  ];

  /* 党代会代表逐级选举（按工作地，不按户籍地）：delegateLevel 0县→1市→2省→3全国 */
  G.PARTY_DELEGATE_LEVELS = [
    { n: '县党代会代表', title: '县党代会代表', needSupport: 20, needRep: 5, ageMin: 20, baseWin: 0.55, regionLevel: 1, scope: '工作地县/区' },
    { n: '市党代会代表', title: '市党代会代表', needSupport: 34, needRep: 12, ageMin: 23, baseWin: 0.48, regionLevel: 2, scope: '工作地市' },
    { n: '省党代会代表', title: '省党代会代表', needSupport: 48, needRep: 20, ageMin: 26, baseWin: 0.42, regionLevel: 3, scope: '工作地省' },
    { n: '全国党代会代表', title: '全国党代会代表', needSupport: 62, needRep: 30, ageMin: 30, baseWin: 0.42, regionLevel: 4, scope: '全国（工作地代表团）' }
  ];

  /* 政策议程：base 为政策本身的质量基线，risk 为执行偏差幅度；低质量政策会引发群众不满 */
  G.POLICY_AGENDA = [
    { k: 'livelihood', n: '民生保障提质', area: '民生', base: 66, risk: 10, desc: '聚焦就业、物价与公共服务，稳步提升居民获得感' },
    { k: 'employment', n: '就业优先行动', area: '就业', base: 64, risk: 10, desc: '扶持中小微企业吸纳就业，开展职业技能培训' },
    { k: 'education', n: '教育优质均衡', area: '教育', base: 63, risk: 12, desc: '改善薄弱学校办学条件，推动教育资源均衡布局' },
    { k: 'health', n: '医疗惠民工程', area: '医疗', base: 64, risk: 10, desc: '提升基层医疗能力，降低群众就医负担' },
    { k: 'housing', n: '安居保障计划', area: '住房', base: 60, risk: 14, desc: '建设保障性住房，规范租赁市场' },
    { k: 'taxcut', n: '减税降费方案', area: '财税', base: 62, risk: 11, desc: '减轻企业与居民税费负担，激发市场活力' },
    { k: 'tech', n: '科创驱动战略', area: '科技', base: 60, risk: 14, desc: '加大基础研究投入，支持关键核心技术攻关' },
    { k: 'green', n: '生态治理行动', area: '生态', base: 58, risk: 12, desc: '推进污染防治与绿色低碳转型' },
    { k: 'rural', n: '乡村振兴计划', area: '乡村', base: 58, risk: 13, desc: '改善农村基础设施，发展特色产业' },
    { k: 'security', n: '平安建设行动', area: '安全', base: 60, risk: 10, desc: '加强社会治安与应急管理，守护群众安全' },
    { k: 'welfare', n: '社会保障扩面', area: '社保', base: 58, risk: 12, desc: '扩大养老、失业与困难群体保障覆盖' },
    { k: 'subsidy', n: '消费补贴计划', area: '消费', base: 60, risk: 14, desc: '发放消费补贴与消费券，提振内需' },
    { k: 'propaganda', n: '强势宣传造势', area: '宣传', base: 40, risk: 18, desc: '重口号轻落实，宣传声势大但群众未必买账' },
    { k: 'vanity', n: '地标形象工程', area: '城建', base: 32, risk: 16, desc: '耗资巨大的地标项目，短期好看，长期占用民生资源' },
    { k: 'taxhike', n: '全面加税方案', area: '财税', base: 30, risk: 12, desc: '提高多项税费，短期充实财政但加重群众与企业负担' }
  ];
  G.policyByKey = function (k) {
    for (var i = 0; i < G.POLICY_AGENDA.length; i++) if (G.POLICY_AGENDA[i].k === k) return G.POLICY_AGENDA[i];
    return null;
  };

  /* 转党投名状：必须表达忠心并出卖原党派丑事 */
  G.BETRAYAL_OPTIONS = [
    { k: 'mild', t: '公开宣誓效忠 + 揭露旧党政策失误', d: '在新党发布会上表态效忠，并公开批评旧党政策脱离群众', loyalty: 12, credDrop: 8, approvalDrop: 3, powerDrop: 1, rep: -1, desc: '旧党公信力 -8，新党支持度 +12' },
    { k: 'mid', t: '递交效忠保证书 + 爆料旧党贪腐丑闻', d: '向新党递交书面效忠保证，并抖出旧党内部贪腐线索与丑闻', loyalty: 16, credDrop: 12, approvalDrop: 5, powerDrop: 2, rep: -2, desc: '旧党公信力 -12，新党支持度 +16' },
    { k: 'strong', t: '举行倒戈发布会 + 出卖旧党选举黑幕', d: '高调倒戈，公开指控旧党操纵选举与暗箱操作，震动舆论', loyalty: 22, credDrop: 16, approvalDrop: 7, powerDrop: 3, rep: 1, desc: '旧党公信力 -16，新党支持度 +22' }
  ];

  G.POLITICS = {
    credElectionThreshold: 36,
    regularElectionYears: 5,
    satisfactionStart: 55,
    policyGood: 58,
    policyBad: 42
  };
})();
