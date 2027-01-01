/* ==========================================================
   事件库
   fx 支持：int con cha eq mor rep corr hp stress money credit
           flag（置标记） honor（荣誉） log（追加日志） rel（与配偶关系）
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});
  G.EVENTS = [];
  function E(o) { G.EVENTS.push(o); }

  /* ---------------- 校园 ---------------- */
  E({
    id: 'hs_rank', cat: 'school', minAge: 16, maxAge: 18, weight: 8,
    cond: function (s) { return s.edu.stage === 'high'; },
    title: '月考排名',
    text: '月考成绩出来了，你排在班里第 {rank} 名。班主任把你叫到办公室，问你“想不想冲一冲重点班”。',
    opts: [
      { t: '拼一把，进重点班', d: '压力大，但资源好', fx: { int: 2, stress: 12, credit: 2 }, res: '你进了重点班，身边的同学一个比一个拼。' },
      { t: '留在普通班稳住', d: '保持节奏，心态平稳', fx: { int: 0.8, stress: -4 }, res: '你留在普通班，成了班里的前几名。' },
      { t: '摆烂，反正考不上', d: '及时行乐', fx: { int: -2, stress: -8, mor: -1, credit: -2 }, res: '你开始逃晚自习，成绩一路下滑。' }
    ]
  });
  E({
    id: 'hs_love', cat: 'school', minAge: 16, maxAge: 18, weight: 7,
    cond: function (s) { return s.edu.stage === 'high' && !s.flags.hsLove; },
    title: '早恋',
    text: '同桌在纸条上写“放学一起走吗”，你心跳得厉害。',
    opts: [
      { t: '答应，偷偷谈恋爱', d: '青春只有一次', fx: { cha: 2, eq: 2, int: -1, stress: -3, flag: { hsLove: true } }, res: '你们一起走过了整个高三的黄昏，成绩有点下滑，但你不后悔。' },
      { t: '拒绝，专心学习', d: '高考更重要', fx: { int: 1.5, mor: 1, credit: 1 }, res: '你把纸条折好放进抽屉，埋头做题。' },
      { t: '暧昧着，不表态', d: '既想要又怕影响', fx: { eq: 1, stress: 5 }, res: '你们保持着说不清的距离，谁也没捅破。' }
    ]
  });
  E({
    id: 'col_parttime', cat: 'school', minAge: 18, maxAge: 22, weight: 9,
    cond: function (s) { return s.edu.stage === 'college'; },
    title: '兼职机会',
    text: '学长介绍了个兼职：周末去培训机构发传单，一天 150 元。',
    opts: [
      { t: '去，赚点生活费', d: '钱 + 社会经验', fx: { money: 1200, eq: 1, con: 0.5, credit: -1 }, res: '你晒黑了一圈，也第一次靠自己赚到钱。' },
      { t: '不去，时间用来学习', d: '学分 +', fx: { credit: 2, int: 0.8 }, res: '你把周末泡在图书馆，期末成绩很漂亮。' }
    ]
  });
  E({
    id: 'col_club', cat: 'school', minAge: 18, maxAge: 21, weight: 6,
    cond: function (s) { return s.edu.stage === 'college' && !s.flags.club; },
    title: '社团招新',
    text: '百团大战，学生会在招新，舞台上有人弹吉他，有人发传单。',
    opts: [
      { t: '加入学生会', d: '锻炼组织能力', fx: { eq: 2, cha: 1.5, flag: { club: '学生会' } }, res: '你成了学生会干事，学会了写通知、跑流程、拉赞助。' },
      { t: '加入专业社团', d: '提升专业能力', fx: { int: 1.5, credit: 1, flag: { club: '专业社团' } }, res: '你加入了专业社团，跟着学长做项目。' },
      { t: '不参加，打游戏', d: '快乐就完事了', fx: { stress: -6, int: -0.5, flag: { club: '无' } }, res: '你在宿舍打了一个学期的游戏。' }
    ]
  });
  E({
    id: 'col_scholarship', cat: 'school', minAge: 18, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.stage === 'college'; },
    title: '奖学金评定',
    text: '国家奖学金开始评定，你的绩点排在专业前列，但名额只有一个。',
    opts: [
      { t: '认真准备答辩', d: '有机会拿 8000 元', fx: { money: 8000, rep: 3, honor: '国家奖学金', stress: 6 }, res: '你拿到了国家奖学金，家里人把证书拍了照发到家族群。' },
      { t: '让给更需要的同学', d: '赢得口碑', fx: { mor: 3, rep: 2, eq: 1 }, res: '你把名额让了出去，辅导员记住了你。' }
    ]
  });
  E({
    id: 'col_fail', cat: 'school', minAge: 18, maxAge: 23, weight: 6,
    cond: function (s) { return s.edu.stage === 'college' && s.edu.failCount > 0; },
    title: '挂科补考',
    text: '你有一门课挂了，补考通知贴在公告栏，补考费 80 元。',
    opts: [
      { t: '认真复习补考', d: '花钱花时间', fx: { money: -80, int: 1, stress: 8, credit: 1 }, res: '补考通过了，你松了一口气。' },
      { t: '找老师求情', d: '看情商', fx: { eq: 1, stress: 4 }, res: '老师说“下不为例”，给你划了重点。' },
      { t: '放弃，等重修', d: '拖到明年', fx: { stress: -3, credit: -2, money: -300 }, res: '你交了重修费，这门课拖到了下一年。' }
    ]
  });
  E({
    id: 'col_lab', cat: 'school', minAge: 19, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.stage === 'college' && /工学|理学|医学|农学/.test(s.edu.majorCat || ''); },
    title: '实验室搬砖',
    text: '导师问你愿不愿意进实验室，做课题、发论文，但没有额外补助。',
    opts: [
      { t: '进实验室', d: '科研能力+，时间-', fx: { int: 2, credit: 2, stress: 10, rep: 2 }, res: '你在实验室熬到凌晨，第一次跑出了像样的数据。' },
      { t: '婉拒，专注实习', d: '为就业做准备', fx: { eq: 1, credit: 1 }, res: '你去了企业实习，提前了解了行业。' }
    ]
  });

  /* ---------------- 专业相关 ---------------- */
  E({
    id: 'med_intern', cat: 'school', minAge: 20, maxAge: 24, weight: 8,
    cond: function (s) { return /医学/.test(s.edu.majorCat || '') && s.edu.stage === 'college'; },
    title: '临床见习',
    text: '第一次进病房，带教老师让你给病人量血压，你手有点抖。',
    opts: [
      { t: '硬着头皮上', d: '实操经验', fx: { int: 1, con: 1, eq: 1, credit: 1 }, res: '你完成了人生第一次操作，病人笑着说“小伙子手挺稳”。' },
      { t: '先观察，多问', d: '打牢基础', fx: { int: 1.5, credit: 1 }, res: '你把每个步骤都记在本子上，带教老师很满意。' }
    ]
  });
  E({
    id: 'law_moot', cat: 'school', minAge: 19, maxAge: 22, weight: 8,
    cond: function (s) { return s.edu.majorCat === '法学' && s.edu.stage === 'college'; },
    title: '模拟法庭',
    text: '学院组织模拟法庭，你被分配做辩护人，对手是年级第一名。',
    opts: [
      { t: '通宵准备辩护词', d: '硬碰硬', fx: { int: 2, eq: 1, stress: 10, credit: 2, honor: '模拟法庭最佳辩手' }, res: '你把对方问得说不出话，拿了最佳辩手。' },
      { t: '稳扎稳打，不失误', d: '求稳', fx: { int: 1, credit: 1 }, res: '你表现中规中矩，老师给了不错的评价。' }
    ]
  });
  E({
    id: 'edu_trial', cat: 'school', minAge: 19, maxAge: 22, weight: 8,
    cond: function (s) { return s.edu.majorCat === '教育学' && s.edu.stage === 'college'; },
    title: '支教试讲',
    text: '学院组织去乡村小学支教，你要给三年级讲一堂课。',
    opts: [
      { t: '认真备课，做教具', d: '教学能力+', fx: { eq: 2, cha: 1, credit: 2, mor: 2, honor: '优秀支教志愿者' }, res: '孩子们下课时围着你喊“老师别走”。' },
      { t: '按教案念一遍', d: '完成任务', fx: { credit: 1 }, res: '课讲完了，效果一般。' }
    ]
  });
  E({
    id: 'it_hackathon', cat: 'school', minAge: 19, maxAge: 22, weight: 8,
    cond: function (s) { return /工学/.test(s.edu.majorCat || '') && s.edu.stage === 'college'; },
    title: '黑客马拉松',
    text: '48 小时编程马拉松，奖金 2 万，队友已经组好了，还差一个人。',
    opts: [
      { t: '通宵肝代码', d: '技术+，身体-', fx: { int: 2, credit: 2, hp: -4, stress: 14, money: 5000 }, res: '你们队拿了三等奖，奖金分到手五千。' },
      { t: '不参加，准备考研', d: '专注学业', fx: { int: 1.5, credit: 1 }, res: '你把时间用在了书本上。' }
    ]
  });
  E({
    id: 'art_show', cat: 'school', minAge: 19, maxAge: 23, weight: 7,
    cond: function (s) { return s.edu.majorCat === '艺术学' && s.edu.stage === 'college'; },
    title: '毕业作品展',
    text: '学院毕业展要选作品上墙，你的作品被老师评价“有想法但不成熟”。',
    opts: [
      { t: '推翻重做', d: '熬一周', fx: { cha: 2, int: 1, stress: 12, honor: '毕业展优秀作品' }, res: '你的新作品被挂在展厅正中央。' },
      { t: '按老师意见修改', d: '稳妥', fx: { credit: 1, cha: 0.5 }, res: '作品顺利入选，反响平平。' }
    ]
  });

  E({
    id: 'math_model', cat: 'school', minAge: 19, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.majorCat === '理学' && s.edu.stage === 'college'; },
    title: '数学建模竞赛',
    text: '全国大学生数学建模竞赛开始报名，三天三夜，队友还差一个。',
    opts: [
      { t: '组队参赛', d: '熬三天，冲奖项', fx: { int: 2.5, credit: 2, stress: 14, hp: -3, honor: '数学建模竞赛省二等奖' }, res: '你们拿了省二等奖，论文被老师当范例讲了一学期。' },
      { t: '不参加', d: '按部就班', fx: { int: 1 }, res: '你把时间用在专业课复习上。' }
    ]
  });
  E({
    id: 'agri_field', cat: 'school', minAge: 19, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.majorCat === '农学' && s.edu.stage === 'college'; },
    title: '下乡测土',
    text: '老师带你们去乡下做土壤采样，烈日下要走十几里地。',
    opts: [
      { t: '认真采样，写进报告', d: '专业能力+', fx: { int: 1.5, con: 1, credit: 2, hp: -3 }, res: '你的采样数据被老师用进了课题，还挂了你名字。' },
      { t: '躲在树荫下', d: '偷个懒', fx: { con: -0.5, credit: 0 }, res: '你躲了一下午，报告里没什么东西可写。' }
    ]
  });
  E({
    id: 'biz_plan', cat: 'school', minAge: 19, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.majorCat === '管理学' || s.edu.majorCat === '经济学'; },
    title: '创业计划大赛',
    text: '学院举办创业计划大赛，一等奖奖金两万，还能进孵化器。',
    opts: [
      { t: '认真做 BP 参赛', d: '商业能力+', fx: { eq: 2, cha: 1, credit: 2, stress: 8, money: 3000 }, res: '你们的路演拿了二等奖，有投资人加了你的微信。' },
      { t: '只当观众', d: '看看别人怎么做', fx: { int: 0.8, eq: 0.5 }, res: '你坐在台下，把别人的 PPT 拍了个遍。' }
    ]
  });
  E({
    id: 'lang_interpret', cat: 'school', minAge: 19, maxAge: 22, weight: 7,
    cond: function (s) { return s.edu.majorCat === '文学' && /语|翻译/.test(s.edu.major || ''); },
    title: '陪同翻译',
    text: '老师问你愿不愿意给一个外企考察团做随行翻译，一天 500。',
    opts: [
      { t: '接下这份活', d: '实战口语', fx: { eq: 1.5, cha: 1, int: 1, money: 1500, stress: 6 }, res: '你紧张得手心出汗，但对方夸你“very professional”。' },
      { t: '怕出错，推掉', d: '稳妥', fx: { int: 0.5 }, res: '你推掉了，后来听说同学去了，还拿到了实习机会。' }
    ]
  });
  E({
    id: 'sport_injury', cat: 'school', minAge: 18, maxAge: 24, weight: 6,
    cond: function (s) { return /体育/.test(s.edu.major || '') || /运动员/.test(s.job ? s.job.name : ''); },
    title: '训练受伤',
    text: '一次起跳落地时膝盖一软，疼得站不起来。队医说可能是半月板损伤。',
    opts: [
      { t: '手术，积极康复', d: '花钱保职业生涯', fx: { money: -30000, hp: -8, con: -2, stress: 12 }, res: '手术很成功，但医生说以后要小心。' },
      { t: '打封闭，继续练', d: '赌一把', fx: { con: -4, hp: -12, rep: 2 }, res: '你带伤上场，成绩不错，但膝盖从此落下了毛病。' }
    ]
  });
  E({
    id: 'art_competition', cat: 'school', minAge: 18, maxAge: 24, weight: 6,
    cond: function (s) { return s.edu.majorCat === '艺术学'; },
    title: '省青年美展',
    text: '省青年美术作品展征稿，入选就能进省美协的视野。',
    opts: [
      { t: '投稿参赛', d: '花一个月创作', fx: { cha: 1.5, credit: 1, stress: 8, honor: '省青年美展入选' }, res: '你的作品入选了展览，挂在展厅第三面墙上。' },
      { t: '不投了', d: '没把握', fx: {}, res: '你把画收进了柜子。' }
    ]
  });

  /* ---------------- 求职 / 职场 ---------------- */
  E({
    id: 'job_overtime', cat: 'work', minAge: 22, maxAge: 50, weight: 12,
    cond: function (s) { return s.job && s.job.cat === 'enterprise'; },
    title: '无休止的加班',
    text: '项目上线在即，领导在群里@所有人：“今晚通宵，明早九点汇报。”',
    opts: [
      { t: '咬牙加班', d: '绩效+，健康-', fx: { hp: -5, stress: 12, rep: 2, money: 1500, flag: { workaholic: true } }, res: '你连续加了三天班，项目按时上线，领导在群里表扬了你。' },
      { t: '准点下班', d: '身体重要', fx: { stress: -8, rep: -1, hp: 2 }, res: '你关电脑走了，第二天被领导叫去谈话。' },
      { t: '装病请假', d: '两头不讨好', fx: { stress: -4, rep: -2, corr: 1 }, res: '你请了假，同事在背后议论。' }
    ]
  });
  E({
    id: 'job_headhunt', cat: 'work', minAge: 25, maxAge: 45, weight: 8,
    cond: function (s) { return s.job && (s.job.cat === 'enterprise'); },
    title: '猎头电话',
    text: '猎头打来电话：同行业另一家公司，薪资涨 40%，但要背更重的 KPI。',
    opts: [
      { t: '跳槽', d: '涨薪 40%，风险自担', fx: { money: 20000, stress: 10, rep: 1, flag: { jobHopper: true } }, res: '你跳了槽，工资涨了，但新公司水土不服。' },
      { t: '留下，谈涨薪', d: '稳中求进', fx: { money: 6000, eq: 1, rep: 1 }, res: '你拿着 offer 去谈，公司给你加了 15%。' },
      { t: '拒绝，安稳最重要', d: '不动', fx: { stress: -3 }, res: '你婉拒了猎头，继续做手头的事。' }
    ]
  });
  E({
    id: 'job_35', cat: 'work', minAge: 33, maxAge: 40, weight: 9,
    cond: function (s) { return s.job && s.job.cat === 'enterprise' && /程序员|算法|产品|设计|市场/.test(s.job.name); },
    title: '三十五岁',
    text: '公司开始“优化”，你发现新来的同事比你小十岁，工资只有你的一半。',
    opts: [
      { t: '转管理岗', d: '带团队', fx: { eq: 2, stress: 10, rep: 2 }, res: '你开始带团队，从写代码变成开会与汇报。' },
      { t: '死磕技术，做到不可替代', d: '技术深耕', fx: { int: 3, stress: 8, rep: 2 }, res: '你成了团队里最懂底层的那个人。' },
      { t: '准备考公/考编', d: '求稳定', fx: { int: 1, stress: 6, flag: { wantStable: true } }, res: '你开始在下班后刷行测题。' }
    ]
  });
  E({
    id: 'work_embezzle', cat: 'corruption', minAge: 24, maxAge: 58, weight: 6,
    cond: function (s) { return s.job && (s.job.cat === 'gov' || s.job.cat === 'enterprise' || s.job.cat === 'public'); },
    title: '一笔“辛苦费”',
    text: '合作方塞给你一个信封：“一点辛苦费，兄弟们都不容易。”信封很厚。',
    opts: [
      { t: '收下', d: '钱来得快，风险也大', fx: { money: 50000, corr: 18, mor: -3 }, res: '你把信封放进了抽屉，那一晚没睡好。' },
      { t: '退回', d: '守住底线', fx: { mor: 3, rep: 3, corr: -5 }, res: '你把信封推了回去，对方脸色变了变。' },
      { t: '上报纪委', d: '立场鲜明', fx: { mor: 5, rep: 6, corr: -8 }, res: '你把情况报给了纪检部门，被人说“不懂事”。' }
    ]
  });
  E({
    id: 'work_promote_compete', cat: 'work', minAge: 26, maxAge: 50, weight: 9,
    cond: function (s) { return s.job && s.job.cat !== 'free'; },
    title: '竞聘上岗',
    text: '部门副职空缺，你和老张是唯二人选。老张资历比你老，你业绩比他好。',
    opts: [
      { t: '凭业绩硬刚', d: '看实力', fx: { rep: 3, stress: 8, eq: -0.5 }, res: '你把三年的业绩做成了汇报材料，讲得台下频频点头。' },
      { t: '找领导走动走动', d: '人情社会', fx: { eq: 2, corr: 4, money: -8000, rep: 1 }, res: '你请领导吃了顿饭，席间没提竞聘的事。' },
      { t: '主动让贤', d: '结个善缘', fx: { mor: 2, eq: 1, rep: -1 }, res: '你退出了竞聘，老张拍着你的肩说“以后有事找我”。' }
    ]
  });

  /* ---------------- 体制内 ---------------- */
  E({
    id: 'gov_meeting', cat: 'gov', minAge: 23, maxAge: 58, weight: 10,
    cond: function (s) { return s.job && s.job.cat === 'gov'; },
    title: '材料写到凌晨',
    text: '领导明天要在大会上讲话，材料改到第七稿，他说“再琢磨琢磨”。',
    opts: [
      { t: '继续改，改到领导满意', d: '熬身体换印象', fx: { hp: -3, stress: 10, rep: 3, eq: 1 }, res: '第八稿通过了，领导在大会上用了你的原话。' },
      { t: '按自己理解定稿', d: '有主见', fx: { rep: 1, stress: 4, eq: 0.5 }, res: '领导看了半天，说“也行”。' },
      { t: '糊弄交差', d: '省事', fx: { rep: -2, stress: -4, corr: 2 }, res: '会上领导念错了一个数据，回来后把你叫去批评了一顿。' }
    ]
  });
  E({
    id: 'gov_transfer', cat: 'gov', minAge: 30, maxAge: 56, weight: 8,
    cond: function (s) { return s.job && s.job.cat === 'gov' && s.job.rankI >= 6; },
    title: '平级调任',
    text: '组织部门找你谈话：另一个单位缺人，职级不变，问你愿不愿意去。',
    opts: [
      { t: '服从安排', d: '积累多岗位经历', fx: { eq: 2, rep: 2, stress: 4, flag: { transferred: true } }, res: '你服从了组织安排，换了个单位重新开始。' },
      { t: '争取留在原单位', d: '熟悉的地方好办事', fx: { rep: -1, eq: 1 }, res: '你留了下来，但也有人说你“不求上进”。' }
    ]
  });
  E({
    id: 'gov_discipline', cat: 'corruption', minAge: 26, maxAge: 58, weight: 5,
    cond: function (s) { return s.job && s.job.cat === 'gov' && s.st.corr >= 45; },
    title: '纪委谈话',
    text: '纪委的同志请你“喝杯茶”，问起去年那笔工程款的去向。',
    opts: [
      { t: '如实交代，争取宽大', d: '主动说明问题', fx: { corr: -25, rep: -6, money: -60000, stress: 15, flag: { warned: true } }, res: '你退赔了违纪所得，受到党内警告处分。' },
      { t: '咬死不认', d: '赌一把', fx: { corr: 5, stress: 20 }, res: '你什么都没说，但从此每次开会都觉得有人在看你。' },
      { t: '找关系打听消息', d: '铤而走险', fx: { corr: 8, money: -30000, stress: 12 }, res: '你托人打听，反而留下了新的问题线索。' }
    ]
  });
  E({
    id: 'gov_flood', cat: 'gov', minAge: 24, maxAge: 55, weight: 7,
    cond: function (s) { return s.job && s.job.cat === 'gov'; },
    title: '防汛值守',
    text: '暴雨红色预警，单位通知全体人员上堤值守，你是今晚的带班干部。',
    opts: [
      { t: '带头守在一线', d: '危险但出成绩', fx: { rep: 5, con: 1, hp: -6, stress: 12, honor: '防汛先进个人' }, res: '你在堤上守了一夜，天亮时水退了，你被评为先进个人。' },
      { t: '安排下属去，自己留守', d: '稳妥', fx: { rep: 1, eq: 1 }, res: '你在指挥部盯了一夜电话，没出岔子。' },
      { t: '借口身体不适', d: '避事', fx: { rep: -4, hp: 2 }, res: '你请了假，第二天单位通报批评了几个人。' }
    ]
  });
  E({
    id: 'gov_petition', cat: 'gov', minAge: 24, maxAge: 55, weight: 7,
    cond: function (s) { return s.job && s.job.cat === 'gov'; },
    title: '群众上访',
    text: '十几个村民堵在门口，说征地补偿款没到位，情绪激动。',
    opts: [
      { t: '当面接待，逐条记录', d: '正面解决', fx: { eq: 2, rep: 4, stress: 8, mor: 2 }, res: '你陪他们聊了四个小时，承诺一周内答复。' },
      { t: '让信访部门处理', d: '按程序走', fx: { eq: 0.5, rep: 0.5 }, res: '事情按流程转办，村民不太满意。' },
      { t: '叫保安清场', d: '简单粗暴', fx: { rep: -5, mor: -3, corr: 2 }, res: '人被清走了，视频却在网上传开了。' }
    ]
  });

  /* ---------------- 军队 ---------------- */
  E({
    id: 'mil_drill', cat: 'work', minAge: 18, maxAge: 40, weight: 10,
    cond: function (s) { return s.job && s.job.cat === 'military'; },
    title: '野外拉练',
    text: '部队组织 50 公里负重拉练，你的脚底已经磨出了血泡。',
    opts: [
      { t: '咬牙走完全程', d: '意志+', fx: { con: 2, mor: 2, hp: -6, stress: 10, rep: 3 }, res: '你最后一个到达终点，班长说你“是块当兵的料”。' },
      { t: '申请上收容车', d: '保护身体', fx: { hp: -2, rep: -2, stress: 4 }, res: '你上了收容车，心里不是滋味。' }
    ]
  });
  E({
    id: 'mil_award', cat: 'work', minAge: 18, maxAge: 45, weight: 6,
    cond: function (s) { return s.job && s.job.cat === 'military'; },
    title: '比武竞赛',
    text: '军区组织军事比武，连队推荐你参加，训练强度翻倍。',
    opts: [
      { t: '报名，冲击名次', d: '荣誉与机会', fx: { con: 2, rep: 5, stress: 14, honor: '军事比武三等功', hp: -4 }, res: '你拿了第三名，荣立三等功。' },
      { t: '不参加，正常训练', d: '按部就班', fx: { con: 0.5, stress: -3 }, res: '你照常训练，没出彩也没出错。' }
    ]
  });

  /* ---------------- 婚恋家庭 ---------------- */
  E({
    id: 'marry_pressure', cat: 'family', minAge: 24, maxAge: 34, weight: 10,
    cond: function (s) { return !s.marriage; },
    title: '催婚',
    text: '过年回家，七大姑八大姨围着你：“有对象了吗？隔壁小王孩子都会走了。”',
    opts: [
      { t: '去相亲', d: '见见也好', fx: { eq: 1, stress: 3, flag: { blindDate: true } }, res: '你去见了三个相亲对象，其中一个聊得还不错。' },
      { t: '说“我有对象了”', d: '先糊弄过去', fx: { eq: 1, stress: -2 }, res: '你撒了个谎，过完年就没人再提了。' },
      { t: '当场翻脸', d: '撕破脸', fx: { stress: 5, mor: -1, eq: -1 }, res: '饭桌上一片沉默，家里人偷偷抹眼泪。' }
    ]
  });
  E({
    id: 'marry_daily', cat: 'family', minAge: 22, maxAge: 70, weight: 9,
    cond: function (s) { return !!s.marriage; },
    title: '家里的争吵',
    text: '因为一件小事，你们又吵了起来。对方说：“你根本不在乎这个家。”',
    opts: [
      { t: '先低头认错', d: '家和万事兴', fx: { rel: 8, stress: -4, eq: 1 }, res: '你先服了软，气氛缓和下来，对方做了你爱吃的菜。' },
      { t: '讲道理到底', d: '争个对错', fx: { rel: -6, stress: 8 }, res: '你们各说各的，最后谁也没说服谁。' },
      { t: '摔门出去', d: '冷处理', fx: { rel: -12, stress: 6, money: -500 }, res: '你在楼下坐到半夜，回家时灯还亮着。' }
    ]
  });
  E({
    id: 'child_edu', cat: 'family', minAge: 30, maxAge: 55, weight: 9,
    cond: function (s) { return s.children && s.children.length > 0; },
    title: '孩子的成绩',
    text: '孩子期中考试数学只考了 62 分，老师说“基础不牢”。',
    opts: [
      { t: '报补习班', d: '花钱提分', fx: { money: -12000, stress: 5, mor: 2 }, res: '孩子每周上两次补习班，成绩慢慢上来了，但话变少了。' },
      { t: '自己辅导', d: '陪伴', fx: { stress: 3, eq: 1, mor: 2 }, res: '你每天晚上陪孩子做题，父子/母子关系近了很多。' },
      { t: '顺其自然', d: '快乐教育', fx: { mor: -1 }, res: '你说“尽力就好”，孩子笑了。' }
    ]
  });
  E({
    id: 'parent_ill', cat: 'family', minAge: 28, maxAge: 60, weight: 7,
    cond: function (s) { return s.age >= 28 && !!(s.fam && s.fam.father && s.fam.father.alive); },
    title: '父母住院',
    text: '半夜接到电话：父亲突发脑梗，已送进抢救室。',
    opts: [
      { t: '立刻赶回去，全力治疗', d: '花钱花时间', fx: { money: -60000, stress: 20, mor: 4 }, res: '你在医院陪了半个月，父亲脱离了危险，但留下了后遗症。' },
      { t: '先转钱，安排护工', d: '工作走不开', fx: { money: -40000, stress: 12, mor: 1 }, res: '你转了钱，请了护工，电话里母亲说“你忙你的”。' },
      { t: '让兄弟姐妹处理', d: '能推就推', fx: { mor: -4, rep: -2, stress: 6 }, res: '亲戚在背后说你“不孝”。' }
    ]
  });
  E({
    id: 'divorce', cat: 'family', minAge: 24, maxAge: 65, weight: 4,
    cond: function (s) { return s.marriage && s.marriage.rel <= 25; },
    title: '离婚',
    text: '对方把离婚协议书放在桌上：“我们这样下去没意思了。”',
    opts: [
      { t: '签字，好聚好散', d: '财产对半分', fx: { flag: { divorce: true } }, res: '你们去民政局办了手续，房子卖了，钱对半分。' },
      { t: '为了孩子再试试', d: '修复关系', fx: { rel: 15, stress: 10, mor: 2 }, res: '你们去做了婚姻咨询，关系缓和了一些。' }
    ]
  });

  /* ---------------- 健康 ---------------- */
  E({
    id: 'health_check', cat: 'health', minAge: 30, maxAge: 75, weight: 8,
    cond: function () { return true; },
    title: '体检报告',
    text: '体检报告出来了，几项指标标红，医生建议“少熬夜、少喝酒”。',
    opts: [
      { t: '开始锻炼、戒酒', d: '健康+', fx: { hp: 8, con: 1.5, stress: -5, money: -2000 }, res: '你办了健身卡，坚持了三个月，体重掉了八斤。' },
      { t: '该吃吃该喝喝', d: '及时行乐', fx: { hp: -6, stress: -3 }, res: '你把报告塞进抽屉，晚上照旧喝了两瓶啤酒。' }
    ]
  });
  E({
    id: 'health_stay_up', cat: 'health', minAge: 22, maxAge: 50, weight: 10,
    cond: function () { return true; },
    title: '熬夜',
    text: '凌晨两点，你还在刷手机。明天还要早起。',
    opts: [
      { t: '放下手机睡觉', d: '健康+', fx: { hp: 3, stress: -3 }, res: '你睡了七个小时，第二天精神不错。' },
      { t: '再刷十分钟', d: '结果刷到四点', fx: { hp: -4, stress: 5, int: -0.5 }, res: '你刷到天亮，第二天顶着黑眼圈上班。' }
    ]
  });

  /* ---------------- 社会随机 ---------------- */
  E({
    id: 'soc_help', cat: 'social', minAge: 16, maxAge: 80, weight: 9,
    cond: function () { return true; },
    title: '路边有人摔倒',
    text: '一位老人在路边摔倒，周围人都在观望，有人在拍视频。',
    opts: [
      { t: '上前扶起并打 120', d: '有风险也有善意', fx: { mor: 3, rep: 4, eq: 1 }, res: '老人家属赶来后连声道谢，还给你送了锦旗。' },
      { t: '先拍视频留证再扶', d: '保护自己', fx: { mor: 2, rep: 2, int: 0.5 }, res: '你一边录像一边扶人，事后有人说你“精明”。' },
      { t: '绕开走', d: '多一事不如少一事', fx: { mor: -2, rep: -1 }, res: '你走开了，晚上刷到那条视频，心里有点堵。' }
    ]
  });
  E({
    id: 'soc_lottery', cat: 'social', minAge: 18, maxAge: 80, weight: 3,
    cond: function () { return true; },
    title: '一张彩票',
    text: '你随手买了一张彩票，开奖那天你反复核对号码。',
    opts: [
      { t: '刮开看看', d: '碰运气', fx: {}, res: '你刮开涂层，中了 200 元，笑着请同事喝了奶茶。' }
    ]
  });
  E({
    id: 'soc_scam', cat: 'social', minAge: 20, maxAge: 80, weight: 7,
    cond: function () { return true; },
    title: '诈骗电话',
    text: '一个陌生电话说你“涉嫌洗钱”，要你把钱转到“安全账户”。',
    opts: [
      { t: '直接挂断', d: '不上当', fx: { int: 1, rep: 1 }, res: '你挂了电话，顺手举报了号码。' },
      { t: '跟对方周旋', d: '套话', fx: { eq: 1.5, int: 0.5 }, res: '你假装配合，把对方气得挂了电话。' },
      { t: '半信半疑转了钱', d: '损失惨重', fx: { money: -30000, stress: 15, int: -1 }, res: '钱转出去就再也没回来，你去派出所报了案。' }
    ]
  });
  E({
    id: 'soc_invest', cat: 'social', minAge: 25, maxAge: 65, weight: 8,
    cond: function (s) { return s.st.money > 50000; },
    title: '投资机会',
    text: '朋友说有个“稳赚不赔”的项目，年化 20%，问你要不要投。',
    opts: [
      { t: '投一笔试试', d: '高风险', fx: { money: -50000, stress: 6, flag: { invest: true } }, res: '你投了五万，前三个月真的拿到了利息。' },
      { t: '拒绝，钱存银行', d: '保守', fx: { mor: 1, money: 800 }, res: '你把钱存了定期，利息不多但睡得着觉。' },
      { t: '劝朋友别做', d: '讲道理', fx: { eq: 1, rep: 2 }, res: '你劝了半天，朋友没听，后来亏了钱。' }
    ]
  });
  E({
    id: 'soc_house', cat: 'social', minAge: 25, maxAge: 55, weight: 7,
    cond: function (s) { return s.st.money > 50000 && !(s.finance && s.finance.houses && s.finance.houses.length); },
    title: '看房团',
    text: '中介拉你参加周末看房团，置业顾问给你算了一笔账：首付三成，贷款三十年，月供压力不小。',
    opts: [
      { t: '认真了解行情，记下笔记', d: '货比三家', fx: { int: 0.5, stress: 3 }, res: '你跑了一整天楼盘，对房价和月供心里有了数，打算回「财务」页慢慢挑。' },
      { t: '摇摇头走了', d: '房价还会跌', fx: { stress: -2 }, res: '你觉得还可以再等等，继续租房住。' }
    ]
  });

  /* ---------------- 老年 ---------------- */
  E({
    id: 'old_retire', cat: 'social', minAge: 56, maxAge: 75, weight: 7,
    cond: function (s) { return !!s.flags.retired && !s.flags.retireEvent; },
    title: '退休之后',
    text: '退休后的日子清闲下来，老单位问你愿不愿意回去返聘带带新人，社区也邀请你参加老年大学。',
    opts: [
      { t: '回原单位返聘两年', d: '继续发光发热', fx: { money: 60000, stress: 6, hp: -4, flag: { retireEvent: true, rehired: true } }, res: '你又回单位干了两年，带出了一批年轻人。' },
      { t: '上老年大学，颐养天年', d: '享受生活', fx: { stress: -20, hp: 3, mor: 1, flag: { retireEvent: true } }, res: '你报了书法班和合唱团，日子过得比上班时还充实。' }
    ]
  });
  E({
    id: 'old_grandkid', cat: 'family', minAge: 55, maxAge: 85, weight: 8,
    cond: function (s) { return (s.children || []).some(function (c) { return c.adult && c.adult.kids > 0; }) || !!((s.v4 && s.v4.grandchildren > 0) && (s.children || []).some(function (c) { return c.age >= 24; })); },
    title: '孙辈',
    text: '孩子带着孙子回来看你，小家伙一进门就喊“爷爷/奶奶”。',
    opts: [
      { t: '把最好的都给他', d: '隔代亲', fx: { money: -10000, hp: 4, stress: -8, mor: 2 }, res: '你塞了个大红包，笑得合不拢嘴。' }
    ]
  });

  /* ---------------- 每日小事（高频、轻量） ---------------- */
  G.DAILY_EVENTS = [
    { cat: 'social', minAge: 12, maxAge: 78, title: '地铁上的座位', text: '早高峰地铁上，你抢到一个座位，旁边站着一位抱孩子的母亲。', opts: [
      { t: '让座', fx: { mor: 1, rep: 1 }, res: '对方连声道谢，你站了二十分钟，心情却不错。' },
      { t: '装作没看见', fx: { mor: -0.5 }, res: '你戴上耳机，假装睡着了。' }] },
    { cat: 'social', minAge: 20, maxAge: 62, title: '同事请客', text: '同事说发了奖金，中午请大家吃饭。', opts: [
      { t: '一起去', fx: { money: -100, eq: 1 }, res: '饭桌上你听到了不少单位里的消息。' },
      { t: '自己吃外卖', fx: { money: 30, stress: -1 }, res: '你一个人吃了碗面，清净。' }] },
    { cat: 'health', minAge: 16, maxAge: 70, title: '楼下的健身房', text: '楼下的健身房在搞活动，年卡打五折。', opts: [
      { t: '办卡', fx: { money: -1800, con: 0.6, hp: 2 }, res: '你办了卡，第一次跑步机上坚持了二十分钟。' },
      { t: '算了', fx: {}, res: '你看了看自己的肚子，还是回家了。' }] },
    { cat: 'social', minAge: 16, maxAge: 85, title: '老同学的消息', text: '多年没联系的老同学突然发来消息：“最近怎么样？”', opts: [
      { t: '热情回复', fx: { eq: 1, flag: { oldFriend: true } }, res: '你们聊了很久，约好下次聚一聚。' },
      { t: '回个“还行”', fx: {}, res: '对话很快结束了。' }] },
    { cat: 'work', minAge: 20, maxAge: 62, title: '临时的活', text: '领导临时安排了一个急活，本来不是你的。', opts: [
      { t: '接下来，做好', fx: { rep: 2, stress: 5, hp: -1 }, res: '你加班做完，领导记住了你。' },
      { t: '推给同事', fx: { rep: -1, eq: 0.5 }, res: '同事接了，脸色不太好看。' }] },
    { cat: 'social', minAge: 10, maxAge: 85, title: '路边的小摊', text: '下班路上，一个卖烤红薯的老人缩在寒风里。', opts: [
      { t: '买两个', fx: { money: -12, mor: 0.5, hp: 1 }, res: '红薯很甜，老人的手很凉。' },
      { t: '直接走过', fx: {}, res: '你裹紧了外套，快步回家。' }] },
    { cat: 'family', minAge: 12, maxAge: 65, title: '家里的电话', text: '母亲打来电话，问你最近吃饭规律不规律。', cond: function (s) { return !!(s.fam && s.fam.mother && s.fam.mother.alive); }, opts: [
      { t: '耐心聊半小时', fx: { mor: 1, stress: -3 }, res: '你听她絮絮叨叨讲了半小时家常。' },
      { t: '说“忙，回头聊”', fx: { mor: -0.5 }, res: '电话那头沉默了一下，说“那你忙”。' }] }
  ];
})();
