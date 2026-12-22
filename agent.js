/**
 * FitTracker Pro V4 - AI Coach 智能教练智能体核心模块 (agent.js)
 * 达标任务书"挑战档"三大核心要素：
 *   1. 多轮上下文管理（动态注入用户真实数据 + 滑动窗口裁剪 + 领域安全护栏）
 *   2. 状态流转（AI 输出结构化 JSON 决策 -> 驱动真实业务动作与界面跳转）
 *   3. 结果校验与容错（JSON 提取与 Schema 校验 + 失败重试 1 次 + 18s 超时 + 本地规则引擎强制降级）
 *
 * 密钥安全红线：代码中严禁写死任何 API Key；默认采用免登录免 Key 公开接口，
 * 可选自定义 Key 仅由用户在设置页填入并保存在本地 localStorage 中。
 */

const AICoachAgent = (function () {
  const VALID_ACTIONS = [
    'normal_train',
    'reduce_volume',
    'rest_day',
    'swap_exercise',
    'progress_overload',
    'encouragement'
  ];

  const ACTION_META = {
    normal_train: { label: '正常训练', icon: '⚡', color: '#6C5CE7', btnText: '⚡ 立即进入今日训练' },
    reduce_volume: { label: '降低容量', icon: '📉', color: '#F59E0B', btnText: '📉 一键下调今日组数' },
    rest_day: { label: '主动恢复日', icon: '🧘', color: '#10B981', btnText: '🧘 查看主动恢复方案' },
    swap_exercise: { label: '智能替换动作', icon: '🔄', color: '#3B82F6', btnText: '🔄 打开同肌群替换方案' },
    progress_overload: { label: '渐进加重突破', icon: '🔥', color: '#EC4899', btnText: '🔥 应用加重建议并开练' },
    encouragement: { label: '鼓励与引导', icon: '💬', color: '#8B5CF6', btnText: '✨ 收下鼓励 (+10 XP)' }
  };

  const PHASE_LABELS = {
    IDLE: '待机 · 等待状态汇报',
    ASSESSED: '已评估 · 生成首轮决策',
    ACTION_APPLIED: '已执行 · 方案已联动生效',
    FOLLOW_UP: '多轮追问 · 动态二次调整'
  };

  const REQUEST_TIMEOUT_MS = 18000;
  const MAX_HISTORY_MESSAGES = 8; // 保留最近 4 轮（8 条 user/assistant 消息）防止上下文超长

  // 主备免登录、免 API Key、支持 CORS 的公开接口（实测验证）
  const FREE_ENDPOINTS = [
    {
      id: 'pollinations_primary',
      name: 'Pollinations 免费接口（主）',
      url: 'https://text.pollinations.ai/',
      type: 'pollinations_post'
    },
    {
      id: 'llm7_backup',
      name: 'LLM7 免费接口（备）',
      url: 'https://api.llm7.io/v1/chat/completions',
      type: 'openai_compat',
      model: 'default'
    }
  ];

  // ====== 1. 实时采集用户上下文数据 ======
  function gatherUserContext() {
    const profile = DB.getProfile() || { name: '训练者', experience: 'intermediate', frequency: '4' };
    const recovery = typeof RecoveryEngine !== 'undefined' ? RecoveryEngine.calculateRecovery() : { score: 85, state: 'READY', recommendation: '状态良好', muscles: {} };
    const stats = DB.getStats();
    const prs = DB.getAllPRs();
    const plan = DB.getPlan();
    const todayPlan = plan && plan.days && plan.days.length ? plan.days[0] : null;
    const recentActs = DB.getActivities().slice(-5).map(a => ({
      exercise: a.exercise,
      muscleGroup: a.muscleGroup,
      sets: a.sets,
      maxWeight: a.maxWeight,
      volume: a.volume,
      date: new Date(a.timestamp).toLocaleDateString('zh-CN')
    }));
    const checkin = DB.getTodayCheckIn();
    const aiState = DB.getAIState();

    const fatiguedMuscles = Object.entries(recovery.muscles || {})
      .filter(([, m]) => m.status === 'FATIGUED' || m.percent < 60)
      .map(([k, m]) => `${k}(${m.percent}%)`);

    return {
      profile,
      recovery,
      fatiguedMuscles,
      stats,
      prs,
      todayPlan,
      recentActs,
      checkin,
      aiState
    };
  }

  // ====== 2. 动态组装系统提示词（含真实数据注入 + 领域护栏 + JSON 约束） ======
  function buildSystemPrompt(ctx) {
    const expMap = { beginner: '初学者', intermediate: '中级进阶', advanced: '高阶老手' };
    const prList = Object.entries(ctx.prs).slice(0, 5)
      .map(([k, v]) => `${k}:${v.maxWeight}kg(1RM ${v.max1RM}kg)`)
      .join('、') || '暂无';
    const planSummary = ctx.todayPlan
      ? `${ctx.todayPlan.name}（动作：${ctx.todayPlan.exercises.map(e => `${e.name}[${e.muscleGroup},${e.sets}组×${e.reps}]`).join('、')}）`
      : '尚未生成周计划';
    const recentSummary = ctx.recentActs.length
      ? ctx.recentActs.map(a => `${a.date} ${a.exercise} ${a.sets}组 ${a.maxWeight}kg`).join('；')
      : '近期暂无训练记录';

    return [
      '你是 FitTracker Pro V4 内置的「AI Coach 智能教练」，也是用户陪练伙伴 Buddy 的大脑升级版。',
      '【严格场景与安全限制】',
      '1. 你只服务于健身训练、力量进阶、肌肉恢复、动作替换与基础运动营养场景。',
      '2. 若用户提问与健身无关（如写代码、政治、金融投资、作业代写等）或索要医疗处方/危险减重手段，请礼貌拒绝并引导回健身主题，action 设为 "encouragement"。',
      '3. 禁止虚构用户未记录的成绩；所有建议必须结合下方实时数据。',
      '',
      '【当前用户实时数据】',
      `- 昵称：${ctx.profile.name}｜经验：${expMap[ctx.profile.experience] || ctx.profile.experience}｜频次：每周${ctx.profile.frequency}天`,
      `- 整体恢复评分：${ctx.recovery.score}/100（${ctx.recovery.state}），疲劳肌群：${ctx.fatiguedMuscles.join('、') || '无'}`,
      `- 今日打卡状态：${ctx.checkin ? ctx.checkin.status : '未打卡'}`,
      `- 本周训练：${ctx.stats.weekWorkouts} 次，本周容量：${ctx.stats.weekVolume} kg，今日已练：${ctx.stats.todayWorkouts} 次`,
      `- 个人 PR：${prList}`,
      `- 今日计划：${planSummary}`,
      `- 最近训练：${recentSummary}`,
      `- 当前决策流阶段：${ctx.aiState.phase}（上一动作：${ctx.aiState.lastAction || '无'}）`,
      '',
      '【强制输出格式】',
      '你必须且只能输出一个合法的纯 JSON 对象，严禁输出任何 Markdown 标记或额外文字，结构如下：',
      '{',
      '  "reply": "给用户的中文自然语言回复（60-150字，亲切专业，引用上方真实数据）",',
      '  "action": "必须从以下6个枚举中选其一：normal_train | reduce_volume | rest_day | swap_exercise | progress_overload | encouragement",',
      '  "reason": "简短决策依据（15-40字，说明为什么选该动作）",',
      '  "params": {',
      '    "volumeRatio": 0.75,',
      '    "targetMuscle": "chest|back|legs|shoulders|arms|abs|glutes之一（swap_exercise时必填）",',
      '    "swapReason": "discomfort|no_equipment|too_difficult|variety之一",',
      '    "exerciseName": "目标动作名称（swap_exercise或progress_overload时填写）",',
      '    "deltaWeight": 2.5,',
      '    "recoveryPlan": ["主动恢复步骤1", "主动恢复步骤2", "主动恢复步骤3"]',
      '  },',
      '  "nextSuggestions": ["用户下一步可追问的简短选项1", "选项2"]',
      '}'
    ].join('\n');
  }

  // ====== 3. 多轮上下文窗口裁剪 ======
  function buildMessages(userMessage, ctx, history, formatReminder = false) {
    const messages = [{ role: 'system', content: buildSystemPrompt(ctx) }];

    const recent = (history || [])
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .slice(-MAX_HISTORY_MESSAGES);

    recent.forEach(m => {
      if (m.role === 'assistant' && m.decision) {
        // 将历史助手回合序列化为紧凑决策摘要，节省 token 同时保留状态连续性
        messages.push({
          role: 'assistant',
          content: JSON.stringify({
            reply: m.decision.reply,
            action: m.decision.action,
            reason: m.decision.reason
          })
        });
      } else {
        messages.push({ role: m.role, content: String(m.content || '').slice(0, 400) });
      }
    });

    messages.push({ role: 'user', content: userMessage });

    if (formatReminder) {
      messages.push({
        role: 'system',
        content: '上一次输出未通过 JSON 校验。请务必只输出一个合法纯 JSON 对象，包含 reply、action、reason、params、nextSuggestions 字段，不要任何代码块或多余文字。'
      });
    }

    return messages;
  }

  // ====== 4. 结构化 JSON 提取与 Schema 校验 ======
  function extractAndValidateDecision(rawText) {
    if (!rawText || typeof rawText !== 'string') {
      return { valid: false, error: '返回内容为空' };
    }

    // 去除模型可能输出的 <think>...</think> 思考块与 Markdown 代码块包裹
    let cleaned = rawText
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      return { valid: false, error: '未检测到合法 JSON 对象边界' };
    }

    const jsonStr = cleaned.slice(firstBrace, lastBrace + 1);
    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      return { valid: false, error: `JSON 语法解析失败: ${e.message}` };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: '解析结果非对象' };
    }
    if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
      return { valid: false, error: '缺少有效 reply 字段' };
    }
    if (!VALID_ACTIONS.includes(parsed.action)) {
      return { valid: false, error: `action 枚举非法: ${parsed.action}` };
    }
    if (typeof parsed.reason !== 'string' || !parsed.reason.trim()) {
      parsed.reason = '综合你的当前恢复状态与训练记录得出建议';
    }
    if (!parsed.params || typeof parsed.params !== 'object') {
      parsed.params = {};
    }
    if (!Array.isArray(parsed.nextSuggestions) || !parsed.nextSuggestions.length) {
      parsed.nextSuggestions = getDefaultFollowUps(parsed.action);
    } else {
      parsed.nextSuggestions = parsed.nextSuggestions.slice(0, 3).map(s => String(s).slice(0, 24));
    }

    return { valid: true, decision: parsed };
  }

  function getDefaultFollowUps(action) {
    switch (action) {
      case 'rest_day':
        return ['还是想轻量练一会，帮我降容量', '明天应该练什么部位？'];
      case 'reduce_volume':
        return ['把组数再降一点到60%', '有某个动作不舒服想替换'];
      case 'swap_exercise':
        return ['换完后直接开始今日训练', '今天干脆降低容量练吧'];
      case 'progress_overload':
        return ['有点担心太重，还是稳妥正常练', '帮我看看其他动作能加重吗'];
      case 'normal_train':
        return ['我今天状态爆棚，能加重吗？', '如果某个动作器械被占了怎么办'];
      default:
        return ['帮我评估今天适合练什么', '我今天有点累，要降容量吗？'];
    }
  }

  // ====== 5. 带超时的 HTTP 请求封装 ======
  async function fetchWithTimeout(url, options, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      return resp;
    } catch (err) {
      clearTimeout(timer);
      if (err && err.name === 'AbortError') {
        throw new Error(`请求超时（>${Math.round(timeoutMs / 1000)}秒）`);
      }
      throw err;
    }
  }

  // ====== 6. 调用外部 AI 接口（自定义 Key -> 主免登录接口 -> 备免登录接口） ======
  async function callSingleEndpoint(endpoint, messages) {
    if (endpoint.type === 'pollinations_post') {
      const resp = await fetchWithTimeout(endpoint.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, private: true })
      });
      const text = await resp.text();
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 120)}`);
      }
      // Pollinations POST 根路径直接返回文本或 OpenAI JSON
      try {
        const maybeObj = JSON.parse(text);
        if (maybeObj && maybeObj.choices && maybeObj.choices[0]?.message?.content) {
          return maybeObj.choices[0].message.content;
        }
      } catch (_) {}
      return text;
    }

    // OpenAI 兼容格式（自定义 Key 或 LLM7 备用接口）
    const headers = { 'Content-Type': 'application/json' };
    if (endpoint.apiKey) {
      headers['Authorization'] = `Bearer ${endpoint.apiKey}`;
    }
    const resp = await fetchWithTimeout(endpoint.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: endpoint.model || 'default',
        messages,
        temperature: 0.4
      })
    });
    const text = await resp.text();
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}: ${text.slice(0, 120)}`);
    }
    const data = JSON.parse(text);
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('接口返回缺少 choices[0].message.content');
    return content;
  }

  async function requestOnlineDecision(userMessage, ctx, history) {
    const config = DB.getAIConfig();
    if (config.mode === 'local') {
      return { ok: false, reason: '用户已选择仅本地离线模式', mode: 'local' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, reason: '当前处于离线断网状态', mode: 'local' };
    }

    // 组装候选接口链：若用户自填了 Key 与 Base URL，则优先使用自定义接口
    const chain = [];
    if (config.customBaseUrl && config.customApiKey) {
      chain.push({
        id: 'custom_user_api',
        name: '用户自定义 API',
        url: config.customBaseUrl.trim(),
        type: 'openai_compat',
        model: (config.customModel || 'gpt-4o-mini').trim(),
        apiKey: config.customApiKey.trim()
      });
    }
    chain.push(...FREE_ENDPOINTS);

    const errors = [];
    for (const ep of chain) {
      // 最多尝试 2 次：首次正常调用，若仅 JSON 校验失败则附带格式提醒重试 1 次
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const msgs = buildMessages(userMessage, ctx, history, attempt === 1);
          const raw = await callSingleEndpoint(ep, msgs);
          const check = extractAndValidateDecision(raw);
          if (check.valid) {
            return {
              ok: true,
              decision: check.decision,
              mode: ep.id === 'custom_user_api' ? 'custom' : 'online',
              providerName: ep.name,
              retried: attempt === 1
            };
          }
          errors.push(`${ep.name}(第${attempt + 1}次校验失败): ${check.error}`);
        } catch (err) {
          errors.push(`${ep.name}: ${err.message}`);
          break; // 网络/HTTP 错误直接切换下一个备用接口，不重复撞同一个失败端点
        }
      }
    }

    return { ok: false, reason: errors.join(' | '), mode: 'local' };
  }

  // ====== 7. 强制离线兜底：多轮感知本地规则决策引擎 ======
  function localRuleEngineFallback(userMessage, ctx) {
    const text = String(userMessage || '').trim();
    const lower = text.toLowerCase();
    const score = ctx.recovery.score;
    const todayPlan = ctx.todayPlan;
    const firstEx = todayPlan && todayPlan.exercises && todayPlan.exercises[0] ? todayPlan.exercises[0] : null;

    // 7.1 场景边界与安全拦截（非健身/危险医疗问题）
    const offTopicPatterns = /(写代码|python|java|股票|比特币|彩票|政治|总统|写论文|高数|解方程|翻译|天气预报|吃什么药|处方药|断食七天|催吐)/i;
    if (offTopicPatterns.test(text)) {
      return {
        reply: `我是你的专属健身教练 AI Coach，只负责力量训练、计划调整与肌肉恢复建议哦～${ctx.profile.name}，目前你的身体恢复评分为 ${score}/100，可以告诉我今天的状态，我来帮你安排训练！`,
        action: 'encouragement',
        reason: '触发健身领域护栏，礼貌拒绝无关或高风险话题并引导回归训练',
        params: {},
        nextSuggestions: ['我今天状态不错，准备开练', '最近有点累，帮我看看恢复评分']
      };
    }

    // 7.2 识别目标肌群
    const muscleMap = [
      { key: 'shoulders', kw: /(肩|三角肌|推举|侧平举)/ },
      { key: 'legs', kw: /(腿|膝|深蹲|股四|腿举|下肢)/ },
      { key: 'chest', kw: /(胸|卧推|飞鸟|俯卧撑)/ },
      { key: 'back', kw: /(背|腰|引体|划船|下拉)/ },
      { key: 'arms', kw: /(手|臂|肘|腕|弯举|二头|三头)/ },
      { key: 'glutes', kw: /(臀|髋|臀推)/ },
      { key: 'abs', kw: /(腹|核心|平板)/ }
    ];
    let detectedMuscle = firstEx ? firstEx.muscleGroup : 'chest';
    for (const m of muscleMap) {
      if (m.kw.test(text)) {
        detectedMuscle = m.key;
        break;
      }
    }
    const matchedEx = (todayPlan?.exercises || []).find(e => e.muscleGroup === detectedMuscle) || firstEx;

    // 7.3 关节不适 / 器械被占 / 难度高 -> swap_exercise
    if (/(不舒服|疼|痛|伤|酸痛.*换|换.*动作|替换|器械.*占|没器械|在家|太难|做不了)/.test(text)) {
      let swapReason = 'variety';
      if (/(不舒服|疼|痛|伤)/.test(text)) swapReason = 'discomfort';
      else if (/(器械|占|在家|哑铃|徒手)/.test(text)) swapReason = 'no_equipment';
      else if (/(太难|做不了)/.test(text)) swapReason = 'too_difficult';

      const targetName = matchedEx ? matchedEx.name : '杠铃平板卧推';
      const alts = typeof getSmartAlternatives === 'function' ? getSmartAlternatives(targetName, detectedMuscle, swapReason) : [];
      const topAlt = alts[0] ? alts[0].name : '同肌群低负荷替代动作';

      return {
        reply: `收到！为了保护关节并保持训练连贯性，建议将「${targetName}」替换为更友好的「${topAlt}」（匹配度 ${alts[0]?.matchScore || 92}%）。你可以点击下方按钮直接查看全部同肌群替代方案并一键替换进今日计划。`,
        action: 'swap_exercise',
        reason: `用户反馈${swapReason === 'discomfort' ? '部位不适' : swapReason === 'no_equipment' ? '器械受限' : '需替换动作'}，调用智能替换引擎`,
        params: {
          targetMuscle: detectedMuscle,
          exerciseName: targetName,
          swapReason
        },
        nextSuggestions: ['换完动作后降低今天总组数', '直接按替换后的计划开练']
      };
    }

    // 7.4 极度疲劳 / 睡眠极差 / 想休息 -> rest_day（但若用户明确追问"还是想练/降容量"则转 reduce_volume）
    const insistsTraining = /(还是想练|不想休|降容量|减组数|少练|轻量|60%|70%|减半)/.test(text);
    if (!insistsTraining && (/(睡.*(3|4|5)小时|失眠|通宵|熬夜|太累|完全没力|发烧|感冒|休息日|不想练)/.test(text) || score < 45)) {
      return {
        reply: `${ctx.profile.name}，你当前恢复评分为 ${score}/100${ctx.fatiguedMuscles.length ? `（疲劳部位：${ctx.fatiguedMuscles.join('、')}）` : ''}，结合你的反馈，硬撑高强度训练反而容易受伤。今天强烈建议转为「主动恢复日」，做 15 分钟拉伸与泡沫轴放松，好好睡一觉比硬练更涨力量！`,
        action: 'rest_day',
        reason: `恢复分 ${score}/100 或存在明显睡眠不足/疲劳信号，优先安排主动恢复`,
        params: {
          recoveryPlan: [
            '10 分钟全身泡沫轴筋膜放松（重点滚动紧张大肌群）',
            '15 分钟静态拉伸 + 胸椎/髋关节灵活性练习',
            '20 分钟低心率散步，今晚提前 45 分钟入睡并补充足量水分'
          ]
        },
        nextSuggestions: ['还是想轻量练一会，帮我降容量', '那明天适合练什么？']
      };
    }

    // 7.5 状态饱满 / 想加重 / 突破 PR -> progress_overload（显式意图优先于被动恢复分阈值）
    if (/(加重|突破|pr|状态(好|饱满|拉满|爆棚)|精力充沛|想冲|加重量|进阶)/i.test(text)) {
      const targetName = matchedEx ? matchedEx.name : '杠铃平板卧推';
      const targetReps = matchedEx ? matchedEx.reps : '8-10';
      const sug = typeof ProgressionEngine !== 'undefined' ? ProgressionEngine.calculateNextSuggestion(targetName, targetReps) : { suggestedWeight: 52.5, deltaWeight: 2.5, reason: '状态极佳适合小幅渐进超负荷' };
      const delta = sug.deltaWeight > 0 ? sug.deltaWeight : 2.5;
      const targetW = sug.deltaWeight > 0 ? sug.suggestedWeight : (sug.suggestedWeight + 2.5);

      return {
        reply: `太棒了！你当前恢复评分为 ${score}/100，针对今日核心动作「${targetName}」，结合历史表现建议尝试加重 +${delta}kg（目标 ${targetW}kg，${targetReps} 次），热身充分后专注最后 2 组的向心爆发力！`,
        action: 'progress_overload',
        reason: `用户明确提出进阶突破需求，对接 ProgressionEngine 给出 +${delta}kg 建议`,
        params: {
          exerciseName: targetName,
          suggestedWeight: targetW,
          deltaWeight: delta
        },
        nextSuggestions: ['有点担心太重，还是正常练吧', '我想换个动作练这个部位']
      };
    }

    // 7.6 轻中度疲劳 / 要求降容量 / 再降一点 -> reduce_volume
    if (insistsTraining || /(有点累|略累|酸|疲惫|状态一般|时间不够|赶时间)/.test(text) || (score >= 45 && score < 70)) {
      const ratio = /(60%|减半|再降|轻量)/.test(text) ? 0.6 : 0.75;
      return {
        reply: `明白！既想保持训练习惯又不想过度消耗，我建议今天执行「减量训练」：将今日计划（${todayPlan ? todayPlan.name : '今日训练'}）的各动作组数下调至约 ${Math.round(ratio * 100)}%，保留 2-3 次余力（RIR 2-3），只追求动作标准与泵感。点击下方按钮我立刻帮你自动改好今日组数！`,
        action: 'reduce_volume',
        reason: `结合当前恢复分 ${score}/100 与用户体感，执行 ${Math.round(ratio * 100)}% 减容方案`,
        params: { volumeRatio: ratio },
        nextSuggestions: ['把组数再降一点到60%', '有某个动作不舒服想替换', '改好了，现在就开练']
      };
    }

    // (已前置处理 progress_overload)
    if (false) {
      const targetName = matchedEx ? matchedEx.name : '杠铃平板卧推';
      const targetReps = matchedEx ? matchedEx.reps : '8-10';
      const sug = typeof ProgressionEngine !== 'undefined' ? ProgressionEngine.calculateNextSuggestion(targetName, targetReps) : { suggestedWeight: 52.5, deltaWeight: 2.5, reason: '状态极佳适合小幅渐进超负荷' };
      const delta = sug.deltaWeight > 0 ? sug.deltaWeight : 2.5;
      const targetW = sug.deltaWeight > 0 ? sug.suggestedWeight : (sug.suggestedWeight + 2.5);

      return {
        reply: `太棒了！你当前恢复评分高达 ${score}/100，正是突破的好时机！针对今日核心动作「${targetName}」，结合历史表现建议尝试加重 +${delta}kg（目标 ${targetW}kg，${targetReps} 次），热身充分后专注最后 2 组的向心爆发力！`,
        action: 'progress_overload',
        reason: `恢复分 ${score}/100 且用户状态饱满，对接 ProgressionEngine 给出 +${delta}kg 进阶建议`,
        params: {
          exerciseName: targetName,
          suggestedWeight: targetW,
          deltaWeight: delta
        },
        nextSuggestions: ['有点担心太重，还是正常练吧', '我想换个动作练这个部位']
      };
    }

    // 7.7 准备开练 / 正常推进 -> normal_train
    if (/(开练|开始|正常练|按计划|没问题|准备好了|今天练什么|评估)/.test(text) || score >= 75) {
      return {
        reply: `${ctx.profile.name}，你目前的恢复评分为 ${score}/100（${ctx.recovery.state}），本周已完成 ${ctx.stats.weekWorkouts} 次训练（容量 ${ctx.stats.weekVolume}kg）。身体已完全就绪，建议按计划执行「${todayPlan ? todayPlan.name : '今日训练'}」，点击下方按钮即可直接进入全屏训练模式！`,
        action: 'normal_train',
        reason: `恢复评分 ${score}/100 达到 READY 标准，适合按原计划正常训练`,
        params: {},
        nextSuggestions: ['我状态爆棚，今天能加重吗？', '我某个部位有点酸，想降点容量']
      };
    }

    // 7.8 默认鼓励与引导
    return {
      reply: `收到啦 ${ctx.profile.name}！你当前恢复评分为 ${score}/100。可以告诉我你昨晚睡得怎么样、有没有哪个部位酸痛，或者今天想冲重量还是轻松练，我来为你动态决策今日方案！`,
      action: 'encouragement',
      reason: '信息尚不完整，引导用户补充体感以启动晨间决策流',
      params: {},
      nextSuggestions: ['昨晚只睡4小时，今天腿很酸', '状态拉满，想突破重量', '右肩有点不舒服想换动作']
    };
  }

  // ====== 8. 核心对话入口（维护多轮历史 + 状态机流转） ======
  async function sendMessage(userText) {
    const cleanText = String(userText || '').trim();
    if (!cleanText) throw new Error('请输入你今天的身体状态或训练问题');

    const ctx = gatherUserContext();
    const history = DB.getAIChatHistory();

    // 先写入用户消息
    const userMsg = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: cleanText,
      timestamp: Date.now()
    };
    history.push(userMsg);

    // 尝试在线接口（主 -> 备），失败则强制降级本地规则引擎
    const onlineRes = await requestOnlineDecision(cleanText, ctx, history.slice(0, -1));
    let decision;
    let mode;
    let metaNote = '';

    if (onlineRes.ok) {
      decision = onlineRes.decision;
      mode = onlineRes.mode;
      metaNote = `${onlineRes.providerName}${onlineRes.retried ? '（格式校验重试后成功）' : ''}`;
    } else {
      decision = localRuleEngineFallback(cleanText, ctx);
      mode = 'local';
      metaNote = `本地智能模式（${onlineRes.reason.slice(0, 60)}）`;
    }

    // 状态机推进：IDLE -> ASSESSED -> FOLLOW_UP
    const prevState = DB.getAIState();
    const nextPhase = prevState.phase === 'IDLE' ? 'ASSESSED' : 'FOLLOW_UP';
    const newState = {
      ...prevState,
      phase: nextPhase,
      lastAction: decision.action,
      lastDecision: decision,
      lastMode: mode,
      turnCount: (prevState.turnCount || 0) + 1,
      updatedAt: Date.now()
    };
    DB.saveAIState(newState);

    const assistantMsg = {
      id: `msg_${Date.now()}_a`,
      role: 'assistant',
      content: decision.reply,
      decision,
      mode,
      metaNote,
      executed: false,
      timestamp: Date.now()
    };
    history.push(assistantMsg);
    DB.saveAIChatHistory(history);

    return { userMsg, assistantMsg, state: newState, mode, metaNote };
  }

  // ====== 9. 执行 AI 决策驱动的真实业务动作 ======
  function executeDecisionAction(decision, msgId) {
    if (!decision || !VALID_ACTIONS.includes(decision.action)) {
      return { ok: false, message: '无效决策动作' };
    }

    const plan = DB.getPlan();
    const todayPlan = plan && plan.days && plan.days.length ? plan.days[0] : null;
    const params = decision.params || {};
    let result = { ok: true, action: decision.action, summary: '' };

    switch (decision.action) {
      case 'reduce_volume': {
        const ratio = Math.min(0.9, Math.max(0.5, Number(params.volumeRatio) || 0.75));
        const adj = DB.applyPlanVolumeAdjustment(1, ratio);
        if (!adj.ok) {
          result = { ok: false, action: 'reduce_volume', summary: '尚未生成周计划，请先完成建档问卷。' };
        } else {
          result = {
            ok: true,
            action: 'reduce_volume',
            summary: `已将今日「${adj.dayName}」总组数从 ${adj.beforeSets} 组下调至 ${adj.afterSets} 组（${Math.round(ratio * 100)}%），并保留一键恢复原计划功能。`,
            detail: adj
          };
        }
        break;
      }

      case 'rest_day': {
        if (!DB.getTodayCheckIn()) {
          DB.saveTodayCheckIn('sleep_poor');
        }
        const recoveryPlan = Array.isArray(params.recoveryPlan) && params.recoveryPlan.length
          ? params.recoveryPlan
          : [
              '10 分钟全身泡沫轴筋膜放松',
              '15 分钟静态拉伸与呼吸放松',
              '20 分钟低强度散步，保证今夜充足睡眠'
            ];
        result = {
          ok: true,
          action: 'rest_day',
          summary: '已为你生成今日主动恢复方案并同步更新身体恢复状态。',
          recoveryPlan
        };
        break;
      }

      case 'swap_exercise': {
        const targetMuscle = params.targetMuscle || (todayPlan?.exercises?.[0]?.muscleGroup) || 'chest';
        let exIdx = 0;
        let targetEx = todayPlan?.exercises?.[0] || null;
        if (todayPlan && todayPlan.exercises) {
          const foundIdx = todayPlan.exercises.findIndex(e =>
            (params.exerciseName && e.name === params.exerciseName) || e.muscleGroup === targetMuscle
          );
          if (foundIdx >= 0) {
            exIdx = foundIdx;
            targetEx = todayPlan.exercises[foundIdx];
          }
        }
        const swapReason = ['discomfort', 'no_equipment', 'too_difficult', 'variety'].includes(params.swapReason)
          ? params.swapReason
          : 'discomfort';
        result = {
          ok: true,
          action: 'swap_exercise',
          summary: `已定位动作「${targetEx ? targetEx.name : (params.exerciseName || '目标动作')}」，即将打开智能替换弹窗。`,
          swapTarget: {
            dayNum: todayPlan ? todayPlan.day : 1,
            exIdx,
            exerciseName: targetEx ? targetEx.name : (params.exerciseName || '杠铃平板卧推'),
            muscleGroup: targetEx ? targetEx.muscleGroup : targetMuscle,
            swapReason
          }
        };
        break;
      }

      case 'progress_overload': {
        const targetEx = (todayPlan?.exercises || []).find(e => e.name === params.exerciseName) || todayPlan?.exercises?.[0];
        const exName = targetEx ? targetEx.name : (params.exerciseName || '杠铃平板卧推');
        const sug = typeof ProgressionEngine !== 'undefined'
          ? ProgressionEngine.calculateNextSuggestion(exName, targetEx?.reps || '8-10')
          : { suggestedWeight: 52.5, deltaWeight: 2.5, reason: '渐进超负荷建议' };
        const delta = Number(params.deltaWeight) || (sug.deltaWeight > 0 ? sug.deltaWeight : 2.5);
        result = {
          ok: true,
          action: 'progress_overload',
          summary: `已为「${exName}」锁定今日进阶目标（+${delta}kg），准备进入训练模式！`,
          overloadInfo: { exerciseName: exName, deltaWeight: delta, suggestedWeight: sug.suggestedWeight, dayPlan: todayPlan }
        };
        break;
      }

      case 'normal_train': {
        result = {
          ok: true,
          action: 'normal_train',
          summary: `状态就绪！即将开启「${todayPlan ? todayPlan.name : '今日训练'}」。`,
          dayPlan: todayPlan
        };
        break;
      }

      case 'encouragement':
      default: {
        if (typeof CompanionEngine !== 'undefined') {
          CompanionEngine.addXP(10, '与 AI Coach 互动');
        }
        result = {
          ok: true,
          action: 'encouragement',
          summary: '已收下 AI Coach 鼓励，Buddy 获得 +10 XP！'
        };
        break;
      }
    }

    // 推进状态机至 ACTION_APPLIED 并标记该消息已执行
    if (result.ok) {
      const state = DB.getAIState();
      state.phase = 'ACTION_APPLIED';
      state.activeAdjustment = {
        action: decision.action,
        summary: result.summary,
        timestamp: Date.now()
      };
      DB.saveAIState(state);

      if (msgId) {
        const hist = DB.getAIChatHistory();
        const item = hist.find(m => m.id === msgId);
        if (item) {
          item.executed = true;
          DB.saveAIChatHistory(hist);
        }
      }
    }

    return result;
  }

  // ====== 10. 设置页连通性自测 ======
  async function testConnection() {
    const ctx = gatherUserContext();
    const res = await requestOnlineDecision('请用一句话确认连通性并输出 normal_train 决策', ctx, []);
    return res;
  }

  function clearConversation() {
    DB.clearAIChatHistory();
    DB.resetAIState();
  }

  return {
    VALID_ACTIONS,
    ACTION_META,
    PHASE_LABELS,
    FREE_ENDPOINTS,
    gatherUserContext,
    buildSystemPrompt,
    extractAndValidateDecision,
    localRuleEngineFallback,
    sendMessage,
    executeDecisionAction,
    testConnection,
    clearConversation
  };
})();

window.AICoachAgent = AICoachAgent;
