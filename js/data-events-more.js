/* ==========================================================
   扩充事件库 v18：人生百态、更多随机事件与动态生成事件
   加载顺序：data-events.js → data-job-events.js → 本文件 → engine.js
   ========================================================== */
(function () {
  var G = (window.G = window.G || {});
  G.EVENTS = G.EVENTS || [];
  function E(o) { G.EVENTS.push(o); }

  /* ---------------- 少年与校园 ---------------- */
  E({
    id: 'more_school_sports', cat: 'school', minAge: 10, maxAge: 18, weight: 8,
    cond: function (s) { return s.phase === 'primary' || s.phase === 'junior' || s.phase === 'high'; },
    title: '校运会报名', text: '校运会报名表传到你手里，体育委员怂恿你报个 800 米，说你“看着能跑”。',
    opts: [
      { t: '报名 800 米', d: '拼一把', fx: { con: 2, hp: 1, stress: 4, rep: 1 }, res: '你跑到最后一圈腿像灌了铅，但还是咬牙冲过了终点，全班给你鼓掌。' },
      { t: '报个跳远意思一下', d: '参与就好', fx: { con: 0.8, eq: 0.5 }, res: '你跳了个不上不下的成绩，倒是玩得挺开心。' },
      { t: '留在看台当啦啦队', d: '保存体力', fx: { stress: -2, cha: 0.5 }, res: '你负责递水喊加油，嗓子喊哑了。' }
    ]
  });
  E({
    id: 'more_school_contest', cat: 'school', minAge: 12, maxAge: 18, weight: 7,
    cond: function (s) { return s.phase === 'junior' || s.phase === 'high'; },
    title: '学科竞赛选拔', text: '老师在班里问：“谁想参加学科竞赛？周末要额外补课。”',
    opts: [
      { t: '报名参赛', d: '可能加分，也可能耽误时间', fx: { int: 2, stress: 8, rep: 1 }, res: '你跟着老师刷了两个月的题，虽然没拿一等奖，但做题速度明显快了。' },
      { t: '专心课内', d: '稳扎稳打', fx: { int: 0.8, stress: -2 }, res: '你按自己的节奏复习，成绩稳步上升。' }
    ]
  });
  E({
    id: 'more_school_penpal', cat: 'school', minAge: 13, maxAge: 22, weight: 6,
    cond: function (s) { return s.phase === 'junior' || s.phase === 'high' || s.phase === 'college'; },
    title: '笔友来信', text: '你收到一封来自陌生城市的信，对方说在杂志上看到了你的投稿。',
    opts: [
      { t: '认真回信', d: '多一个远方朋友', fx: { eq: 1.5, cha: 1, stress: -3 }, res: '你们成了无话不谈的笔友，每个月的来信成了你最期待的事。' },
      { t: '随手回一句', d: '不太当真', fx: { eq: 0.4 }, res: '你回了短短几行，对方也就没有再写。' }
    ]
  });
  E({
    id: 'more_school_canteen', cat: 'school', minAge: 12, maxAge: 22, weight: 7,
    cond: function (s) { return s.phase === 'junior' || s.phase === 'high' || s.phase === 'college'; },
    title: '食堂新窗口', text: '食堂新开了一个窗口，阿姨打菜手特别稳，学生排起了长队。',
    opts: [
      { t: '排队尝鲜', d: '给生活加点期待', fx: { con: 0.6, stress: -3, money: -15 }, res: '菜确实比原来好吃，你和同学一边吃一边吐槽作业。' },
      { t: '吃老窗口', d: '懒得排', fx: { stress: -1 }, res: '你三两口吃完，回教室多刷了一套题。' }
    ]
  });

  /* ---------------- 青年与成长 ---------------- */
  E({
    id: 'more_youth_roommate', cat: 'social', minAge: 18, maxAge: 26, weight: 7,
    cond: function (s) { return s.phase === 'college' || s.phase === 'work'; },
    title: '室友的请求', text: '室友最近手头紧，想向你借两千块钱周转，答应下个月还。',
    opts: [
      { t: '借给他', d: '相信朋友', fx: { money: -2000, eq: 2, rep: 1 }, res: '下个月他真的准时还了钱，还请了你一顿饭。' },
      { t: '借五百并表示困难', d: '量力而行', fx: { money: -500, eq: 1 }, res: '他接过钱，连声道谢，也没再提更多。' },
      { t: '婉拒', d: '自己的钱也紧张', fx: { money: 0, eq: -0.5 }, res: '你委婉地说最近也不宽裕，他笑笑说没事。' }
    ]
  });
  E({
    id: 'more_youth_volunteer', cat: 'social', minAge: 16, maxAge: 65, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '社区志愿服务', text: '社区招募志愿者，周末去敬老院陪老人聊天、帮忙打扫卫生。',
    opts: [
      { t: '报名参加', d: '付出时间收获温暖', fx: { mor: 2, eq: 1.5, rep: 2, stress: -3 }, res: '一位老人拉着你的手讲了半天年轻时的故事，你听得入了神。' },
      { t: '捐点物资', d: '没时间到场', fx: { money: -200, mor: 1, rep: 0.5 }, res: '你把东西送到社区办公室，工作人员向你道谢。' }
    ]
  });
  E({
    id: 'more_youth_fitness', cat: 'health', minAge: 16, maxAge: 55, weight: 7,
    cond: function (s) { return s.age >= 16; },
    title: '体检报告', text: '单位体检报告出来了，有几项指标旁边画了向上的箭头，医生建议你“少熬夜、多运动”。',
    opts: [
      { t: '办张健身卡开始锻炼', d: '花钱买健康', fx: { money: -1500, con: 1.5, hp: 3, stress: -2 }, res: '你每周去三次健身房，三个月后指标慢慢回到了正常范围。' },
      { t: '调整作息，每天快走', d: '不花钱也能养生', fx: { con: 1, hp: 2, stress: -2 }, res: '你每天晚饭后快走四十分钟，睡眠质量好了不少。' },
      { t: '年轻扛得住，不管了', d: '明天再说', fx: { hp: -2, con: -0.5 }, res: '你继续熬夜，偶尔想起体检报告时有点心虚。' }
    ]
  });
  E({
    id: 'more_youth_sidejob', cat: 'work', minAge: 18, maxAge: 45, weight: 8,
    cond: function (s) { return s.age >= 18 && !s.flags.retired; },
    title: '副业机会', text: '朋友拉你一起做副业：下班后帮忙剪辑短视频，一条给两百块。',
    opts: [
      { t: '接了，晚上干', d: '赚外快但累', fx: { money: 2400, int: 1, stress: 7, hp: -2 }, res: '你连着熬了半个月，学会了剪片子，也赚到一笔外快。' },
      { t: '只接两条试试水', d: '稳一点', fx: { money: 400, eq: 0.5 }, res: '你试了试，觉得还行，但没打算长期做。' },
      { t: '不接，下班要休息', d: '保住生活节奏', fx: { stress: -3, hp: 1 }, res: '你婉拒了朋友，晚上看完了一部电影。' }
    ]
  });
  E({
    id: 'more_youth_startup_talk', cat: 'work', minAge: 20, maxAge: 50, weight: 8,
    cond: function (s) { return s.phase === 'college' || s.phase === 'work' || s.phase === 'grad'; },
    title: '创业沙龙', text: '朋友带你参加一场创业沙龙，台上的年轻人讲着自己的项目，台下坐满了投资人。',
    opts: [
      { t: '主动加几位投资人微信', d: '建立人脉', fx: { eq: 1.5, cha: 1, rep: 2 }, res: '你递出去几张电子名片，有个人真的回了你的消息。' },
      { t: '认真听完，先积累知识', d: '不急着出手', fx: { int: 1, stress: -1 }, res: '你记了两页笔记，回去把商业模式又理了一遍。' },
      { t: '本来就是来混茶点的', d: '放松一下', fx: { stress: -3, con: 0.3 }, res: '你吃了两块小蛋糕，听完就回家了。' }
    ]
  });

  /* ---------------- 家庭与婚姻 ---------------- */
  E({
    id: 'more_family_ancestor', cat: 'family', minAge: 25, maxAge: 85, weight: 8,
    cond: function (s) { return !s.dead; },
    title: '修缮老家旧屋', text: '老家来电话，说祖屋年久失修，屋顶漏雨，族里商量着大家一起出钱修一修。',
    opts: [
      { t: '多出一点钱', d: '为家族尽份心', fx: { money: -12000, mor: 2, rep: 1, stress: 2 }, res: '旧屋修好了，过年回去时你站在屋檐下看了很久。' },
      { t: '按人头出份钱', d: '量力而行', fx: { money: -3000, mor: 1 }, res: '你把钱转给堂哥，了却了一桩心事。' }
    ]
  });
  E({
    id: 'more_family_inlaw', cat: 'family', minAge: 23, maxAge: 60, weight: 8,
    cond: function (s) { return !!s.marriage; },
    title: '岳父母/公婆来访', text: '另一半的父母要来家里住一阵子，还带了大包小包的特产。',
    opts: [
      { t: '请两天假陪他们转转', d: '花时间经营关系', fx: { money: -1200, eq: 2, rel: 6, stress: 3 }, res: '你带二老逛了公园、吃了本地菜，他们逢人就夸你懂事。' },
      { t: '下班后多陪陪', d: '工作家庭两不误', fx: { eq: 1, rel: 3, stress: 2 }, res: '你每天下班都早点回家，家里的气氛很融洽。' },
      { t: '能躲就躲', d: '实在不自在', fx: { rel: -5, eq: -0.5 }, res: '你连着加了好几天班，另一半看出了你的心思，没说什么。' }
    ]
  });
  E({
    id: 'more_family_pet', cat: 'family', minAge: 8, maxAge: 80, weight: 7,
    cond: function (s) { return !s.flags.pet; },
    title: '一只流浪猫', text: '楼道里蹲着一只瘦巴巴的流浪猫，看见你也不躲，只是喵了一声。',
    opts: [
      { t: '带回家养', d: '多一个家人', fx: { money: -1000, stress: -6, mor: 1, hp: 2, flag: { pet: true, petName: '小咪' } }, res: '你给它洗了澡、打了疫苗，从此家里多了一个等你回家的身影。' },
      { t: '喂点吃的就走', d: '帮一点是一点', fx: { money: -30, mor: 1 }, res: '它狼吞虎咽地吃完，蹭了蹭你的裤脚。' }
    ]
  });
  E({
    id: 'more_family_oldphoto', cat: 'family', minAge: 30, maxAge: 90, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '翻出老相册', text: '整理柜子时，你翻出一本蒙尘的相册，里面是父母年轻时的样子。',
    opts: [
      { t: '一张张翻看并拍照保存', d: '留住记忆', fx: { mor: 2, stress: -5 }, res: '你把照片一张张拍下来发给家人，群里热闹了一整晚。' },
      { t: '轻轻放回原处', d: '有些回忆不必打扰', fx: { stress: -3, mor: 1 }, res: '你合上相册，心里忽然很平静。' }
    ]
  });

  /* ---------------- 健康与生活 ---------------- */
  E({
    id: 'more_health_teeth', cat: 'health', minAge: 12, maxAge: 90, weight: 8,
    cond: function (s) { return !s.dead; },
    title: '牙疼不是病', text: '半夜你被一阵牙疼疼醒，照镜子发现后槽牙上有个小洞。',
    opts: [
      { t: '第二天就去口腔科', d: '早治少受罪', fx: { money: -800, hp: 2, stress: -2 }, res: '医生补好了牙，说再拖下去就要做根管了。' },
      { t: '先吃片止痛药顶着', d: '省钱但风险大', fx: { money: -30, hp: -2, stress: 2 }, res: '牙疼断断续续拖了半个月，最后还是去了医院。' }
    ]
  });
  E({
    id: 'more_health_eyes', cat: 'health', minAge: 12, maxAge: 80, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '眼睛干涩', text: '连续几天盯着屏幕，你的眼睛又干又涩，看远处的东西都开始发虚。',
    opts: [
      { t: '去验光配镜', d: '给眼睛减负', fx: { money: -600, con: 0.6, hp: 1, stress: -2 }, res: '戴上新眼镜，世界重新变得清晰。' },
      { t: '每看屏幕一小时就远眺', d: '靠习惯养护', fx: { con: 0.5, hp: 1 }, res: '你设了个闹钟提醒自己休息，眼睛慢慢舒服了些。' }
    ]
  });
  E({
    id: 'more_health_hotpot', cat: 'health', minAge: 16, maxAge: 80, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '朋友聚餐', text: '朋友约你晚上吃火锅，桌上摆满了毛肚、肥牛和冰啤酒。',
    opts: [
      { t: '放开吃，开心最重要', d: '快乐加倍', fx: { money: -300, stress: -6, con: -0.3, hp: -1 }, res: '你们边吃边聊到深夜，第二天你发誓要清淡饮食三天。' },
      { t: '七分饱，不喝酒', d: '健康一点', fx: { money: -150, stress: -4, con: 0.5 }, res: '你涮了些青菜和豆腐，聊得也很尽兴。' }
    ]
  });
  E({
    id: 'more_health_oldinjury', cat: 'health', minAge: 35, maxAge: 85, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '老毛病又犯了', text: '天气一转凉，你以前落下的腰疼/颈椎疼又犯了，弯腰都有点费劲。',
    opts: [
      { t: '去医院做理疗', d: '认真对待身体', fx: { money: -1800, con: 1.2, hp: 2, stress: -2 }, res: '你坚持做了两个疗程理疗，疼痛缓解了不少。' },
      { t: '贴膏药硬扛', d: '先忍忍', fx: { hp: -2, stress: 2 }, res: '膏药味飘了一屋子，疼还是时好时坏。' }
    ]
  });

  /* ---------------- 职场与社会 ---------------- */
  E({
    id: 'more_work_reorg', cat: 'work', minAge: 22, maxAge: 58, weight: 8,
    cond: function (s) { return !!(s.job && s.job.special !== 'civil'); },
    title: '部门调整', text: '公司/单位宣布组织架构调整，你所在的部门要并到另一个团队，领导找你谈话。',
    opts: [
      { t: '主动争取核心项目', d: '变动中找机会', fx: { rep: 2, int: 1, stress: 8, hp: -1 }, res: '你主动接下了新团队最难啃的项目，领导对你的印象加分不少。' },
      { t: '先站稳脚跟再说', d: '稳健过渡', fx: { eq: 1, stress: 3 }, res: '你按部就班地完成了交接，没有出彩也没有出错。' }
    ]
  });
  E({
    id: 'more_work_slack', cat: 'work', minAge: 20, maxAge: 58, weight: 7,
    cond: function (s) { return !!s.job; },
    title: '同事的失误', text: '一个和你关系不错的同事漏发了一份材料，导致会议上被上级点名批评，他私下求你别声张。',
    opts: [
      { t: '帮他把漏洞补上，一起承担', d: '讲义气', fx: { money: -500, rep: 1, eq: 2, stress: 5 }, res: '你陪他加班重做了材料，最终赶在截止前交了，他欠你一个人情。' },
      { t: '如实向领导汇报', d: '公事公办', fx: { rep: 2, eq: -1, stress: 3 }, res: '你如实说明了情况，领导点了点头，同事却和你疏远了些。' },
      { t: '什么也不说，也不掺和', d: '明哲保身', fx: { eq: 0.5, stress: 1 }, res: '你装作不知道，这件事后来不了了之。' }
    ]
  });
  E({
    id: 'more_work_salary_raise', cat: 'work', minAge: 22, maxAge: 55, weight: 8,
    cond: function (s) { return !!s.job && s.job.special !== 'biz'; },
    title: '加薪窗口', text: '年度绩效考核结束，你的评分排在前列，听说部门今年还有几个加薪名额。',
    opts: [
      { t: '整理业绩，主动找领导谈', d: '会哭的孩子有奶吃', fx: { money: 5000, rep: 2, eq: 1, stress: 4 }, res: '你拿着数据和成果做了汇报，领导答应了给你争取名额。' },
      { t: '等领导主动提', d: '不想太显眼', fx: { stress: -1, rep: 0.5 }, res: '加薪名单公布，你不在里面，心里有点失落。' }
    ]
  });
  E({
    id: 'more_work_mentor', cat: 'work', minAge: 20, maxAge: 45, weight: 7,
    cond: function (s) { return !!s.job; },
    title: '带新人', text: '部门分来一个刚毕业的新人，领导让你带一带他。',
    opts: [
      { t: '认真带，倾囊相授', d: '教学相长', fx: { eq: 2, rep: 2, int: 0.8, stress: 4 }, res: '新人上手很快，逢人就说你是他遇到过最好的师傅。' },
      { t: '给他资料自己看', d: '省时间', fx: { eq: 0.5, rep: 0.5 }, res: '新人磕磕碰碰了一阵子，渐渐也能独立干活了。' }
    ]
  });
  E({
    id: 'more_work_phishing', cat: 'social', minAge: 18, maxAge: 85, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '可疑短信', text: '你收到一条短信：“您的账户存在异常，请点击链接验证身份。”',
    opts: [
      { t: '直接删除并举报', d: '反诈意识在线', fx: { int: 1, mor: 1 }, res: '你顺手举报了号码，还提醒家里人别点陌生链接。' },
      { t: '点进去看看', d: '好奇害死猫', fx: { money: -2500, stress: 8, int: 0.5 }, res: '你及时退了出来，但卡里还是被划走了两千多块，折腾了好久才追回一部分。' }
    ]
  });
  E({
    id: 'more_social_oldneighbor', cat: 'social', minAge: 25, maxAge: 85, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '老邻居搬家', text: '住了十几年的老邻居要搬走了，临行前敲门送来一袋自家做的腊肉。',
    opts: [
      { t: '回赠一份礼物，帮他搬两件行李', d: '远亲不如近邻', fx: { money: -150, eq: 1.5, mor: 1, stress: -2 }, res: '你们互相留了电话，说以后常联系。' },
      { t: '道声珍重', d: '君子之交', fx: { eq: 0.5, stress: -1 }, res: '你站在楼道口看他上了车，想起这些年互帮互助的日子。' }
    ]
  });
  E({
    id: 'more_social_rain', cat: 'social', minAge: 14, maxAge: 80, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '暴雨突至', text: '下班路上突然下起暴雨，路边一个陌生姑娘没带伞，抱着包站在屋檐下发愁。',
    opts: [
      { t: '把伞借给她，自己打车走', d: '举手之劳', fx: { money: -40, mor: 1, eq: 1, rep: 1 }, res: '她连声道谢，说下次见面一定还你伞。' },
      { t: '假装没看见', d: '赶路要紧', fx: { stress: 1 }, res: '你冲进雨里，鞋袜全湿了。' }
    ]
  });

  /* ---------------- 公职与廉政 ---------------- */
  E({
    id: 'more_gov_grassroots', cat: 'gov', minAge: 22, maxAge: 60, weight: 7,
    cond: function (s) { return !!(s.job && s.job.special === 'civil') || (s.partyInfo && s.partyInfo.partyPos >= 0); },
    title: '群众来访', text: '一位大爷一大早堵在办公室门口，反映小区路灯坏了半年一直没人修。',
    opts: [
      { t: '耐心记录，当天协调相关部门', d: '为民办实事', fx: { rep: 4, eq: 1.5, mor: 1, stress: 4 }, res: '你打了五六个电话把事对接好，一周后路灯亮了，大爷提着一袋橘子来道谢。' },
      { t: '按规定转交信访件', d: '流程合规', fx: { rep: 1, eq: 0.5 }, res: '你按要求做了登记转办，事情按流程慢慢推进。' }
    ]
  });
  E({
    id: 'more_gov_inspection', cat: 'gov', minAge: 24, maxAge: 65, weight: 7,
    cond: function (s) { return !!(s.job && s.job.special === 'civil'); },
    title: '巡察组进驻', text: '巡察组进驻你所在单位，开展为期一个月的常规巡察，要求全体干部配合谈话。',
    opts: [
      { t: '如实说明情况，主动整改', d: '坦荡面对', fx: { rep: 2, corr: -2, stress: 4 }, res: '你如实回答了问题，对指出的不足列出了整改清单。' },
      { t: '把经手材料再核对一遍', d: '谨慎细致', fx: { int: 1, stress: 2, corr: -1 }, res: '你加班核对了近三年的台账，没有发现明显疏漏。' }
    ]
  });
  E({
    id: 'more_corr_redpacket', cat: 'corruption', minAge: 25, maxAge: 65, weight: 7,
    cond: function (s) { return !!(s.job && (s.job.special === 'civil' || s.job.cat === 'gov')); },
    title: '老乡递来的信封', text: '一个做工程的老乡约你吃饭，临走时往你车里塞了一个厚厚的信封：“就是一点土特产，千万别客气。”',
    opts: [
      { t: '当场退还，明确拒绝', d: '守住底线', fx: { mor: 3, rep: 2, corr: -3, eq: 1 }, res: '你把信封塞回他手里，说朋友归朋友，规矩归规矩。' },
      { t: '收下，帮他打个招呼', d: '铤而走险', fx: { money: 30000, corr: 12, mor: -4 }, res: '你收下了信封，夜里却翻来覆去睡不着。' }
    ]
  });

  /* ---------------- 老年与回顾 ---------------- */
  E({
    id: 'more_old_taiChi', cat: 'health', minAge: 55, maxAge: 95, weight: 8,
    cond: function (s) { return !s.dead; },
    title: '公园晨练队', text: '公园里的晨练队缺个打鼓的，领队大妈热情地邀请你加入。',
    opts: [
      { t: '加入，每天早起打卡', d: '锻炼身体交朋友', fx: { con: 1.5, hp: 2, stress: -8, cha: 0.5 }, res: '你成了晨练队的固定成员，认识了半个小区的老街坊。' },
      { t: '偶尔去看看', d: '图个热闹', fx: { stress: -3, con: 0.3 }, res: '你站在旁边看了会儿，跟着比划了几个动作。' }
    ]
  });
  E({
    id: 'more_old_writing', cat: 'family', minAge: 55, maxAge: 95, weight: 7,
    cond: function (s) { return !s.dead; },
    title: '写点回忆录', text: '晚辈缠着你讲过去的事，问你年轻时都经历了什么。',
    opts: [
      { t: '动笔写下回忆录', d: '给后人留点东西', fx: { int: 1, mor: 1, stress: -4, honor: '家庭回忆录' }, res: '你每天写几百字，写到动情处眼眶湿了好几次。' },
      { t: '随口讲讲，让他们记着', d: '口述历史', fx: { eq: 1, stress: -2 }, res: '一家人围坐在一起，听你讲那些泛黄的旧事。' }
    ]
  });

  /* ---------------- 更多日常高频小事 ---------------- */
  G.DAILY_EVENTS = (G.DAILY_EVENTS || []).concat([
    { cat: 'social', minAge: 10, maxAge: 85, title: '早高峰的电梯', text: '上班早高峰，电梯门快关上时有人匆匆跑过来，你站在按钮旁。', opts: [
      { t: '按住开门键等他', fx: { eq: 0.5, mor: 0.5 }, res: '对方喘着气说了声谢谢，你们一起上了楼。' },
      { t: '装作没看到', fx: {}, res: '门关上了，你看着楼层数字一点点往上跳。' }] },
    { cat: 'health', minAge: 10, maxAge: 85, title: '奶茶与保温杯', text: '下午三点，同事在拼单奶茶，你桌上放着一个泡了枸杞的保温杯。', opts: [
      { t: '喝杯热的，不凑单', fx: { con: 0.4, hp: 1, stress: -1 }, res: '你喝了口热水，胃里暖暖的。' },
      { t: '来一杯少糖的犒劳自己', fx: { money: -20, stress: -3, con: -0.2 }, res: '吸管插进杯底的那一刻，快乐很简单。' }] },
    { cat: 'family', minAge: 12, maxAge: 85, title: '周末大扫除', text: '看着积灰的书桌和堆成小山的快递盒，你决定周末动一动。', opts: [
      { t: '把房间彻底收拾一遍', fx: { stress: -4, con: 0.4 }, res: '房间焕然一新，你心情也清爽起来。' },
      { t: '只把桌面清出来', fx: { stress: -1 }, res: '至少桌面空出来了，你安慰自己“下周再彻底整理”。' }] },
    { cat: 'social', minAge: 14, maxAge: 85, title: '朋友圈点赞', text: '曾经很要好的朋友半年没联系了，你刷到他发了一条新动态。', opts: [
      { t: '点个赞，再留句评论', fx: { eq: 0.5, stress: -1 }, res: '他很快回了你一个表情，你们约好了找时间吃饭。' },
      { t: '默默划过去', fx: {}, res: '你看了两秒，继续往下刷。' }] },
    { cat: 'work', minAge: 18, maxAge: 65, title: '打印机的脾气', text: '急着打印材料时，打印机偏偏卡纸了，后面还排着两个同事。', opts: [
      { t: '耐心拆开检修', fx: { int: 0.4, eq: 0.5, stress: 2 }, res: '你找到了卡住的纸，机器重新转了起来。' },
      { t: '找行政帮忙', fx: { eq: 1, stress: 1 }, res: '行政大姐三两下弄好了，你连声道谢。' }] },
    { cat: 'health', minAge: 16, maxAge: 85, title: '步数排行榜', text: '微信运动显示你今天只走了 800 步，排在好友榜的末尾。', opts: [
      { t: '晚饭后下楼走两圈', fx: { con: 0.4, hp: 1, stress: -2 }, res: '你绕着小区走了半小时，竟然走了一万步。' },
      { t: '明天再说', fx: {}, res: '你躺在沙发上，又刷了会儿手机。' }] },
    { cat: 'social', minAge: 18, maxAge: 85, title: '菜市场砍价', text: '菜市场里，摊主说青菜今天涨价了，旁边的大妈正在帮你说话。', opts: [
      { t: '笑着按原价买两把', fx: { money: -8, mor: 0.5, eq: 0.5 }, res: '摊主也笑了，多塞了一把葱给你。' },
      { t: '换一家看看', fx: { money: -6, eq: -0.3 }, res: '你多走两步，买了便宜新鲜的。' }] },
    { cat: 'family', minAge: 8, maxAge: 85, title: '快递盒子', text: '门卫处堆了三个你的快递盒，其中有一个你压根想不起来买了什么。', opts: [
      { t: '兴冲冲拆开', fx: { stress: -3, money: -0 }, res: '原来是上个月买的书，挺合心意。' },
      { t: '先搬回家再说', fx: { con: 0.2 }, res: '你一口气搬上楼，胳膊有点酸。' }] },
    { cat: 'social', minAge: 12, maxAge: 85, title: '路边下棋的大爷', text: '公园石桌旁，两个大爷正在下象棋，围观的人不时发出一阵叫好声。', opts: [
      { t: '凑过去看两局', fx: { stress: -3, int: 0.4 }, res: '你看了半小时，学了两招，被大爷们笑着赶去上班。' },
      { t: '赶路要紧', fx: {}, res: '你匆匆走过，背后的棋子落声还在响。' }] },
    { cat: 'event', minAge: 12, maxAge: 85, title: '晚霞正好', text: '下班路上抬头一看，天空烧起了橘红色的晚霞，不少人停下来拍照。', opts: [
      { t: '拿出手机拍一张', fx: { stress: -3, cha: 0.3 }, res: '照片拍得格外好看，你发了条朋友圈。' },
      { t: '静静看一会儿', fx: { stress: -5, mor: 0.5 }, res: '夕阳慢慢沉下去，你觉得今天也不算太糟。' }] },
    { cat: 'health', minAge: 18, maxAge: 75, title: '深夜的泡面', text: '加班/复习到深夜，肚子咕咕叫，柜子里只剩一包泡面。', opts: [
      { t: '加个鸡蛋和青菜再煮', fx: { money: -5, hp: 1, stress: -2 }, res: '热腾腾一碗下肚，整个人都活过来了。' },
      { t: '干啃两口算了', fx: { hp: -1, stress: 1 }, res: '太咸了，你灌了两大杯水。' }] },
    { cat: 'work', minAge: 20, maxAge: 65, title: '周一早会', text: '周一早会上，领导问大家对这周工作有什么想法，会议室安静得能听见空调声。', opts: [
      { t: '主动提一个建议', fx: { rep: 1.5, eq: 1, stress: 2 }, res: '领导点了点头，让你会后把方案细化一下。' },
      { t: '低头记笔记', fx: { stress: 1 }, res: '你记了满满一页，会议顺利结束。' }] },
    { cat: 'family', minAge: 18, maxAge: 85, title: '家庭群的红包', text: '家庭群里有人发了个红包，下面一排“谢谢老板”。', opts: [
      { t: '抢一个讨个彩头', fx: { money: 8, stress: -1 }, res: '你抢到六块六，发了个感谢的表情。' },
      { t: '发一个让长辈抢', fx: { money: -50, mor: 1, stress: -1 }, res: '长辈们抢得高兴，群里热闹了好一阵。' }] }
  ]);

  /* ---------------- 动态生成事件：由模板 + 随机场景生成，避免重复 ---------------- */
  G.makeDynamicEvent = function (s) {
    var places = ['小区门口', '地铁站', '公司楼下', '菜市场', '公园', '街角书店', '食堂', '社区广场', '公交站'];
    var persons = ['一位提着菜篮的老人', '一个背着书包的学生', '一位抱着孩子的妈妈', '外卖小哥', '一个刚搬来的年轻邻居', '一位穿工装的师傅'];
    var items = ['三张百元钞票', '一只掉在地上的钱包', '一把钥匙', '一份重要文件', '一个装着现金的信封', '一部亮着屏的手机'];
    var weathers = ['微雨的傍晚', '晴朗的周末午后', '起风的清晨', '闷热的夏夜', '初雪的早晨'];
    var acts = [
      ['拾金不昧', '你和{p}在{place}同时看到地上的{item}。'],
      ['举手之劳', '{weather}，你在{place}遇到{p}，对方似乎正为一件小事发愁。'],
      ['陌生人的善意', '{weather}，你在{place}不小心掉了东西，{p}捡起来追上来提醒你。']
    ];
    var vary = function (t) { return t.replace('{place}', G.util.pick(places)).replace('{person}', G.util.pick(persons)).replace('{p}', G.util.pick(persons)).replace('{item}', G.util.pick(items)).replace('{weather}', G.util.pick(weathers)); };
    var kind = G.util.int(0, 2);
    var a = acts[kind];
    var text = vary(a[1]);
    var opts;
    if (kind === 0) {
      opts = [
        { t: '交给保安或警察', d: '物归原主', fx: { mor: 1.2, rep: 1, stress: -1 }, res: '失主很快找来，连声向你道谢。' },
        { t: '原地等一会儿', d: '也许对方会回来找', fx: { eq: 0.8, mor: 0.6, stress: 2 }, res: '你在原地等了十几分钟，果然等到了匆匆赶回来的失主。' },
        { t: '当作没看见走开', d: '多一事不如少一事', fx: { mor: -1, stress: 1 }, res: '你走出几步，忍不住回头看了一眼。' }
      ];
    } else if (kind === 1) {
      opts = [
        { t: '上前问一句需不需要帮忙', d: '主动搭把手', fx: { eq: 1.2, cha: 0.6, mor: 0.8, stress: 1 }, res: '问题不大，对方笑着谢了你，你也觉得心情不错。' },
        { t: '帮完忙提醒一句注意安全', d: '细心周到', fx: { eq: 1, rep: 0.8, mor: 0.5 }, res: '对方连声道谢，说现在还是好人多。' },
        { t: '赶时间先走了', d: '各有各的忙', fx: {}, res: '你加快脚步离开，回头时对方还在原地。' }
      ];
    } else {
      opts = [
        { t: '认真道谢，记下这份善意', d: '把温暖传下去', fx: { mor: 1, eq: 0.8, stress: -2 }, res: '你道了谢，也决定以后遇到别人需要时同样搭把手。' },
        { t: '请对方喝瓶水表示感谢', d: '小小心意', fx: { money: -5, eq: 1.2, cha: 0.4, mor: 0.6 }, res: '对方推辞了一下还是收下了，你们相视一笑。' },
        { t: '点点头匆匆离开', d: '有点不好意思', fx: { eq: 0.3 }, res: '你点头示意，快步赶路。' }
      ];
    }
    return { id: 'dyn_' + kind, cat: 'social', title: a[0], text: text, opts: opts };
  };
})();
