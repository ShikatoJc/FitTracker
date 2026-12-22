/**
 * FitTracker Pro V4 - 离线数据存储与计算层 (data.js) — 完整兼容 V3 数据并新增 V4 AI 智能体存储
 */

const DB = (function () {
  const KEYS = {
    profiles: 'fittracker_profiles',
    active: 'fittracker_active_profile',
    activities: 'fittracker_activities',
    plan: 'fittracker_plan',
    prs: 'fittracker_prs',
    metrics: 'fittracker_body_metrics',
    photos: 'fittracker_progress_photos',
    companion: 'fittracker_companion',
    checkins: 'fittracker_daily_checkins',
    aiChat: 'fittracker_v4_ai_chat',
    aiConfig: 'fittracker_v4_ai_config',
    aiState: 'fittracker_v4_ai_state',
    planBackup: 'fittracker_v4_plan_backup'
  };

  const read = (key, fallback) => {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (_) {
      return fallback;
    }
  };

  const write = (key, val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (_) {
      return false;
    }
  };

  const id = prefix => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const dateStart = d => {
    const x = new Date(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  };

  // --- 用户档案 ---
  function getProfiles() { return read(KEYS.profiles, []); }
  function getActiveProfileId() { return localStorage.getItem(KEYS.active) || (getProfiles()[0] || {}).id || null; }
  function getProfile() { return getProfiles().find(p => p.id === getActiveProfileId()) || null; }

  function saveProfile(profile) {
    if (!profile || typeof profile !== 'object') return false;
    const profiles = getProfiles();
    const record = {
      ...profile,
      id: profile.id || id('user'),
      createdAt: profile.createdAt || Date.now()
    };
    const idx = profiles.findIndex(p => p.id === record.id);
    if (idx >= 0) profiles[idx] = record;
    else profiles.push(record);
    write(KEYS.profiles, profiles);
    localStorage.setItem(KEYS.active, record.id);
    return record;
  }

  function setActiveProfile(userId) {
    if (getProfiles().some(p => p.id === userId)) {
      localStorage.setItem(KEYS.active, userId);
      return true;
    }
    return false;
  }

  // --- 力量计算 ---
  function calc1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  // --- 训练记录 ---
  function getAllActivities() { return read(KEYS.activities, []); }
  function getActivities(userId = getActiveProfileId()) {
    return getAllActivities().filter(a => !a.userId || a.userId === userId);
  }

  function addActivity(activity) {
    if (!activity || !activity.exercise) return false;
    const items = getAllActivities();
    const timestamp = activity.timestamp || (activity.date ? dateStart(`${activity.date}T12:00:00`) : Date.now());

    const setsDetail = Array.isArray(activity.setsDetail) && activity.setsDetail.length > 0
      ? activity.setsDetail.map((s, i) => ({
          setNum: i + 1,
          weight: Number(s.weight) || 0,
          reps: Number(s.reps) || 0,
          rir: s.rir !== undefined ? s.rir : 2,
          rpe: s.rpe !== undefined ? s.rpe : 8,
          completed: s.completed !== undefined ? s.completed : true
        }))
      : [{
          setNum: 1,
          weight: Number(activity.weight) || 0,
          reps: Number(activity.reps) || 10,
          rir: 2,
          rpe: 8,
          completed: true
        }];

    let totalVolume = 0;
    let max1RM = 0;
    let maxWeight = 0;
    setsDetail.forEach(s => {
      totalVolume += s.weight * s.reps;
      if (s.weight > maxWeight) maxWeight = s.weight;
      const est = calc1RM(s.weight, s.reps);
      if (est > max1RM) max1RM = est;
    });

    const prCheck = checkAndRecordPR(activity.exercise, maxWeight, max1RM, timestamp);

    const record = {
      id: id('act'),
      userId: getActiveProfileId(),
      timestamp,
      muscleGroup: activity.muscleGroup || 'general',
      muscleGroupName: activity.muscleGroupName || '',
      exercise: activity.exercise,
      sets: setsDetail.length,
      reps: setsDetail.map(s => s.reps).join('-') || String(activity.reps || 10),
      setsDetail,
      volume: totalVolume,
      estimated1RM: max1RM,
      maxWeight,
      isPR: prCheck.isNewPR,
      prType: prCheck.prType,
      source: activity.source || 'manual',
      planDay: activity.planDay || null
    };

    items.push(record);
    write(KEYS.activities, items);

    // 联动发放 Companion XP
    if (window.CompanionEngine) {
      const earnedXP = setsDetail.length * 5 + (prCheck.isNewPR ? 100 : 0) + 15;
      CompanionEngine.addXP(earnedXP, `完成动作：${activity.exercise}`);
    }

    return record;
  }

  // --- PR 记录 ---
  function getAllPRs(userId = getActiveProfileId()) {
    const all = read(KEYS.prs, {});
    return all[userId] || {};
  }

  function checkAndRecordPR(exerciseName, weight, est1RM, timestamp = Date.now()) {
    const userId = getActiveProfileId();
    const allPRs = read(KEYS.prs, {});
    if (!allPRs[userId]) allPRs[userId] = {};
    const curPR = allPRs[userId][exerciseName] || { maxWeight: 0, max1RM: 0, date: timestamp };

    let isNewPR = false;
    let prType = null;
    let delta = 0;

    if (weight > curPR.maxWeight && curPR.maxWeight > 0) {
      isNewPR = true;
      prType = 'weight';
      delta = weight - curPR.maxWeight;
    } else if (est1RM > curPR.max1RM && curPR.max1RM > 0) {
      isNewPR = true;
      prType = '1rm';
      delta = Math.round((est1RM - curPR.max1RM) * 10) / 10;
    }

    if (weight > curPR.maxWeight || est1RM > curPR.max1RM) {
      allPRs[userId][exerciseName] = {
        maxWeight: Math.max(weight, curPR.maxWeight),
        max1RM: Math.max(est1RM, curPR.max1RM),
        date: timestamp
      };
      write(KEYS.prs, allPRs);
    }

    return { isNewPR, prType, delta, currentPR: allPRs[userId][exerciseName] };
  }

  // --- 8 周历史 ---
  function getExerciseHistory(exerciseName) {
    const activities = getActivities()
      .filter(a => a.exercise === exerciseName)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (!activities.length) return null;

    let best1RM = 0;
    let bestWeight = 0;
    let bestVolume = 0;

    activities.forEach(a => {
      if ((a.estimated1RM || 0) > best1RM) best1RM = a.estimated1RM;
      if ((a.maxWeight || 0) > bestWeight) bestWeight = a.maxWeight;
      if ((a.volume || 0) > bestVolume) bestVolume = a.volume;
    });

    const eightWeeksAgo = Date.now() - 8 * 7 * 86400000;
    const recentActivities = activities.filter(a => a.timestamp >= eightWeeksAgo);

    let progressPercent = 0;
    if (recentActivities.length >= 2) {
      const first1RM = recentActivities[0].estimated1RM || 1;
      const latest1RM = recentActivities[recentActivities.length - 1].estimated1RM || first1RM;
      progressPercent = Math.round(((latest1RM - first1RM) / first1RM) * 1000) / 10;
    }

    return {
      exerciseName,
      totalSessions: activities.length,
      best1RM,
      bestWeight,
      bestVolume,
      progressPercent,
      latestRecord: activities[activities.length - 1],
      history: activities.map(a => ({
        timestamp: a.timestamp,
        dateStr: new Date(a.timestamp).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }),
        weight: a.maxWeight || (a.setsDetail?.[0]?.weight || 0),
        estimated1RM: a.estimated1RM || 0,
        volume: a.volume || 0,
        setsDetail: a.setsDetail || []
      }))
    };
  }

  function getTodayActivities() {
    const today = dateStart(new Date());
    return getActivities().filter(a => a.timestamp >= today && a.timestamp < today + 86400000);
  }

  function getStats() {
    const all = getActivities();
    const today = dateStart(new Date());
    const week = Date.now() - 7 * 86400000;
    const todayActs = all.filter(a => a.timestamp >= today && a.timestamp < today + 86400000);
    const weekActs = all.filter(a => a.timestamp >= week);

    return {
      totalWorkouts: all.length,
      todayWorkouts: todayActs.length,
      weekWorkouts: weekActs.length,
      totalVolume: all.reduce((sum, a) => sum + (a.volume || 0), 0),
      weekVolume: weekActs.reduce((sum, a) => sum + (a.volume || 0), 0),
      todayGroups: [...new Set(todayActs.map(a => a.muscleGroup))]
    };
  }

  // --- 计划 ---
  function savePlan(plan) {
    if (!plan || !Array.isArray(plan.days)) return false;
    const plans = read(KEYS.plan, {});
    plans[getActiveProfileId()] = plan;
    return write(KEYS.plan, plans);
  }

  function getPlan() {
    const plans = read(KEYS.plan, null);
    if (plans && !Array.isArray(plans.days)) return plans[getActiveProfileId()] || null;
    return plans;
  }

  function clearPlan() {
    const plans = read(KEYS.plan, {});
    delete plans[getActiveProfileId()];
    return write(KEYS.plan, plans);
  }

  // --- 身体指标与照片 ---
  function getBodyMetrics(userId = getActiveProfileId(), range = 'all') {
    const all = read(KEYS.metrics, []);
    let userMetrics = all.filter(m => !m.userId || m.userId === userId).sort((a, b) => a.timestamp - b.timestamp);
    if (range !== 'all') {
      const now = Date.now();
      const rangeDays = range === '7D' ? 7 : range === '30D' ? 30 : range === '90D' ? 90 : range === '1Y' ? 365 : 30;
      userMetrics = userMetrics.filter(m => m.timestamp >= now - rangeDays * 86400000);
    }
    return userMetrics;
  }

  function addBodyMetric(metric) {
    const all = read(KEYS.metrics, []);
    const record = {
      id: id('metric'),
      userId: getActiveProfileId(),
      timestamp: metric.timestamp || Date.now(),
      weight: metric.weight !== undefined && metric.weight !== '' ? Number(metric.weight) : null,
      bodyFat: metric.bodyFat !== undefined && metric.bodyFat !== '' ? Number(metric.bodyFat) : null,
      waist: metric.waist !== undefined && metric.waist !== '' ? Number(metric.waist) : null,
      chest: metric.chest !== undefined && metric.chest !== '' ? Number(metric.chest) : null,
      hips: metric.hips !== undefined && metric.hips !== '' ? Number(metric.hips) : null,
      armLeft: metric.armLeft !== undefined && metric.armLeft !== '' ? Number(metric.armLeft) : null,
      armRight: metric.armRight !== undefined && metric.armRight !== '' ? Number(metric.armRight) : null,
      thigh: metric.thigh !== undefined && metric.thigh !== '' ? Number(metric.thigh) : null
    };
    all.push(record);
    write(KEYS.metrics, all);

    if (window.CompanionEngine) {
      CompanionEngine.addXP(30, '记录身体指标');
    }
    return record;
  }

  function getProgressPhotos(userId = getActiveProfileId()) {
    const all = read(KEYS.photos, []);
    return all.filter(p => !p.userId || p.userId === userId).sort((a, b) => b.timestamp - a.timestamp);
  }

  function addProgressPhoto(photo) {
    const all = read(KEYS.photos, []);
    const record = {
      id: id('photo'),
      userId: getActiveProfileId(),
      timestamp: photo.timestamp || Date.now(),
      type: photo.type || 'front',
      dataUrl: photo.dataUrl,
      note: photo.note || ''
    };
    all.push(record);
    write(KEYS.photos, all);

    if (window.CompanionEngine) {
      CompanionEngine.addXP(50, '上传身材进度照片');
    }
    return record;
  }

  function deleteProgressPhoto(photoId) {
    let all = read(KEYS.photos, []);
    all = all.filter(p => p.id !== photoId);
    write(KEYS.photos, all);
    return true;
  }

  // --- P1.5 Companion 陪练伙伴数据持久化 ---
  function getCompanion(userId = getActiveProfileId()) {
    const all = read(KEYS.companion, {});
    if (all[userId]) return all[userId];

    // 默认初始 Buddy
    const initial = {
      companionId: id('buddy'),
      userId,
      name: '小燃 (Spark)',
      evolutionPath: 'Balanced Form',
      stage: 'egg', // egg, baby, young, teen, adult, final
      level: 1,
      xp: 0,
      growthScore: 0,
      growthPercent: 0,
      mood: 'happy', // happy, excited, celebrating, missing, sleepy, proud
      lastInteraction: Date.now(),
      unlockedForms: ['egg'],
      milestones: [
        { title: '与伙伴初次相遇', date: Date.now(), icon: '🥚', desc: '开启了属于你们的专属蜕变之旅' }
      ]
    };
    all[userId] = initial;
    write(KEYS.companion, all);
    return initial;
  }

  function saveCompanion(companion) {
    if (!companion) return false;
    const all = read(KEYS.companion, {});
    const userId = companion.userId || getActiveProfileId();
    all[userId] = companion;
    return write(KEYS.companion, all);
  }

  // --- 每日状态打卡记录 ---
  function getTodayCheckIn(userId = getActiveProfileId()) {
    const all = read(KEYS.checkins, []);
    const today = dateStart(new Date());
    return all.find(c => (!c.userId || c.userId === userId) && c.timestamp >= today && c.timestamp < today + 86400000) || null;
  }

  function saveTodayCheckIn(status) {
    const all = read(KEYS.checkins, []);
    const record = {
      id: id('checkin'),
      userId: getActiveProfileId(),
      timestamp: Date.now(),
      status // good, normal, tired, sleep_poor
    };
    all.push(record);
    write(KEYS.checkins, all);
    return record;
  }


  // --- V4 AI Coach 对话历史、配置与状态机持久化 ---
  function getAIChatHistory(userId = getActiveProfileId()) {
    const all = read(KEYS.aiChat, {});
    const key = userId || 'default';
    return Array.isArray(all[key]) ? all[key] : [];
  }

  function saveAIChatHistory(messages, userId = getActiveProfileId()) {
    const all = read(KEYS.aiChat, {});
    const key = userId || 'default';
    all[key] = Array.isArray(messages) ? messages.slice(-40) : [];
    return write(KEYS.aiChat, all);
  }

  function clearAIChatHistory(userId = getActiveProfileId()) {
    const all = read(KEYS.aiChat, {});
    const key = userId || 'default';
    all[key] = [];
    return write(KEYS.aiChat, all);
  }

  function getAIConfig() {
    const def = {
      mode: 'auto', // auto | local
      customBaseUrl: '',
      customModel: '',
      customApiKey: ''
    };
    const saved = read(KEYS.aiConfig, null);
    return saved && typeof saved === 'object' ? { ...def, ...saved } : def;
  }

  function saveAIConfig(cfg) {
    const cur = getAIConfig();
    const next = {
      mode: cfg.mode === 'local' ? 'local' : 'auto',
      customBaseUrl: String(cfg.customBaseUrl || '').trim(),
      customModel: String(cfg.customModel || '').trim(),
      customApiKey: String(cfg.customApiKey || '').trim()
    };
    return write(KEYS.aiConfig, { ...cur, ...next });
  }

  function getAIState(userId = getActiveProfileId()) {
    const all = read(KEYS.aiState, {});
    const key = userId || 'default';
    const def = {
      phase: 'IDLE',
      lastAction: null,
      lastDecision: null,
      lastMode: 'online',
      activeAdjustment: null,
      turnCount: 0,
      updatedAt: Date.now()
    };
    return all[key] ? { ...def, ...all[key] } : def;
  }

  function saveAIState(state, userId = getActiveProfileId()) {
    const all = read(KEYS.aiState, {});
    const key = userId || 'default';
    all[key] = { ...getAIState(key), ...state, updatedAt: Date.now() };
    return write(KEYS.aiState, all);
  }

  function resetAIState(userId = getActiveProfileId()) {
    const all = read(KEYS.aiState, {});
    const key = userId || 'default';
    all[key] = {
      phase: 'IDLE',
      lastAction: null,
      lastDecision: null,
      lastMode: 'online',
      activeAdjustment: null,
      turnCount: 0,
      updatedAt: Date.now()
    };
    return write(KEYS.aiState, all);
  }

  // --- V4 计划容量动态下调与一键恢复备份 ---
  function getPlanBackup(userId = getActiveProfileId()) {
    const all = read(KEYS.planBackup, {});
    return all[userId || 'default'] || null;
  }

  function applyPlanVolumeAdjustment(dayNum = 1, ratio = 0.75) {
    const plan = getPlan();
    if (!plan || !Array.isArray(plan.days) || !plan.days.length) {
      return { ok: false };
    }
    const userId = getActiveProfileId() || 'default';
    const backups = read(KEYS.planBackup, {});
    if (!backups[userId]) {
      backups[userId] = JSON.parse(JSON.stringify(plan));
      write(KEYS.planBackup, backups);
    }

    const basePlan = backups[userId];
    const targetDayIdx = plan.days.findIndex(d => d.day === dayNum);
    const idx = targetDayIdx >= 0 ? targetDayIdx : 0;
    const baseDay = basePlan.days[idx] || plan.days[idx];
    const day = plan.days[idx];

    let beforeSets = 0;
    let afterSets = 0;
    day.exercises = day.exercises.map((ex, i) => {
      const origSets = (baseDay.exercises[i] && baseDay.exercises[i].sets) || ex.sets || 4;
      beforeSets += origSets;
      const newSets = Math.max(2, Math.round(origSets * ratio));
      afterSets += newSets;
      return { ...ex, sets: newSets, aiAdjusted: true };
    });

    savePlan(plan);
    return { ok: true, dayName: day.name, beforeSets, afterSets, ratio };
  }

  function restorePlanFromBackup() {
    const userId = getActiveProfileId() || 'default';
    const backups = read(KEYS.planBackup, {});
    if (!backups[userId]) return false;
    savePlan(backups[userId]);
    delete backups[userId];
    write(KEYS.planBackup, backups);
    const st = getAIState(userId);
    st.activeAdjustment = null;
    saveAIState(st, userId);
    return true;
  }

  return {
    saveProfile,
    getProfile,
    getProfiles,
    setActiveProfile,
    addActivity,
    getActivities,
    getTodayActivities,
    getStats,
    calc1RM,
    getAllPRs,
    checkAndRecordPR,
    getExerciseHistory,
    savePlan,
    getPlan,
    clearPlan,
    getBodyMetrics,
    addBodyMetric,
    getProgressPhotos,
    addProgressPhoto,
    deleteProgressPhoto,
    getCompanion,
    saveCompanion,
    getTodayCheckIn,
    saveTodayCheckIn,
    getAIChatHistory,
    saveAIChatHistory,
    clearAIChatHistory,
    getAIConfig,
    saveAIConfig,
    getAIState,
    saveAIState,
    resetAIState,
    getPlanBackup,
    applyPlanVolumeAdjustment,
    restorePlanFromBackup
  };
})();