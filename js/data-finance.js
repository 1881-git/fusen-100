/* ==========================================================
   金融与消费数据：银行 / 贷款 / 股票 / 房产 / 车辆 / 消费 / 彩礼 / 创业方向
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});

  G.FIN = {
    depositRate: 0.015,          /* 活期+定期综合年化 1.5% */
    stockLot: 100,               /* 一手 = 100 股 */
    stockFee: 0.0005,            /* 交易佣金 */
    carDepreciation: 0.14,       /* 汽车年折旧率 */
    houseMaintainRate: 0.008,    /* 房屋年物业维修成本（占房价） */
    rentYield: 0.018,            /* 出租年租金回报率 */
    creditLimitBase: 200000      /* 消费贷基础额度 */
  };

  /* ---------------- 银行 ---------------- */
  G.BANKS = [
    { n: '中国工商银行', dep: 0.015, loan: 0.058 },
    { n: '中国建设银行', dep: 0.015, loan: 0.055 },
    { n: '招商银行', dep: 0.018, loan: 0.062 }
  ];

  /* 贷款产品（等额本息） */
  G.LOAN_PRODUCTS = {
    consumer: { k: 'consumer', n: '个人消费贷', rate: 0.058, maxYears: 5, maxAmount: 300000, downPay: 0, desc: '无需抵押，凭信用申请，年利率 5.8%，最长 5 年。可用于彩礼、消费、周转。' },
    car: { k: 'car', n: '汽车消费贷', rate: 0.048, maxYears: 5, maxAmount: 800000, downPay: 0.3, desc: '首付 30%，年利率 4.8%，最长 5 年。' },
    house: { k: 'house', n: '个人住房按揭贷款', rate: 0.041, maxYears: 30, maxAmount: 20000000, downPay: 0.3, desc: '首付 30%，年利率 4.1%，最长 30 年（等额本息）。' }
  };

  /* ---------------- 股票市场 ---------------- */
  /* code|名称|行业|初始价(元)|波动率|长期年化漂移 */
  var ST = [
    '600519|贵州茅台|白酒|1580|0.06|0.08', '000858|五粮液|白酒|135|0.07|0.06',
    '300750|宁德时代|新能源|215|0.11|0.10', '002594|比亚迪|汽车|265|0.10|0.10',
    '601318|中国平安|金融|48|0.08|0.03', '600036|招商银行|银行|36|0.06|0.04',
    '601398|工商银行|银行|5.8|0.04|0.03', '688981|中芯国际|半导体|86|0.14|0.12',
    '000725|京东方A|面板|4.2|0.10|0.02', '601857|中国石油|能源|8.6|0.06|0.02',
    '000002|万科A|地产|8.5|0.12|-0.05', '600048|保利发展|地产|9.2|0.11|-0.03',
    '300059|东方财富|金融科技|15|0.16|0.06', '002415|海康威视|安防|30|0.10|0.04',
    '600276|恒瑞医药|医药|45|0.09|0.05', '688111|金山办公|软件|280|0.15|0.10',
    '002230|科大讯飞|人工智能|48|0.18|0.12', '600900|长江电力|电力|28|0.04|0.05'
  ];
  G.STOCKS = ST.map(function (s) {
    var a = s.split('|');
    return { code: a[0], name: a[1], industry: a[2], price: +a[3], vol: +a[4], drift: +a[5] };
  });
  G.stockByCode = function (code) {
    for (var i = 0; i < G.STOCKS.length; i++) if (G.STOCKS[i].code === code) return G.STOCKS[i];
    return null;
  };

  /* ---------------- 房产 ---------------- */
  G.HOUSE_PRICE = { 1: 62000, 2: 24000, 3: 9500, 4: 6000, 5: 4200 }; /* 元/㎡ 按城市等级 */
  G.HOUSE_AREAS = [
    { area: 89, n: '两室一厅', desc: '刚需上车' },
    { area: 108, n: '三室两厅', desc: '改善型' },
    { area: 128, n: '大三居', desc: '一步到位' },
    { area: 160, n: '四室大平层', desc: '品质改善' }
  ];
  G.houseUnitPrice = function (tier) { return G.HOUSE_PRICE[tier] || 8000; };

  /* ---------------- 汽车 ---------------- */
  /* 名称|车价(万元)|档次|年均养车(元) */
  var CAR = [
    '五菱宏光MINI EV|3.28|代步|6000', '比亚迪秦PLUS|7.98|家轿|9000', '大众朗逸|12.09|合资家轿|11000',
    '丰田凯美瑞|17.98|中级轿车|13000', '本田CR-V|18.59|家用SUV|14000', '特斯拉Model 3|23.19|新能源|13000',
    '宝马3系|32.99|豪华品牌|19000', '奔驰E级|45.80|行政豪华|24000', '奥迪A6L|45.98|行政豪华|24000',
    '保时捷911|128.00|跑车|45000'
  ];
  G.CARS = CAR.map(function (s, i) {
    var a = s.split('|');
    return { id: 'car' + i, name: a[0], price: +a[1] * 10000, level: a[2], upkeep: +a[3] };
  });

  /* ---------------- 消费项目 ---------------- */
  G.CONSUMPTION = [
    { k: 'food', n: '改善伙食（一个月）', cost: 1200, desc: '吃好一点，心情会变好', cd: 1, fx: { hp: 2, stress: -6 } },
    { k: 'cloth', n: '添置新衣', cost: 1500, desc: '形象提升', cd: 3, fx: { cha: 1.5, stress: -3 } },
    { k: 'digital', n: '数码换新', cost: 6000, desc: '新手机/电脑', cd: 12, fx: { cha: 1, int: 0.5, stress: -5 } },
    { k: 'travel', n: '国内旅游', cost: 8000, desc: '出去走走', cd: 6, fx: { stress: -18, hp: 3, cha: 1, int: 0.5 } },
    { k: 'abroad', n: '出国旅游', cost: 25000, desc: '开阔眼界', cd: 12, fx: { stress: -26, hp: 4, cha: 2, int: 1.5 } },
    { k: 'gym', n: '健身年卡', cost: 2800, desc: '坚持锻炼', cd: 12, fx: { con: 2.5, hp: 4, stress: -5 } },
    { k: 'beauty', n: '医美与形象管理', cost: 12000, desc: '颜值投资', cd: 6, fx: { cha: 3.5, stress: -3 } },
    { k: 'social', n: '请客社交', cost: 1200, desc: '维护人脉', cd: 2, fx: { eq: 1.2, rep: 2, stress: -3 } },
    { k: 'gift', n: '给伴侣买礼物', cost: 1500, desc: '感情升温', cd: 2, fx: { rel: 10, stress: -3 } },
    { k: 'study', n: '报班进修', cost: 4500, desc: '学一门新技能', cd: 6, fx: { int: 2.5, stress: 3 } },
    { k: 'checkup', n: '全面体检', cost: 2200, desc: '早发现早治疗', cd: 12, fx: { hp: 6, stress: -2 } },
    { k: 'counsel', n: '心理咨询', cost: 3000, desc: '疏解情绪', cd: 2, fx: { stress: -16, hp: 2, mor: 0.5 } }
  ];

  /* ---------------- 各省彩礼（万元） ---------------- */
  G.BRIDAL_PRICE = [
    { prov: '北京市', min: 4, max: 12, note: '城区彩礼多讲象征意义，常见“万里挑一”等吉利数，更看重是否有房' },
    { prov: '天津市', min: 6, max: 15, note: '讲究吉利数字，多数会以陪嫁形式返还部分' },
    { prov: '河北省', min: 8, max: 18, note: '冀南一带偏高，常有“三金一响”等讲究' },
    { prov: '山西省', min: 8, max: 18, note: '晋南彩礼偏高，部分县区讲究“万紫千红一片绿”' },
    { prov: '内蒙古自治区', min: 6, max: 13, note: '牧区与城区差异大，常伴有牲畜或陪嫁' },
    { prov: '辽宁省', min: 6, max: 14, note: '城市家庭彩礼相对理性，多用于小家庭启动资金' },
    { prov: '吉林省', min: 5, max: 12, note: '彩礼中等，女方多有陪嫁' },
    { prov: '黑龙江省', min: 5, max: 12, note: '城乡差异明显，部分农村偏高' },
    { prov: '上海市', min: 4, max: 12, note: '更看重房产与家庭条件，彩礼多为象征性' },
    { prov: '江苏省', min: 6, max: 16, note: '苏南苏北差异大，苏北部分县区偏高' },
    { prov: '浙江省', min: 10, max: 25, note: '浙中浙南偏高，但陪嫁也往往丰厚' },
    { prov: '安徽省', min: 8, max: 18, note: '皖北偏高，常讲“一动不动”（车房）' },
    { prov: '福建省', min: 10, max: 30, note: '闽南部分地区彩礼较高，但陪嫁与返还比例高' },
    { prov: '江西省', min: 15, max: 38, note: '部分县区彩礼全国偏高，讲究“一动不动万紫千红”' },
    { prov: '山东省', min: 6, max: 18, note: '鲁西南偏高，胶东相对理性' },
    { prov: '河南省', min: 8, max: 20, note: '豫东豫南部分县区偏高，普遍要求县城有房' },
    { prov: '湖北省', min: 5, max: 14, note: '彩礼中等，多用于新房装修与置办家电' },
    { prov: '湖南省', min: 6, max: 16, note: '长株潭相对理性，湘中湘西部分县区偏高' },
    { prov: '广东省', min: 2, max: 8, note: '珠三角彩礼偏低，讲究“利是”，潮汕地区有额外礼俗' },
    { prov: '广西壮族自治区', min: 3, max: 9, note: '整体偏低，部分少数民族地区有其独特婚俗' },
    { prov: '海南省', min: 3, max: 10, note: '彩礼不高，看重酒席人情' },
    { prov: '重庆市', min: 2, max: 8, note: '城区彩礼偏低，女方陪嫁常高于彩礼' },
    { prov: '四川省', min: 3, max: 10, note: '彩礼整体温和，川东部分县区偏高' },
    { prov: '贵州省', min: 3, max: 10, note: '少数民族地区礼俗多样，彩礼适中' },
    { prov: '云南省', min: 3, max: 10, note: '各民族婚俗差异大，部分地方重陪嫁' },
    { prov: '西藏自治区', min: 2, max: 8, note: '彩礼较低，多遵循当地传统习俗' },
    { prov: '陕西省', min: 6, max: 15, note: '关中地区偏高，讲究“三金五金”' },
    { prov: '甘肃省', min: 8, max: 22, note: '陇东陇南部分县区偏高，近年有婚俗改革倡导' },
    { prov: '青海省', min: 5, max: 13, note: '城乡差异大，牧区多含牲畜礼' },
    { prov: '宁夏回族自治区', min: 6, max: 15, note: '部分地区彩礼偏高，回族婚俗有其特色' },
    { prov: '新疆维吾尔自治区', min: 4, max: 10, note: '各民族婚俗差异大，彩礼整体适中' },
    { prov: '台湾省', min: 5, max: 15, note: '讲究“大聘小聘”，多用于新人成家' },
    { prov: '香港特别行政区', min: 2, max: 8, note: '多讲究礼金与喜饼，数额相对理性' },
    { prov: '澳门特别行政区', min: 2, max: 6, note: '礼金适中，重视婚宴礼俗' }
  ];
  G.bridePriceOf = function (prov) {
    for (var i = 0; i < G.BRIDAL_PRICE.length; i++) if (G.BRIDAL_PRICE[i].prov === prov) return G.BRIDAL_PRICE[i];
    return { prov: prov || '未知', min: 5, max: 12, note: '按全国平均水平估算' };
  };

  /* ---------------- 创业方向 ---------------- */
  /* need: 启动资金(元)；rev: 初始月营收(元)；margin: 毛利率；risk: 月度波动；growth: 年化增长；attr: 关键属性 */
  G.BIZ_TYPES = [
    { k: 'catering', n: '餐饮店', need: 150000, rev: 65000, margin: 0.26, risk: 0.30, growth: 0.08, attr: 'con', desc: '起早贪黑，现金流快，竞争激烈' },
    { k: 'tea', n: '奶茶饮品店', need: 120000, rev: 50000, margin: 0.34, risk: 0.34, growth: 0.10, attr: 'cha', desc: '网红赛道，位置决定生死' },
    { k: 'ecom', n: '电商网店', need: 80000, rev: 55000, margin: 0.24, risk: 0.38, growth: 0.16, attr: 'int', desc: '轻资产起盘，流量成本高' },
    { k: 'mcn', n: '直播 / MCN 机构', need: 100000, rev: 55000, margin: 0.36, risk: 0.48, growth: 0.22, attr: 'cha', desc: '头部效应极强，一夜爆红或血本无归' },
    { k: 'software', n: '软件 / AI 工作室', need: 200000, rev: 85000, margin: 0.46, risk: 0.28, growth: 0.20, attr: 'int', desc: '技术驱动，毛利高、回款慢' },
    { k: 'training', n: '教育培训机构', need: 180000, rev: 72000, margin: 0.34, risk: 0.34, growth: 0.12, attr: 'eq', desc: '口碑与师资是关键，政策风险需留意' },
    { k: 'fitness', n: '健身工作室', need: 120000, rev: 42000, margin: 0.30, risk: 0.30, growth: 0.08, attr: 'con', desc: '预付费模式，续卡率决定生死' },
    { k: 'design', n: '设计 / 文创工作室', need: 80000, rev: 45000, margin: 0.42, risk: 0.30, growth: 0.12, attr: 'cha', desc: '作品即品牌，靠口碑接单' },
    { k: 'farm', n: '家庭农场 / 合作社', need: 150000, rev: 48000, margin: 0.28, risk: 0.42, growth: 0.07, attr: 'con', desc: '看天吃饭，补贴与规模是护城河' },
    { k: 'logistics', n: '物流配送站', need: 200000, rev: 95000, margin: 0.16, risk: 0.22, growth: 0.08, attr: 'con', desc: '辛苦钱，稳但利润率薄' },
    { k: 'homestay', n: '民宿客栈', need: 300000, rev: 65000, margin: 0.34, risk: 0.36, growth: 0.07, attr: 'cha', desc: '旅游周期敏感，重资产投入' },
    { k: 'cafe', n: '咖啡书店', need: 160000, rev: 40000, margin: 0.30, risk: 0.32, growth: 0.06, attr: 'int', desc: '情怀与生意之间，需要精打细算' },
    { k: 'tech', n: '科技公司（智能硬件）', need: 450000, rev: 85000, margin: 0.38, risk: 0.52, growth: 0.28, attr: 'int', desc: '重研发、高投入，成则一飞冲天' }
  ];
  G.bizByKey = function (k) {
    for (var i = 0; i < G.BIZ_TYPES.length; i++) if (G.BIZ_TYPES[i].k === k) return G.BIZ_TYPES[i];
    return G.BIZ_TYPES[0];
  };

  /* 等额本息月供 */
  G.monthlyPayment = function (principal, annualRate, months) {
    if (months <= 0) return principal;
    var r = annualRate / 12;
    if (r <= 0) return principal / months;
    var pow = Math.pow(1 + r, months);
    return principal * r * pow / (pow - 1);
  };

  /* ==========================================================
     五险一金与个人所得税
     ========================================================== */
  G.SOCIAL_INS = {
    pensionEmp: 0.08, pensionCorp: 0.16,
    medicalEmp: 0.02, medicalCorp: 0.09,
    unempEmp: 0.005, unempCorp: 0.005,
    injuryCorp: 0.004, maternityCorp: 0.008,
    fundEmp: 0.07, fundCorp: 0.07,
    baseMax: 30000, threshold: 5000
  };
  G.SOCIAL_EMPLOYER_RATE = 0.337; /* 单位承担：养老16%+医疗9%+失业0.5%+工伤0.4%+生育0.8%+公积金7% */
  G.TAX_BRACKETS = [
    { max: 3000, rate: 0.03, quick: 0 },
    { max: 12000, rate: 0.10, quick: 210 },
    { max: 25000, rate: 0.20, quick: 1410 },
    { max: 35000, rate: 0.25, quick: 2660 },
    { max: 55000, rate: 0.30, quick: 4410 },
    { max: 80000, rate: 0.35, quick: 7160 },
    { max: Infinity, rate: 0.45, quick: 15160 }
  ];
  G.incomeTax = function (taxable) {
    if (taxable <= 0) return 0;
    for (var i = 0; i < G.TAX_BRACKETS.length; i++) {
      var b = G.TAX_BRACKETS[i];
      if (taxable <= b.max) return Math.round(taxable * b.rate - b.quick);
    }
    return 0;
  };
  /* 工资条：应发工资 → 扣个人五险一金 → 扣个税 → 实发；并给出单位缴纳部分 */
  G.payroll = function (gross) {
    var S = G.SOCIAL_INS;
    gross = Math.max(0, Math.round(gross || 0));
    var base = Math.min(S.baseMax, gross);
    var emp = {
      pension: Math.round(base * S.pensionEmp),
      medical: Math.round(base * S.medicalEmp),
      unemp: Math.round(base * S.unempEmp),
      fund: Math.round(base * S.fundEmp)
    };
    emp.total = emp.pension + emp.medical + emp.unemp + emp.fund;
    var corp = {
      pension: Math.round(base * S.pensionCorp),
      medical: Math.round(base * S.medicalCorp),
      unemp: Math.round(base * S.unempCorp),
      injury: Math.round(base * S.injuryCorp),
      maternity: Math.round(base * S.maternityCorp),
      fund: Math.round(base * S.fundCorp)
    };
    corp.total = corp.pension + corp.medical + corp.unemp + corp.injury + corp.maternity + corp.fund;
    var taxable = Math.max(0, gross - emp.total - S.threshold);
    var tax = G.incomeTax(taxable);
    var net = Math.max(0, gross - emp.total - tax);
    return { gross: gross, base: base, employee: emp, employer: corp, taxable: taxable, tax: tax, net: net };
  };

  /* ==========================================================
     公司经营模块：组织架构 / 招聘 / 业务经营 / 上市
     ========================================================== */
  G.BIZ_STAGE_NAMES = ['初创期', '成长期', '扩张期', '成熟期', '上市集团'];
  G.BIZ_STAGE_AR = [1200000, 3000000, 6000000, 60000000, 1e12]; /* v10 与阶段/上市门槛对齐 */
  G.BIZ_STAGE_MAX_EMP = [3, 8, 20, 60, 500];
  G.BIZ_IPO = { minArr: 6000000, minMonths: 12, minEmp: 2, dilute: 0.25 }; /* v10 上市通道更可达：年营收600万/成立12个月/团队2人，多数赛道做到头部可上市 */

  G.BIZ_DEPTS = [
    { k: 'tech', n: '技术部', desc: '研发与产品迭代', positions: ['初级工程师', '工程师', '高级工程师', '技术总监'], bases: [9000, 13000, 19000, 28000], majors: ['计算机科学与技术', '软件工程', '人工智能', '电子信息工程'] },
    { k: 'market', n: '市场部', desc: '销售、渠道与品牌增长', positions: ['销售专员', '销售经理', '市场总监', '首席增长官'], bases: [7000, 11000, 18000, 26000], majors: ['市场营销', '工商管理', '经济学', '新闻传播学'] },
    { k: 'ops', n: '运营部', desc: '交付、客服与日常运营', positions: ['运营专员', '运营主管', '运营总监', '首席运营官'], bases: [6500, 10000, 16000, 24000], majors: ['工商管理', '电子商务', '物流管理', '汉语言文学'] },
    { k: 'finance', n: '财务部', desc: '财务核算、税务与风控', positions: ['会计', '财务主管', '财务总监', '首席财务官'], bases: [7000, 11000, 17000, 25000], majors: ['会计学', '财务管理', '审计学', '金融学'] },
    { k: 'hr', n: '人力资源部', desc: '招聘、培训与团队管理', positions: ['HR专员', '招聘主管', 'HR经理', '人力资源总监'], bases: [6500, 9500, 15000, 22000], majors: ['人力资源管理', '心理学', '工商管理'] }
  ];
  G.bizDept = function (k) {
    for (var i = 0; i < G.BIZ_DEPTS.length; i++) if (G.BIZ_DEPTS[i].k === k) return G.BIZ_DEPTS[i];
    return G.BIZ_DEPTS[0];
  };

  /* 公司日常经营动作（有冷却月数，完成后计入 b.lastOps[k]） */
  G.BIZ_OPS = [
    { k: 'sales', n: '亲自跑业务', d: '带队拜访大客户、争取新订单，提升营收与品牌', cost: 3000, cd: 2 },
    { k: 'rd', n: '研发投入', d: '升级产品/服务，提高毛利率与长期增长', cost: 20000, cd: 3 },
    { k: 'marketing', n: '市场投放', d: '投放广告与品牌营销，带来营收增量', cost: 8000, cd: 2 },
    { k: 'subsidy', n: '申请政策补贴', d: '申报创业补贴与产业扶持，靠声誉与情商', cost: 0, cd: 12 }
  ];
  G.bizOp = function (k) {
    for (var i = 0; i < G.BIZ_OPS.length; i++) if (G.BIZ_OPS[i].k === k) return G.BIZ_OPS[i];
    return null;
  };
})();
