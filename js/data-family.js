/* ==========================================================
   出身数据：家庭阶层 / 家庭结构 / 0-16 岁培养体系 / 姓名库
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});

  /* ---------------- 姓名库 ---------------- */
  G.SURNAMES = ['王', '李', '张', '刘', '陈', '杨', '黄', '赵', '吴', '周', '徐', '孙', '马', '朱', '胡', '郭', '何', '高', '林', '罗', '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹', '彭', '曾', '萧', '田', '董', '袁', '潘', '于', '蒋', '蔡', '余', '杜', '叶', '程', '苏', '魏', '吕', '丁', '任', '沈', '姚', '卢', '姜', '崔', '钟', '谭', '陆', '汪', '范', '金', '石', '廖', '贾', '夏', '韦', '傅', '方', '白', '邹', '孟', '熊', '秦', '邱', '江', '尹', '薛', '闫', '段', '雷', '侯', '龙', '史', '陶', '黎', '贺', '顾', '毛', '郝', '龚', '邵', '万', '钱', '严', '覃', '武', '戴', '莫', '孔', '向', '汤'];
  G.GIVEN_M = ['伟', '强', '磊', '军', '洋', '勇', '杰', '涛', '明', '超', '刚', '平', '辉', '鹏', '华', '飞', '鑫', '波', '宇', '浩', '凯', '健', '俊', '帆', '帅', '旭', '晨', '阳', '博', '文', '轩', '睿', '泽', '皓', '建国', '建军', '志强', '志远', '子豪', '子轩', '浩然', '嘉诚', '俊杰', '天佑', '振华', '卫东', '立新', '春生', '国庆', '晓峰', '海涛', '云飞'];
  G.GIVEN_F = ['芳', '娜', '敏', '静', '丽', '艳', '娟', '霞', '秀英', '燕', '玲', '婷', '雪', '倩', '颖', '琳', '悦', '欣', '怡', '蕾', '薇', '璐', '瑶', '佳', '露', '梦', '雨', '诗涵', '思琪', '梓涵', '嘉怡', '欣怡', '秀兰', '桂英', '玉兰', '春梅', '晓燕', '海燕', '丽娟', '文静', '小雨', '子涵', '若曦', '一诺'];

  G.randomName = function (gender, surname) {
    var s = surname || G.SURNAMES[Math.floor(Math.random() * G.SURNAMES.length)];
    var pool = gender === '女' ? G.GIVEN_F : G.GIVEN_M;
    return s + pool[Math.floor(Math.random() * pool.length)];
  };

  /* ---------------- 家庭阶层（8 类） ---------------- */
  /* wealth：家庭可支配存款区间（万元）；income：家庭年收入区间（万元） */
  G.FAMILY_CLASSES = [
    {
      key: 'military',
      name: '军人家庭',
      weight: 6,
      desc: '家里有军人，作息像军营，规矩多、要求严，但也最讲义气与担当。',
      wealth: [6, 45], income: [9, 28],
      fatherJob: ['军官', '士官', '退役军人', '军工厂职工'],
      motherJob: ['军嫂', '教师', '护士', '职工'],
      base: { int: 0, con: 7, cha: 0, eq: 1, mor: 6, luck: 0 },
      focus: '体能与纪律',
      home: '部队大院/单位家属院',
      raise: {
        fx: { con: 1.1, mor: 0.7, eq: 0.2, int: 0.2 },
        texts: [
          '天不亮被父亲拉起来跑操，他说“身体是革命的本钱”。',
          '叠被子被要求叠成豆腐块，不合格就重来七遍。',
          '父亲休假回家，教你站军姿、敬军礼。',
          '家里看军事频道，你第一次知道什么是“服从命令”。',
          '父亲讲起部队里的故事，你听得入神。'
        ]
      },
      eduBonus: 0.05, // 入学质量加成
      trait: '纪律性强'
    },
    {
      key: 'politics',
      name: '从政家庭',
      weight: 5,
      desc: '父母在体制内任职，家里人来人往，你从小听大人谈“事情”。',
      wealth: [15, 120], income: [14, 45],
      fatherJob: ['公务员', '事业单位干部', '机关科员'],
      motherJob: ['公务员', '教师', '银行职员'],
      base: { int: 1, con: 0, cha: 1, eq: 7, mor: 1, luck: 1 },
      focus: '见识与人情世故',
      home: '机关家属院',
      raise: {
        fx: { eq: 1.1, cha: 0.5, int: 0.3, mor: 0.1 },
        texts: [
          '饭桌上父亲教你怎么给长辈敬酒、怎么说话得体。',
          '跟着父母参加单位活动，你被夸“这孩子懂事”。',
          '父亲带你去办公室，你看到一摞摞的文件和红头纸。',
          '母亲提醒你：话别说满，事别做绝。',
          '你学会了在大人面前察言观色。'
        ]
      },
      eduBonus: 0.15,
      trait: '人情练达'
    },
    {
      key: 'law',
      name: '法律家庭',
      weight: 5,
      desc: '家里有律师、法官或检察官，讲道理讲到饭桌上。',
      wealth: [12, 150], income: [12, 60],
      fatherJob: ['律师', '法官', '检察官', '法学教师'],
      motherJob: ['律师', '教师', '公证员'],
      base: { int: 4, con: 0, cha: 1, eq: 3, mor: 3, luck: 0 },
      focus: '逻辑与思辨',
      home: '市区公寓',
      raise: {
        fx: { int: 0.9, mor: 0.5, eq: 0.4, cha: 0.2 },
        texts: [
          '父亲用一件邻里纠纷给你讲“举证责任”。',
          '家里书架上全是法条和案例汇编，你翻得津津有味。',
          '你被要求“说话要有依据”，不能乱讲。',
          '旁听了一次庭审，你被那种庄重震住了。',
          '母亲说：可以争，但要讲理。'
        ]
      },
      eduBonus: 0.12,
      trait: '思辨清晰'
    },
    {
      key: 'business',
      name: '经商家庭',
      weight: 7,
      desc: '家里做生意，钱不算少，但父母常年忙得见不到人。',
      wealth: [30, 600], income: [25, 200],
      fatherJob: ['企业主', '公司股东', '工厂老板'],
      motherJob: ['老板娘', '财务', '全职太太'],
      base: { int: 1, con: 0, cha: 4, eq: 4, mor: 0, luck: 3 },
      focus: '财商与胆识',
      home: '市中心大平层/别墅',
      raise: {
        fx: { cha: 0.7, eq: 0.7, int: 0.4, luck: 0.3 },
        texts: [
          '你被带到厂里，看工人们流水线作业。',
          '父亲给你一百块，让你自己想办法变成两百。',
          '母亲带你去见客户，教你怎么递名片。',
          '家里的车换了新的，同学开始对你另眼相看。',
          '父亲叹气：今年行情不好，货款又压着了。'
        ]
      },
      eduBonus: 0.2,
      trait: '精明外向'
    },
    {
      key: 'startup',
      name: '下海家庭',
      weight: 7,
      desc: '父母早年下海，个体户、小店主，起早贪黑，日子时好时坏。',
      wealth: [3, 80], income: [6, 35],
      fatherJob: ['个体户', '小店主', '装修队老板', '跑运输'],
      motherJob: ['店主', '摊主', '店员'],
      base: { int: 0, con: 2, cha: 2, eq: 3, mor: 2, luck: 1 },
      focus: '吃苦与生意经',
      home: '临街自建房',
      raise: {
        fx: { con: 0.6, eq: 0.5, cha: 0.4, mor: 0.4, int: 0.2 },
        texts: [
          '放学后你在店里帮忙收钱、找零。',
          '凌晨四点跟着父母去批发市场进货。',
          '你学会了看人下菜碟，也学会了算成本。',
          '城管来了，父母推着车就跑，你抱着货跟在后面。',
          '过年是最好的时候，店里一天能赚平时半个月。'
        ]
      },
      eduBonus: 0.02,
      trait: '能吃苦'
    },
    {
      key: 'worker',
      name: '打工家庭',
      weight: 12,
      desc: '父母是普通工人或外出务工，家里不富裕但踏实。',
      wealth: [1, 25], income: [4, 15],
      fatherJob: ['工厂工人', '建筑工人', '司机', '保安'],
      motherJob: ['流水线工人', '保洁', '服务员', '超市理货'],
      base: { int: 0, con: 3, cha: 0, eq: 1, mor: 3, luck: 0 },
      focus: '独立与踏实',
      home: '城郊出租屋/老小区',
      raise: {
        fx: { con: 0.7, mor: 0.5, eq: 0.2 },
        texts: [
          '父母常年在外打工，你跟着爷爷奶奶长大。',
          '过年父母回来，给你带了新衣服和一大包零食。',
          '你学会了自己做饭、自己洗衣服。',
          '父母说：“好好读书，别像我们一样吃苦。”',
          '厂里加班到十点，母亲的手上全是茧。'
        ]
      },
      eduBonus: -0.05,
      trait: '早熟独立'
    },
    {
      key: 'middle',
      name: '普通小康',
      weight: 22,
      desc: '典型的小康之家：父母有稳定工作，日子不紧不慢。',
      wealth: [8, 60], income: [10, 30],
      fatherJob: ['国企职员', '教师', '医生', '公司职员', '事业单位人员'],
      motherJob: ['教师', '护士', '会计', '公司职员', '公务员'],
      base: { int: 2, con: 1, cha: 1, eq: 2, mor: 3, luck: 1 },
      focus: '均衡发展',
      home: '商品房小区',
      raise: {
        fx: { int: 0.5, con: 0.3, cha: 0.3, eq: 0.3, mor: 0.4 },
        texts: [
          '父母给你报了周末的补习班和兴趣班。',
          '一家人周末去公园，拍了很多照片。',
          '你考了 95 分，父母说“下次争取 100”。',
          '家里换了台新电视，你兴奋了一整晚。',
          '母亲每天检查你的作业，签字。'
        ]
      },
      eduBonus: 0.08,
      trait: '性格平稳'
    },
    {
      key: 'poor',
      name: '贫困家庭',
      weight: 10,
      desc: '家里靠低保或务农为生，学费常常要东拼西凑。',
      wealth: [-2, 4], income: [1.2, 5],
      fatherJob: ['农民', '零工', '拾荒者', '残疾无业'],
      motherJob: ['农民', '零工', '家庭主妇'],
      base: { int: 1, con: 4, cha: -1, eq: 1, mor: 4, luck: -2 },
      focus: '节俭与韧性',
      home: '农村土房/城中村',
      raise: {
        fx: { con: 0.8, mor: 0.6, int: 0.3, cha: -0.1 },
        texts: [
          '学费是母亲挨家挨户借来的，你记住了每一张脸。',
          '你穿的是表哥剩下的衣服，但洗得很干净。',
          '放学后你要去地里帮忙，或者去捡瓶子换钱。',
          '学校要交资料费，你在教室门口站了很久才开口。',
          '晚饭是咸菜配馒头，你说“挺好吃的”。'
        ]
      },
      eduBonus: -0.15,
      trait: '坚韧要强'
    }
  ];

  /* ---------------- 家庭结构（3 类） ---------------- */
  G.FAMILY_STRUCTS = [
    {
      key: 'both',
      name: '双亲家庭',
      weight: 68,
      desc: '父母健在，家里是完整的。',
      fx: { mor: 1, eq: 1 },
      moneyMul: 1,
      careMul: 1
    },
    {
      key: 'single',
      name: '单亲家庭',
      weight: 24,
      desc: '父母离异或一方早逝，家里只有一个人撑着。',
      fx: { con: 2, eq: 2, mor: 1, luck: -1 },
      moneyMul: 0.6,
      careMul: 0.75,
      note: '你比同龄人更早懂事，也更敏感。'
    },
    {
      key: 'orphan',
      name: '孤儿院',
      weight: 8,
      desc: '你在福利院长大，没有父母可以依靠。',
      fx: { con: 3, eq: 3, mor: 2, luck: -3, cha: -1 },
      moneyMul: 0.15,
      careMul: 0.5,
      note: '你从小就知道，能靠的只有自己。'
    }
  ];

  /* ---------------- 0-16 岁培养体系 ---------------- */
  /* 按学段给出家庭投入与描述，实际数值由阶层 raise.fx 与结构系数计算 */
  G.UPBRING_STAGES = [
    { from: 0, to: 3, name: '婴幼儿期', school: '家中/托儿所' },
    { from: 3, to: 6, name: '幼儿园', school: '幼儿园' },
    { from: 6, to: 12, name: '小学', school: '小学' },
    { from: 12, to: 16, name: '初中', school: '初中' }
  ];

  /* 家庭为教育投入的费用（元/年），按阶层与结构计算 */
  G.eduSpendPerYear = function (cls, struct, tier) {
    var base = {
      military: 4200, politics: 9000, law: 8000, business: 26000,
      startup: 3600, worker: 1800, middle: 6500, poor: 700
    }[cls.key] || 4000;
    var tf = { 1: 1.7, 2: 1.3, 3: 1.0, 4: 0.85, 5: 0.75 }[tier] || 1;
    return Math.round(base * tf * struct.moneyMul);
  };

  /* 童年随机小事件（0-16 岁，每年 1-2 条，纯叙事+微属性） */
  G.CHILD_EVENTS = [
    /* 婴幼儿期（0-3 岁）：只出与年龄相符的家庭小事 */
    { t: '你第一次扶着沙发站起来，家里人围着你鼓掌。', fx: { con: 0.6, cha: 0.3 }, minAge: 0, maxAge: 2 },
    { t: '你第一次含含糊糊地叫出“妈妈”，她高兴了好几天。', fx: { eq: 0.6, cha: 0.4 }, minAge: 0, maxAge: 2 },
    { t: '你半夜发了高烧，父母轮流抱着你，一夜没睡。', fx: { con: 0.4, mor: 0.3 }, minAge: 0, maxAge: 5 },
    { t: '你在院子里追着蝴蝶跑，摔了一跤也不哭。', fx: { con: 0.6, luck: 0.2 }, minAge: 2, maxAge: 6 },
    { t: '你在院子里被大孩子抢了玩具，你哭了很久。', fx: { eq: 0.5, mor: 0.3 }, minAge: 3, maxAge: 8 },
    { t: '你第一次考了满分，老师在全班念了你的名字。', fx: { int: 0.6, mor: 0.3 }, tag: 'edu', minAge: 6, maxAge: 15 },
    { t: '你偷偷拿了家里五块钱买零食，被发现了，挨了一顿打。', fx: { mor: -0.5, eq: 0.4 }, minAge: 6, maxAge: 13 },
    { t: '你救了只受伤的小猫，偷偷养在床底下。', fx: { mor: 1, cha: 0.3 }, minAge: 5, maxAge: 14 },
    { t: '学校运动会你跑了第一名，全班为你欢呼。', fx: { con: 1, cha: 0.6 }, honor: '校运动会第一名', minAge: 6, maxAge: 15 },
    { t: '你被同学起了外号，气得好几天不说话。', fx: { eq: 0.6, cha: -0.4 }, minAge: 6, maxAge: 15 },
    { t: '你迷上了看课外书，把家里的旧书翻烂了。', fx: { int: 1 }, minAge: 7, maxAge: 15 },
    { t: '你学着电视里的样子，给全班同学讲了个笑话。', fx: { cha: 0.8, eq: 0.3 }, minAge: 6, maxAge: 14 },
    { t: '你因为作业没写完，被老师罚站了一节课。', fx: { mor: 0.3, int: -0.2 }, minAge: 6, maxAge: 15 },
    { t: '邻居家的孩子考上了重点中学，父母拿他和你比。', fx: { int: 0.4, eq: 0.3 }, minAge: 10, maxAge: 15 },
    { t: '你偷偷去网吧打游戏，被父亲从里面拎了出来。', fx: { int: -0.4, con: -0.2, eq: 0.4 }, minAge: 10, maxAge: 15 },
    { t: '你参加了学校的合唱团，站在最后一排。', fx: { cha: 0.6 }, minAge: 6, maxAge: 15 },
    { t: '你摔断了胳膊，在床上躺了一个月。', fx: { con: -1, hp: -6 }, minAge: 4, maxAge: 15 },
    { t: '你捡到一个钱包，交给了警察叔叔。', fx: { mor: 1.2, rep: 2 }, honor: '拾金不昧', minAge: 6, maxAge: 15 },
    { t: '你第一次坐上火车，趴在窗户上看了一路。', fx: { int: 0.3, cha: 0.3 }, minAge: 3, maxAge: 14 },
    { t: '你被选为班干部，第一次体会到“管人”的滋味。', fx: { eq: 0.8, cha: 0.4 }, honor: '班干部', minAge: 7, maxAge: 15 },
    { t: '爷爷去世了，你第一次明白“死亡”这个词。', fx: { mor: 0.8, eq: 0.6 }, minAge: 4, maxAge: 15, id: 'grandpa_death', once: true },
    { t: '你在学校被高年级学生堵住要钱，你跑了。', fx: { con: 0.5, eq: 0.4 }, minAge: 8, maxAge: 15 },
    { t: '你写的一篇作文被贴在教室后面的墙上。', fx: { int: 0.7, cha: 0.3 }, honor: '作文上墙', minAge: 8, maxAge: 15 },
    { t: '你攒了半年的零花钱，买了一本想要很久的书。', fx: { int: 0.6, mor: 0.3 }, minAge: 8, maxAge: 15 }
  ];

  /* 孤儿院专属事件 */
  G.ORPHAN_EVENTS = [
    { t: '有人来院里领养孩子，你站在最后一排，没有被选中。', fx: { eq: 1, mor: 0.5, luck: -1 }, minAge: 3, maxAge: 12 },
    { t: '院长妈妈给你织了件毛衣，你穿了三年。', fx: { mor: 1, hp: 2 }, minAge: 2, maxAge: 12 },
    { t: '你把自己的馒头分给了新来的小弟弟。', fx: { mor: 1.2, rep: 2 }, minAge: 5, maxAge: 14 },
    { t: '你偷偷跑出去看别人家的年夜饭，被找了回来。', fx: { eq: 0.8, mor: 0.3 }, minAge: 4, maxAge: 13 }
  ];

  /* 单亲家庭专属事件 */
  G.SINGLE_EVENTS = [
    { t: '母亲一个人打两份工，你在她回来前把饭做好了。', fx: { con: 0.8, mor: 0.8 }, minAge: 8, maxAge: 15 },
    { t: '同学问起你爸爸，你说“他在外地”，然后走开了。', fx: { eq: 1, cha: -0.3 }, minAge: 6, maxAge: 15 },
    { t: '父母在电话里吵架，你捂着耳朵写作业。', fx: { eq: 0.6, mor: 0.3 }, minAge: 6, maxAge: 15 }
  ];

  /* 家庭阶层 -> 父母职业 */
  G.pickParentJob = function (cls, which) {
    var list = which === 'father' ? cls.fatherJob : cls.motherJob;
    return list[Math.floor(Math.random() * list.length)];
  };

  /* ---------------- 姓名头像生成（确定性：同名同头像，换名换头像） ---------------- */
  /* 由姓名的 Unicode 码点计算哈希，决定底色渐变、纹样类型与点缀布局，中央为姓氏（或首字） */
  function xmlEsc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  G.avatar = function (name) {
    var str = String(name || '无名');
    var h = 7, i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      h = (h * 131 + c + i * 17) % 2147483639;
    }
    var moving = h % 2147483647 || 1;
    function next() { moving = (moving * 48271 + 11) % 2147483647; return moving; }

    var hue1 = 30 + Math.floor(next() % 16);
    var hue2 = hue1 + 4 + Math.floor(next() % 10);
    var sat1 = 24 + Math.floor(next() % 12), sat2 = 28 + Math.floor(next() % 12);
    var light1 = 68 + Math.floor(next() % 10), light2 = 47 + Math.floor(next() % 8);
    var variant = Math.floor(next() % 4);
    var ch = str.charAt(0) || '生';
    var ch2 = str.length > 1 ? str.charAt(str.length - 1) : '';

    var g1 = 'hsl(' + hue1 + ',' + sat1 + '%,' + light1 + '%)';
    var g2 = 'hsl(' + hue2 + ',' + sat2 + '%,' + light2 + '%)';
    var soft = 'hsla(' + hue1 + ',48%,94%,0.55)';

    var deco = '';
    if (variant === 0) {
      /* 圆月 + 山峦 */
      deco = '<circle cx="86" cy="30" r="17" fill="' + soft + '"/>' +
        '<path d="M0 96 L26 66 L48 84 L72 54 L98 82 L120 64 L120 120 L0 120 Z" fill="rgba(0,0,0,0.12)"/>' +
        '<path d="M0 108 L32 84 L58 100 L88 78 L120 98 L120 120 L0 120 Z" fill="rgba(0,0,0,0.14)"/>';
    } else if (variant === 1) {
      /* 云纹 + 波纹 */
      deco = '<circle cx="24" cy="26" r="22" fill="' + soft + '" opacity=".55"/>' +
        '<circle cx="100" cy="94" r="30" fill="rgba(255, 255, 255, 0.1)"/>' +
        '<path d="M0 92 Q15 82 30 92 T60 92 T90 92 T120 92 L120 120 L0 120 Z" fill="rgba(0,0,0,0.13)"/>' +
        '<path d="M0 104 Q15 94 30 104 T60 104 T90 104 T120 104 L120 120 L0 120 Z" fill="rgba(0,0,0,0.12)"/>';
    } else if (variant === 2) {
      /* 方格印纹 */
      deco = '<rect x="74" y="14" width="30" height="30" rx="6" fill="' + soft + '" opacity=".7" transform="rotate(12 89 29)"/>' +
        '<rect x="8" y="78" width="26" height="26" rx="5" fill="rgba(0,0,0,0.10)" transform="rotate(-10 21 91)"/>' +
        '<rect x="84" y="82" width="12" height="12" rx="3" fill="rgba(255, 255, 255, 0.2)"/>';
    } else {
      /* 星点 + 光晕 */
      deco = '<circle cx="20" cy="22" r="4" fill="rgba(255, 255, 255, 0.55)"/>' +
        '<circle cx="98" cy="24" r="3" fill="rgba(255, 255, 255, 0.45)"/>' +
        '<circle cx="104" cy="88" r="20" fill="' + soft + '" opacity=".6"/>' +
        '<path d="M0 100 Q30 82 60 100 T120 98 L120 120 L0 120 Z" fill="rgba(0,0,0,0.13)"/>';
    }

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
      '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + g1 + '"/><stop offset="1" stop-color="' + g2 + '"/></linearGradient></defs>' +
      '<rect width="120" height="120" rx="26" fill="url(#bg)"/>' +
      deco +
      '<rect x="2" y="2" width="116" height="116" rx="24" fill="none" stroke="rgba(255, 255, 255, 0.28)" stroke-width="2"/>' +
      '<text x="60" y="76" text-anchor="middle" font-family="Noto Serif SC, Songti SC, SimSun, serif" font-size="56" font-weight="700" fill="#fff8ea" opacity=".96">' + xmlEsc(ch) + '</text>' +
      (ch2 ? '<text x="104" y="106" text-anchor="middle" font-family="Noto Serif SC, Songti SC, serif" font-size="16" fill="rgba(255, 255, 255, 0.72)">' + xmlEsc(ch2) + '</text>' : '') +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  /* ================= 党派与政治势力 ================= */
  G.PARTIES = [
    { k: 'ccp', n: '中国共产党', short: '中共', power: 68, color: '#b33a2b' },
    { k: 'mge', n: '中国国民党革命委员会', short: '民革', power: 5, color: '#3b6ea5' },
    { k: 'mml', n: '中国民主同盟', short: '民盟', power: 7, color: '#4b7f52' },
    { k: 'mjd', n: '中国民主建国会', short: '民建', power: 6, color: '#8a6d3b' },
    { k: 'mj', n: '中国民主促进会', short: '民进', power: 5, color: '#7a5aa6' },
    { k: 'ngd', n: '中国农工民主党', short: '农工党', power: 4, color: '#2f8f8f' },
    { k: 'zg', n: '中国致公党', short: '致公党', power: 2, color: '#c26b2b' },
    { k: 'jss', n: '九三学社', short: '九三学社', power: 3, color: '#5b6b8c' },
    { k: 'tm', n: '台湾民主自治同盟', short: '台盟', power: 1, color: '#a05a7a' }
  ];
  G.partyByKey = function (k) {
    for (var i = 0; i < G.PARTIES.length; i++) if (G.PARTIES[i].k === k) return G.PARTIES[i];
    return null;
  };

  /* 子女天赋与培养 */
  G.CHILD_TALENTS = [
    { k: 'academic', n: '学术', desc: '记忆力与钻研能力强，适合读书深造' },
    { k: 'tech', n: '技术', desc: '动手能力与逻辑思维突出' },
    { k: 'art', n: '艺术', desc: '审美与感受力出众，适合文艺方向' },
    { k: 'sport', n: '体育', desc: '体格出众、意志坚韧' },
    { k: 'business', n: '商业', desc: '对数字与人情敏感，有经商头脑' },
    { k: 'leader', n: '领导', desc: '组织协调与表达能力突出' }
  ];
  G.childTalent = function (k) {
    for (var i = 0; i < G.CHILD_TALENTS.length; i++) if (G.CHILD_TALENTS[i].k === k) return G.CHILD_TALENTS[i];
    return G.CHILD_TALENTS[0];
  };
  G.CHILD_TRAIN = [
    { k: 'academic', n: '学科辅导班', d: '系统补习语数外，提升学术能力', cost: 8000, talent: 'academic', boost: 10, score: 4, rel: 1 },
    { k: 'art', n: '艺术兴趣班', d: '音乐/绘画/舞蹈启蒙', cost: 6000, talent: 'art', boost: 10, score: 3, rel: 2 },
    { k: 'sport', n: '体育训练营', d: '体能训练与团队运动', cost: 5000, talent: 'sport', boost: 10, score: 3, rel: 1 },
    { k: 'tech', n: '编程/机器人课', d: '培养逻辑与动手能力', cost: 9000, talent: 'tech', boost: 10, score: 4, rel: 1 },
    { k: 'leader', n: '演讲与主持班', d: '锻炼表达与组织能力', cost: 5000, talent: 'leader', boost: 9, score: 3, rel: 2 },
    { k: 'company', n: '陪伴与谈心', d: '不花钱，但需要你花时间', cost: 0, talent: '', boost: 0, score: 2, rel: 10 }
  ];

  /* 公务员系统分类（用于晋升时选择是否调入别的系统） */
  G.CIVIL_SYSTEMS = [
    { k: 'party', n: '党委系统', desc: '党委办公室、组织部、宣传部、纪委等' },
    { k: 'gov', n: '政府系统', desc: '政府办公厅、发改、财政、教育等' },
    { k: 'npc', n: '人大系统', desc: '人大常委会办公厅及各工作委员会' },
    { k: 'cppcc', n: '政协系统', desc: '政协办公厅及专门委员会' },
    { k: 'court', n: '法院系统', desc: '各级人民法院（需法律职业资格证）', cert: '法律职业资格证' },
    { k: 'proc', n: '检察院系统', desc: '各级人民检察院（需法律职业资格证）', cert: '法律职业资格证' },
    { k: 'democratic', n: '民主党派机关', desc: '各民主党派市/省/中央机关' },
    { k: 'fed', n: '工商联机关', desc: '各级工商联机关' }
  ];
  G.civilSystemName = function (k) {
    for (var i = 0; i < G.CIVIL_SYSTEMS.length; i++) if (G.CIVIL_SYSTEMS[i] && G.CIVIL_SYSTEMS[i].k === k) return G.CIVIL_SYSTEMS[i].n;
    return '政府系统';
  };

  /* 军队发展路径（细分） */
  G.MIL_TRACKS = [
    { k: 'cmd', n: '指挥管理', desc: '排长→连长→营长→团/旅长→师长→军长主官线，晋升考核优势最大', posts: '排长/连长/营长/团长/旅长/师长/军长' },
    { k: 'tech', n: '技术保障', desc: '技术员→工程师→高级工程师→总工程师，专业技术军官/军士，岗位津贴+8%', posts: '技术员/工程师/总工程师' },
    { k: 'pol', n: '政治工作', desc: '指导员→教导员→政委，荣誉与转业安置优势，党内身份同步', posts: '指导员/教导员/政委' },
    { k: 'log', n: '后勤保障', desc: '助理员→处长→保障部长，联勤保障线，压力较小、转业对口机关后勤', posts: '助理员/处长/保障部长' },
    { k: 'insp', n: '纪检监察', desc: '纪检干事→纪委书记，纪律与廉政属性提升，晋升考察加分', posts: '纪检干事/纪委书记' }
  ];
  G.milTrackName = function (k) {
    for (var i = 0; i < G.MIL_TRACKS.length; i++) if (G.MIL_TRACKS[i].k === k) return G.MIL_TRACKS[i].n;
    return '指挥管理';
  };
})();
