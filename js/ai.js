/* 《浮生百年》AI 抉择事件（预览版）
   Qwen 现编场景+三个选项（稳妥/冒险/情感），玩家选择后真实影响属性与现金，
   写进纪事。解析失败/超时一律模板抉择兜底，绝不卡死游戏。
   隧道地址服务器重启会变，只改下面 AI_ENDPOINT 一处即可。 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});

  var AI_ENDPOINT = 'https://recipient-reservations-domestic-chain.trycloudflare.com';
  var AI_KEY = 'vfR89E3eojKU'; /* 前端暴露是已知取舍：服务端校验+限流 + 前端冷却限次 */
  var AI_TIMEOUT_MS = 90000;
  var AI_COOLDOWN_MS = 60000;
  var AI_MAX_PER_LIFE = 20;

  var lastCallAt = 0;
  var busy = false;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, lo, hi) { v = Number(v); if (!isFinite(v)) v = 0; return Math.max(lo, Math.min(hi, v)); }
  function moneyText(n) {
    n = Math.round(n || 0);
    if (Math.abs(n) >= 100000000) return (n / 100000000).toFixed(1) + '亿元';
    if (Math.abs(n) >= 10000) return (n / 10000).toFixed(1) + '万元';
    return n + '元';
  }

  function askAI(prompt) {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, AI_TIMEOUT_MS) : null;
    return fetch(AI_ENDPOINT + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Key': AI_KEY },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) return null;
      return r.json();
    }).then(function (j) {
      var t = j && j.message && j.message.content ? String(j.message.content).trim() : '';
      return t || null;
    }).catch(function () { return null; })
      .then(function (v) { if (timer) clearTimeout(timer); return v; });
  }
  G.askAI = askAI;

  function stateBrief(s) {
    var job = '暂无工作';
    if (s.job) job = (s.job.company || s.job.unit || '') + (s.job.title || s.job.rankName || s.job.name || '在职');
    else if (s.biz) job = '自己创业经营公司';
    else if (s.flags && s.flags.retired) job = '已经退休';
    else if (s.edu && s.edu.school) job = '在' + s.edu.school + '读书';
    var family = s.marriage ? ('已婚，配偶' + (s.marriage.name || '')) : ((s.v4 && s.v4.widowed > 0) ? '丧偶' : ((s.v4 && s.v4.marriages > 0) ? '离异' : '未婚'));
    if (s.children && s.children.length) family += '，有' + s.children.length + '个孩子';
    var wealth = G.netWorth ? G.netWorth(s) : (s.st ? s.st.money : 0);
    var recent = (s.log || []).slice(0, 3).map(function (l) { return l.text; }).join('；');
    return { job: job, family: family, wealth: wealth, recent: recent };
  }

  /* 年龄阶段：提示词硬约束 + 前端校验共用，防5岁写成大学毕业 */
  function ageStage(s) {
    var age = Number(s.age) || 0;
    var phase = G.phaseName ? G.phaseName(s) : '';
    if (age < 3) return { label: phase || '婴幼儿', scene: '只能写婴幼儿日常：吃奶吃饭、学走路说话、和父母亲人玩耍、生病哭闹、抓周玩具',
      ban: ['幼儿园', '上学', '小学', '中学', '大学', '毕业', '实习', '创业', '工作', '上班', '结婚', '退休', '相亲', '工资', '房贷'] };
    if (age < 7) return { label: phase || '幼儿园', scene: '只能写幼儿园/学前儿童日常：和小朋友玩耍抢玩具、老师表扬批评、午睡挑食、学画画唱歌、等爸妈来接、害怕打针',
      ban: ['小学', '中学', '高中', '大学', '毕业', '实习', '创业', '就业', '上班', '律所', '结婚', '退休', '相亲', '工资', '房贷', '公司'] };
    if (age < 13) return { label: phase || '小学', scene: '只能写小学生日常：上课考试、和同学闹矛盾、兴趣班、零花钱、被老师家长表扬批评、运动会春游',
      ban: ['高中', '大学', '大学毕业', '实习', '创业', '就业', '上班', '律所', '结婚', '退休', '相亲', '工资', '房贷', '公司'] };
    if (age < 16) return { label: phase || '初中', scene: '只能写初中生日常：学习成绩、同学关系、青春期烦恼、兴趣爱好、和父母沟通',
      ban: ['大学', '大学毕业', '实习', '创业', '就业', '上班', '律所', '结婚', '退休', '相亲', '高考', '工资', '房贷'] };
    if (age < 18) return { label: phase || '高中', scene: '只能写高中/中专学生日常：备考、选科志愿、同学师长、兴趣与前途纠结；未成年',
      ban: ['大学毕业', '结婚', '退休', '相亲', '房贷', '律所实习'] };
    if (age < 23) return { label: phase || '青年', scene: '写大学生活或刚步入社会的青年日常',
      ban: ['退休', '孙子', '孙女', '外孙', '儿孙'] };
    if (age < 50) return { label: phase || '壮年', scene: '写成年人的工作家庭日常',
      ban: ['退休', '上幼儿园', '小学入学', '高考'] };
    if (age < 60) return { label: phase || '中年', scene: '写中年人的工作家庭日常，可提临近退休的打算',
      ban: ['上幼儿园', '小学入学', '高考'] };
    return { label: phase || '老年', scene: '写老年人的退休生活：健康、子女孙辈、老朋友、晚年安排',
      ban: ['上幼儿园', '小学入学', '高考', '大学毕业', '实习', '创业', '相亲'] };
  }
  G.aiAgeStage = ageStage;
  G.aiStateBrief = stateBrief;
  G.aiBuildPrompt = buildPrompt;

  /* 前端校验：scene+choices 出现不合龄关键词即不合格（触发重试/模板） */
  function ageFit(ev, s) {
    if (!ev) return false;
    var ban = ageStage(s).ban;
    var text = ev.scene + ' ' + ev.choices.map(function (c) { return c.text + ' ' + c.result; }).join(' ');
    for (var i = 0; i < ban.length; i++) if (text.indexOf(ban[i]) >= 0) return false;
    return true;
  }
  G.aiAgeFit = ageFit;

  function buildPrompt(s, retry) {
    var b = stateBrief(s);
    var cap = Math.max(5000, Math.round(Math.abs(b.wealth) * 0.05));
    var stg = ageStage(s);
    return '【最重要】主角' + s.name + '今年' + s.age + '岁，当前阶段是「' + stg.label + '」。' +
      '场景必须严格符合这个年龄和阶段：' + stg.scene + '。' +
      '严禁出现与年龄不符的内容，尤其禁止：' + stg.ban.join('、') + '。' +
      (s.age < 18 ? '主角是未成年人，禁止写毕业就业、创业、结婚等成年人才有的事。' : '') + '\n' +
      '你是中国人生模拟游戏《浮生百年》的事件编剧。根据下面这个人当前的人生状态，现编一个抉择事件。\n' +
      '只输出一个JSON对象，不要解释、不要代码块、不要多余文字。\n' +
      '先看一个合格示例（示例人物是成年人，内容和年龄都不要照抄，只学格式；主角年龄阶段以最前面写的为准）：\n' +
      '{"scene":"李梅在纺织厂干了十二年，这天车间主任把她叫到办公室，说厂里要裁一批人，留下的人工资涨三成，但要转去夜班。她想起女儿明年要中考，夜里没人盯着；又想起房贷还剩八年，丈夫的收入并不稳定。主任把签字表推到她面前，说今晚之前给答复。","choices":[' +
      '{"text":"稳妥：签字留下来，上夜班保住收入","result":"工资涨了，房贷压力小了，只是她白天补觉时总被楼下吵醒，脸色一天天差下去。","effects":{"hp":-6,"stress":8,"happiness":-4,"money":6000}},' +
      '{"text":"冒险：拒绝夜班，出去自己摆摊","result":"头两个月亏了不少，她咬牙撑住，摊位慢慢有了回头客，收入竟比厂里还高，只是起早贪黑。","effects":{"hp":-4,"stress":10,"happiness":5,"money":9000}},' +
      '{"text":"情感：和丈夫女儿开家庭会再决定","result":"一家人商量到深夜，女儿说自己能管好自己。李梅签了字，心里却踏实了许多。","effects":{"hp":-2,"stress":-3,"happiness":9,"money":3000}}]}\n' +
      '硬性要求：\n' +
      '1) scene必须写满80到150字，至少三句话：交代处境、写出具体人物和冲突、结尾留悬念；一句话的场景不合格。\n' +
      '2) 三个选项依次为稳妥、冒险、情感，代价收益各不相同，没有全好全坏的选项；每个result写40到80字。\n' +
      '3) effects数值范围：hp在-10到10，stress在-15到15，happiness在-15到15，money绝对值不超过' + cap + '元且符合其财富量级，超出范围的数值不合格。\n' +
      '4) effects方向必须符合常识：休息/请假/养病 hp为正、stress为负；加班/拼命/熬夜 hp为负、stress为正；赚钱 money为正但stress多为正；花钱办事 money为负；陪家人 happiness为正；受委屈 happiness为负。方向写反不合格。\n' +
      '5) 场景人物可虚构配角姓名，禁止出现选项字母和数值说明，数字后面不要加引号。\n' +
      (retry ? '注意：上次输出不合格（格式错误或年龄阶段不对），这次严格按示例格式输出，且场景必须符合主角' + s.age + '岁「' + stg.label + '」阶段，只输出JSON。\n' : '') +
      '人物状态：\n' +
      '姓名：' + s.name + '，' + s.gender + '，' + s.age + '岁\n' +
      '所在地：' + (G.locName ? G.locName(s) : '') + '\n' +
      '学历：' + (s.edu ? s.edu.degree : '无') + '\n' +
      '职业：' + b.job + '\n家庭：' + b.family + '\n' +
      '净资产：约' + moneyText(b.wealth) + '\n' +
      '健康：' + Math.round(s.st ? s.st.hp : 100) + '/100，压力：' + Math.round(s.st ? s.st.stress : 0) + '/100\n' +
      (b.recent ? '近期经历：' + b.recent + '\n' : '') +
      arcPrompt(s);
  }

  /* AI长期弧线：记住上次选择，后续事件引用同一人物与后果 */
  function arcOf(s) {
    if (G.ensureLife) { try { return G.ensureLife(s).aiArc; } catch (e) { return null; } }
    return (s.life && s.life.aiArc) || null;
  }
  function arcPrompt(s) {
    var arc = arcOf(s);
    if (!arc || !arc.lastChoice) return '';
    var last = arc.lastChoice;
    if (s.date && s.date.y > last.year && !last.echoed) {
      return '【长期弧线·必须回响】' + last.year + '年（主角' + last.age + '岁）发生过：' + last.scene +
        ' 主角当时选择了「' + last.choice + '」，结果是：' + last.result +
        ' 本次场景必须让当时的关键人物再次登场或让那次选择的后果发酵（报恩/记仇/机会/麻烦），并在场景中明确点出这是上次那件事的后续；选项要体现主角如何面对旧选择。\n';
    }
    return '【长期弧线】主角上次抉择：' + last.choice + '（' + last.year + '年）。本次可自然延续人物关系，不要与之矛盾。\n';
  }
  G.aiArcPrompt = arcPrompt;
  /* 常见 JSON 损坏修复：数字后多余引号、尾随逗号、单引号、中文标点冒号逗号 */
  function repairJSON(t) {
    var r = t;
    r = r.replace(/(\d)"/g, '$1');              /* 数字后多余引号，如 20000"} -> 20000} */
    r = r.replace(/,\s*([}\]])/g, '$1');       /* 尾随逗号 */
    r = r.replace(/'([^']*)'/g, '"$1"');        /* 单引号字符串 */
    r = r.replace(/：/g, ':').replace(/，(?=\s*["{])/g, ','); /* 中文冒号/结构逗号 */
    return r;
  }
  G.repairAIJSON = repairJSON;

  /* 解析容错：剥代码块、截取首尾大括号、修复层、字段校验与钳制 */
  function parseChoiceEvent(text, s) {
    if (!text) return null;
    var t = String(text).replace(/```(?:json)?/gi, '').trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    var raw = t.slice(a, b + 1);
    var obj;
    try { obj = JSON.parse(raw); }
    catch (e1) {
      try { obj = JSON.parse(repairJSON(raw)); } catch (e2) { return null; }
    }
    if (!obj || typeof obj.scene !== 'string' || obj.scene.trim().length < 20) return null;
    if (!Array.isArray(obj.choices) || obj.choices.length < 3) return null;
    var wealth = G.netWorth ? G.netWorth(s) : (s.st ? s.st.money : 0);
    var cap = Math.max(5000, Math.round(Math.abs(wealth) * 0.05));
    var choices = [];
    for (var i = 0; i < 3; i++) {
      var c = obj.choices[i] || {};
      if (typeof c.text !== 'string' || !c.text.trim()) return null;
      var fx = c.effects || {};
      choices.push({
        text: c.text.trim().slice(0, 60),
        result: (typeof c.result === 'string' && c.result.trim()) ? c.result.trim().slice(0, 200) : '事情就这样定了下来，日子继续向前。',
        effects: {
          hp: Math.round(clamp(fx.hp, -10, 10)),
          stress: Math.round(clamp(fx.stress, -15, 15)),
          happiness: Math.round(clamp(fx.happiness, -15, 15)),
          money: Math.round(clamp(fx.money, -cap, cap))
        }
      });
    }
    var ev = { scene: obj.scene.trim().slice(0, 400), choices: choices, isAI: true };
    if (!ageFit(ev, s)) return null; /* 年龄不合规：走重试，再不合格走模板 */
    return ev;
  }
  G.parseChoiceEvent = parseChoiceEvent;

  var TEMPLATES = [
    { scene: '深夜，老朋友忽然打来电话，声音沙哑，说生意周转不开，想借一笔钱救急，还保证下个月就还。你想起这些年他帮过你的那些事，也想起家里最近的开销，心里一时拿不定主意。',
      choices: [
        { text: '稳妥：婉拒借款，帮他想别的办法', result: '你陪他聊到半夜，帮他梳理了账目。钱没借，情分还在，只是他挂电话时叹了口气。', effects: { hp: 0, stress: 3, happiness: -2, money: 0 } },
        { text: '冒险：借他一笔，赌他能翻身', result: '钱转了过去。一个月后他连本带利还了回来，还请你吃了顿大餐，说这辈子记你的好。', effects: { hp: 0, stress: -4, happiness: 6, money: 3000 } },
        { text: '情感：少借一点，陪他扛过去', result: '你借了力所能及的数目，又陪他跑了几趟银行。难关慢慢过去，两人的交情反而更深了。', effects: { hp: -2, stress: 2, happiness: 8, money: -2000 } }
      ] },
    { scene: '体检报告出来了，医生指着几个箭头说再不调整作息，身体迟早要报警。偏偏手头正有个要紧的机会，错过可能再等几年。你捏着报告站在医院走廊里，进退两难。',
      choices: [
        { text: '稳妥：推掉机会，先养身体', result: '你开始早睡、散步、自己做饭。机会没了，体检指标却一点点好看起来，心里踏实。', effects: { hp: 8, stress: -8, happiness: 3, money: -1000 } },
        { text: '冒险：拼一把，身体以后再说', result: '你咬牙上了。事情成了，钱也赚到了，只是夜里心慌的次数越来越多。', effects: { hp: -8, stress: 10, happiness: 2, money: 5000 } },
        { text: '情感：和家人商量，折中安排', result: '家人帮你分担了不少，你保留了机会也守住了作息。饭桌上笑声多了起来。', effects: { hp: 3, stress: -3, happiness: 9, money: 1000 } }
      ] },
    { scene: '街角那家开了十几年的小店要转让，老板说看你是老主顾，价格可以商量。你站在店门口，看着熟悉的招牌，心里忽然冒出一个念头：要不要自己试试？',
      choices: [
        { text: '稳妥：看看就好，不冒这个险', result: '你笑着摇摇头走了。后来小店换了新老板，你路过时总会多看两眼。', effects: { hp: 0, stress: -2, happiness: -3, money: 0 } },
        { text: '冒险：盘下来，自己当老板', result: '头几个月手忙脚乱，慢慢竟也上了轨道。累是真累，站在自家店里招呼客人时，心里发亮。', effects: { hp: -4, stress: 8, happiness: 7, money: 4000 } },
        { text: '情感：拉上家人一起合计', result: '全家开了一晚上会，最后决定小步试水。店没盘成，倒是把一家人的心气聚到了一块。', effects: { hp: 1, stress: 1, happiness: 8, money: -500 } }
      ] },
    { scene: '多年没联系的旧识在同学群里冒泡，说自己在外地混得不错，邀你过去看看，还说有条路子适合你。话说得热络，你却想起当年他借钱不还的旧事，一时不知该不该应。',
      choices: [
        { text: '稳妥：客气寒暄，不深入', result: '你回了几句场面话，没有赴约。日子照旧，心里倒也清净。', effects: { hp: 0, stress: -3, happiness: 1, money: 0 } },
        { text: '冒险：去看看，机会不等人', result: '这一趟没白跑，路子是真的，你跟着小赚了一笔，也算把当年的旧账一笔勾销。', effects: { hp: -2, stress: 5, happiness: 5, money: 4500 } },
        { text: '情感：先叙旧，钱的事摊开说', result: '你把话挑明了，他愣了半晌，居然把当年的钱补了回来。两人相视而笑，恩怨了了。', effects: { hp: 2, stress: -5, happiness: 10, money: 2000 } }
      ] }
  ];
  var CHILD_TEMPLATES = [
    { scene: '午睡时间到了，你一点也不困，旁边的小朋友已经睡着了。老师轻轻走过来，问你为什么还睁着眼睛。你抱着小被子，心里有点委屈，又有点想妈妈。',
      choices: [
        { text: '稳妥：乖乖闭上眼睛躺好', result: '你数着小羊，不知不觉睡着了。醒来时老师夸你今天睡得真香，还给了你一朵小红花。', effects: { hp: 3, stress: -4, happiness: 5, money: 0 } },
        { text: '冒险：偷偷爬起来玩玩具', result: '你刚摸到积木就被老师发现了。她没有生气，只是陪你坐了一会儿，你反而慢慢困了。', effects: { hp: -2, stress: 3, happiness: 2, money: 0 } },
        { text: '情感：小声告诉老师想妈妈', result: '老师摸摸你的头，说妈妈放学就来接你。你抱着她给的小熊，心里安稳了许多。', effects: { hp: 1, stress: -5, happiness: 8, money: 0 } }
      ] },
    { scene: '自由活动时，你最喜欢的那辆小汽车被别的小朋友先拿走了。他玩得正开心，你站在旁边看了好久，手里攥着另一块积木，心里酸酸的。',
      choices: [
        { text: '稳妥：先玩别的，等他玩完', result: '你搭起了一座高高的塔。过了一会儿，他把小汽车递给你，说轮到你啦。', effects: { hp: 0, stress: -3, happiness: 6, money: 0 } },
        { text: '冒险：跑过去把小汽车抢回来', result: '两个人都哭了。老师过来调解，你们约定一人玩五分钟，慢慢又一起玩了起来。', effects: { hp: -1, stress: 6, happiness: -2, money: 0 } },
        { text: '情感：问他能不能一起玩', result: '他点点头，你们一起给小汽车修了条跑道，玩得比一个人时还开心。', effects: { hp: 1, stress: -4, happiness: 9, money: 0 } }
      ] }
  ];
  function templateEvent(s) {
    var arc = arcOf(s);
    if (arc && arc.lastChoice && s.date && s.date.y > arc.lastChoice.year && !arc.lastChoice.echoed && (Number(s.age) || 0) >= 13) {
      var last = arc.lastChoice;
      return { isAI: false, echo: true,
        scene: '去年那件事又找上门来：' + last.scene + ' 你当时选择了「' + last.choice + '」。如今相关的人再次出现在你面前，带着当时的结果——' + last.result + ' 这一次，你打算如何收尾？',
        choices: [
          { text: '稳妥：把旧账算清，体面收尾', result: '你把来龙去脉说开，该补的补、该谢的谢。对方长舒一口气，旧事翻篇。', effects: { hp: 0, stress: -5, happiness: 6, money: -2000 } },
          { text: '冒险：借势把机会做大', result: '你顺着上次的选择再推进一步，竟打开了新局面，只是担子也更重了。', effects: { hp: -3, stress: 7, happiness: 7, money: 6000 } },
          { text: '情感：先叙旧，再谈事', result: '一顿饭吃下来，心结解开大半。事情没全解决，人却走得更近了。', effects: { hp: 1, stress: -4, happiness: 10, money: -1000 } }
        ] };
    }
    var pool = (Number(s.age) || 0) < 13 ? CHILD_TEMPLATES : TEMPLATES;
    var t = pool[Math.floor(Math.random() * pool.length)];
    var wealth = G.netWorth ? G.netWorth(s) : (s.st ? s.st.money : 0);
    var cap = Math.max(5000, Math.round(Math.abs(wealth) * 0.05));
    return {
      scene: t.scene, isAI: false,
      choices: t.choices.map(function (c) {
        return { text: c.text, result: c.result, effects: {
          hp: c.effects.hp, stress: c.effects.stress, happiness: c.effects.happiness,
          money: Math.round(clamp(c.effects.money, -cap, cap)) } };
      })
    };
  }

  /* 应用效果：hp/stress 钳制 0..100；happiness 无独立字段，映射为压力反向+声誉；
     现金不跌破 0（原本为负则不继续恶化超过钳制额）。返回实际变化明细。 */
  function applyChoice(s, choice) {
    s.st = s.st || { hp: 100, stress: 5, money: 0, rep: 0 };
    var fx = choice.effects || {};
    var before = { hp: s.st.hp, stress: s.st.stress, money: s.st.money, rep: s.st.rep || 0 };
    var stressDelta = Math.round(clamp(fx.stress, -15, 15) - clamp(fx.happiness, -15, 15) * 0.6);
    s.st.hp = clamp(s.st.hp + clamp(fx.hp, -10, 10), 0, 100);
    s.st.stress = clamp(s.st.stress + stressDelta, 0, 100);
    s.st.rep = clamp((s.st.rep || 0) + Math.round(clamp(fx.happiness, -15, 15) / 5), -50, 100);
    var moneyDelta = Math.round(Number(fx.money) || 0);
    var newMoney = s.st.money + moneyDelta;
    if (before.money >= 0 && newMoney < 0) newMoney = 0;
    s.st.money = newMoney;
    return {
      hp: Math.round(s.st.hp - before.hp),
      stress: Math.round(s.st.stress - before.stress),
      happiness: Math.round(clamp(fx.happiness, -15, 15)),
      money: Math.round(s.st.money - before.money)
    };
  }
  G.applyAIChoice = applyChoice;

  function deltaText(d) {
    var parts = [];
    if (d.hp) parts.push('健康' + (d.hp > 0 ? '+' : '') + d.hp);
    if (d.stress) parts.push('压力' + (d.stress > 0 ? '+' : '') + d.stress);
    if (d.happiness) parts.push('幸福感' + (d.happiness > 0 ? '+' : '') + d.happiness);
    if (d.money) parts.push('现金' + (d.money > 0 ? '+' : '-') + '¥' + Math.abs(d.money).toLocaleString('zh-CN'));
    return parts.length ? parts.join('、') : '无明显变化';
  }

  function showModal(title, bodyHtml, footHtml) {
    var layer = document.getElementById('modal-layer');
    if (!layer) return null;
    layer.classList.remove('hidden');
    layer.innerHTML = '<div class="modal"><div class="modal-head">' +
      '<div class="modal-eyebrow">AI 抉 择</div>' +
      '<div class="modal-title">' + esc(title) + '</div></div>' +
      '<div class="modal-body"><div class="note" style="font-size:15px;line-height:1.9">' + bodyHtml + '</div></div>' +
      '<div class="modal-foot">' + (footHtml || '<button class="btn btn-ghost" data-act="close-sheet">关 闭</button>') + '</div></div>';
    return layer;
  }

  function presentEvent(s, ev) {
    var btns = ev.choices.map(function (c, i) {
      return '<button class="btn" data-ai-choice="' + i + '" style="display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:13px 14px;text-align:left;font-size:15px;line-height:1.6;white-space:normal;word-break:break-word">' + esc(c.text) + '</button>';
    }).join('');
    var layer = showModal(ev.isAI ? '人生抉择' : '人生抉择（模板）',
      esc(ev.scene) + '<div style="margin-top:14px">' + btns + '</div>',
      '<button class="btn btn-ghost" data-act="close-sheet">先放一放</button>');
    if (!layer) return;
    var nodes = layer.querySelectorAll('[data-ai-choice]');
    for (var i = 0; i < nodes.length; i++) {
      (function (node) {
        node.addEventListener('click', function () {
          if (G.state !== s || s.dead) return;
          var choice = ev.choices[Number(node.getAttribute('data-ai-choice'))];
          var d = applyChoice(s, choice);
          if (G.aiArcRecord) G.aiArcRecord(s, ev.scene, choice.text, choice.result);
          var arc2 = arcOf(s);
          if (arc2) { arc2.echoes = (arc2.echoes || 0) + (ev.echo ? 1 : 0); if (ev.echo && arc2.history.length > 1) arc2.history[arc2.history.length - 2].echoed = true; }
          if (G.log) G.log(s, 'event', '【AI抉择】' + ev.scene + ' 你选择了：' + choice.text + '。' + choice.result + '【变化】' + deltaText(d) + '。', true);
          if (G.save) G.save();
          if (G.render) G.render();
          showModal('抉择之后', esc(choice.result) +
            '<div style="margin-top:14px;padding:10px 12px;border-radius:10px;background:rgba(138,106,66,.10);font-size:14px">属性变化：' + esc(deltaText(d)) + '</div>');
        });
      })(nodes[i]);
    }
  }
  G.presentAIEvent = presentEvent;

  G.aiEvent = function () {
    var s = G.state;
    if (!s || s.dead || s.pending || busy) return;
    s.flags = s.flags || {};
    var used = s.flags.aiEventCount || 0;
    var now = Date.now();
    if (used >= AI_MAX_PER_LIFE) {
      if (G.toast) G.toast('这一生 AI 抉择已用完（每局最多' + AI_MAX_PER_LIFE + '次）', 'bad');
      return;
    }
    if (now - lastCallAt < AI_COOLDOWN_MS) {
      var wait = Math.ceil((AI_COOLDOWN_MS - (now - lastCallAt)) / 1000);
      if (G.toast) G.toast('AI 大脑冷却中，还需等 ' + wait + ' 秒', 'bad');
      return;
    }
    busy = true;
    lastCallAt = now;
    s.flags.aiEventCount = used + 1;
    showModal('正在为你现编这一段人生…', 'Qwen 小大脑思考中，约需十几秒，请稍候。<br>（等不及可先关闭，抉择编好后会弹出）');
    askAI(buildPrompt(s)).then(function (text) {
      var ev = parseChoiceEvent(text, s);
      if (ev) return ev;
      /* 格式不合格自动重试一次，提示词强调严格格式；网络失败同样重试 */
      return askAI(buildPrompt(s, true)).then(function (text2) {
        return parseChoiceEvent(text2, s) || templateEvent(s);
      });
    }).then(function (ev) {
      busy = false;
      if (G.state !== s || s.dead) return;
      presentEvent(s, ev);
    });
  };
})();
