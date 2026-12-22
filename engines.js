/**
 * FitTracker Pro V2 - 业务逻辑与算法引擎库 (engines.js)
 * 包含 WorkoutEngine, ProgressionEngine, RecoveryEngine, CoachEngine, AnalyticsEngine, CompanionEngine
 */

// ==========================================
// 1. P0-1: 全屏今日训练流引擎 (WorkoutEngine)
// ==========================================
const WorkoutEngine = (function () {
  let activeSession = null;
  let timerInterval = null;

  function startWorkout(dayPlan) {
    activeSession = {
      dayName: dayPlan.name || '今日训练',
      dayNumber: dayPlan.day || 1,
      startTime: Date.now(),
      durationSeconds: 0,
      exercises: dayPlan.exercises.map((ex, idx) => {
        const history = DB.getExerciseHistory(ex.name);
        const lastSets = history?.latestRecord?.setsDetail || [];
        const defaultTargetReps = parseInt(ex.reps) || 10;

        return {
          ...ex,
          exerciseIndex: idx,
          isCompleted: false,
          setsData: Array.from({ length: ex.sets || 4 }, (_, sIdx) => {
            const prevSet = lastSets[sIdx] || lastSets[lastSets.length - 1];
            return {
              setNum: sIdx + 1,
              weight: prevSet ? prevSet.weight : 50,
              reps: prevSet ? prevSet.reps : defaultTargetReps,
              rir: 2,
              rpe: 8,
              completed: false
            };
          })
        };
      }),
      currentExIndex: 0,
      currentSetIndex: 0,
      isResting: false
    };

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (activeSession) activeSession.durationSeconds++;
    }, 1000);

    return activeSession;
  }

  function getActiveSession() { return activeSession; }

  function updateSet(exIdx, setIdx, field, value) {
    if (!activeSession || !activeSession.exercises[exIdx]) return;
    const set = activeSession.exercises[exIdx].setsData[setIdx];
    if (set) set[field] = value;
  }

  function completeSet(exIdx, setIdx) {
    if (!activeSession || !activeSession.exercises[exIdx]) return null;
    const ex = activeSession.exercises[exIdx];
    const set = ex.setsData[setIdx];
    set.completed = true;

    const allSetsDone = ex.setsData.every(s => s.completed);
    if (allSetsDone) ex.isCompleted = true;

    return { set, allSetsDone, ex };
  }

  function addSet(exIdx) {
    if (!activeSession || !activeSession.exercises[exIdx]) return;
    const ex = activeSession.exercises[exIdx];
    const last = ex.setsData[ex.setsData.length - 1];
    ex.setsData.push({
      setNum: ex.setsData.length + 1,
      weight: last ? last.weight : 50,
      reps: last ? last.reps : 10,
      rir: last ? last.rir : 2,
      rpe: last ? last.rpe : 8,
      completed: false
    });
  }

  function swapActiveExercise(exIdx, newExercise) {
    if (!activeSession || !activeSession.exercises[exIdx]) return;
    const history = DB.getExerciseHistory(newExercise.name);
    const lastSets = history?.latestRecord?.setsDetail || [];
    const defaultReps = parseInt(newExercise.reps) || 10;

    activeSession.exercises[exIdx] = {
      ...newExercise,
      exerciseIndex: exIdx,
      isCompleted: false,
      setsData: Array.from({ length: newExercise.sets || 3 }, (_, sIdx) => {
        const prevSet = lastSets[sIdx] || lastSets[lastSets.length - 1];
        return {
          setNum: sIdx + 1,
          weight: prevSet ? prevSet.weight : 50,
          reps: prevSet ? prevSet.reps : defaultReps,
          rir: 2,
          rpe: 8,
          completed: false
        };
      })
    };
  }

  function finishWorkout() {
    if (!activeSession) return null;
    clearInterval(timerInterval);

    const durationMinutes = Math.max(1, Math.round(activeSession.durationSeconds / 60));
    let totalVolume = 0;
    let completedSetsCount = 0;
    let completedExCount = 0;
    const recordedPRs = [];
    const targetMuscleGroups = new Set();

    activeSession.exercises.forEach(ex => {
      const completedSets = ex.setsData.filter(s => s.completed);
      if (completedSets.length > 0) {
        completedExCount++;
        completedSetsCount += completedSets.length;
        if (ex.muscleGroup) targetMuscleGroups.add(ex.muscleGroup);

        const act = DB.addActivity({
          muscleGroup: ex.muscleGroup,
          exercise: ex.name,
          setsDetail: completedSets,
          source: 'workout_mode',
          planDay: activeSession.dayNumber
        });

        totalVolume += (act.volume || 0);
        if (act.isPR) {
          recordedPRs.push({
            exercise: ex.name,
            maxWeight: act.maxWeight,
            estimated1RM: act.estimated1RM,
            prType: act.prType
          });
        }
      }
    });

    const summary = {
      dayName: activeSession.dayName,
      durationMinutes,
      totalVolume,
      completedSetsCount,
      completedExCount,
      targetMuscleGroups: Array.from(targetMuscleGroups),
      recordedPRs,
      timestamp: Date.now()
    };

    activeSession = null;
    return summary;
  }

  return {
    startWorkout,
    getActiveSession,
    updateSet,
    completeSet,
    addSet,
    swapActiveExercise,
    finishWorkout
  };
})();

// ==========================================
// 2. P0-3: 渐进超负荷分析引擎 (ProgressionEngine)
// ==========================================
const ProgressionEngine = (function () {
  function calculateNextSuggestion(exerciseName, targetReps = '8-10') {
    const history = DB.getExerciseHistory(exerciseName);
    if (!history || !history.latestRecord) {
      return {
        suggestedWeight: 50,
        suggestedReps: targetReps,
        deltaWeight: 0,
        reason: '首次开启该动作训练，建议先选择能标准完成 10 次的基准负荷。',
        badge: '基准探索'
      };
    }

    const latest = history.latestRecord;
    const sets = latest.setsDetail || [];
    const avgRIR = sets.length ? (sets.reduce((sum, s) => sum + (Number(s.rir) || 0), 0) / sets.length) : 2;
    const maxW = latest.maxWeight || 50;

    const repMatch = String(targetReps).match(/(\d+)-(\d+)/);
    const maxTargetRep = repMatch ? parseInt(repMatch[2]) : 10;
    const minTargetRep = repMatch ? parseInt(repMatch[1]) : 8;

    const allHitUpper = sets.length > 0 && sets.every(s => s.reps >= maxTargetRep);
    const allHitLower = sets.length > 0 && sets.every(s => s.reps >= minTargetRep);

    if (allHitUpper && avgRIR >= 1.5) {
      const delta = maxW >= 80 ? 5 : 2.5;
      return {
        suggestedWeight: maxW + delta,
        suggestedReps: `${minTargetRep}-${maxTargetRep}`,
        deltaWeight: delta,
        reason: `上周表现优异且 RIR 均值达 ${avgRIR.toFixed(1)}，已达到进阶标准，建议增加负重。`,
        badge: `↑ +${delta}kg 进阶`
      };
    } else if (allHitLower) {
      return {
        suggestedWeight: maxW,
        suggestedReps: `${minTargetRep}-${maxTargetRep}`,
        deltaWeight: 0,
        reason: '上周已稳定完成目标次数，建议保持当前重量，重点提升离心控制。',
        badge: '稳固巩固'
      };
    } else {
      return {
        suggestedWeight: maxW,
        suggestedReps: `${minTargetRep}-${maxTargetRep}`,
        deltaWeight: 0,
        reason: '上周部分组数未达到目标次数下限，建议保持当前重量，不急于加重。',
        badge: '打磨基础'
      };
    }
  }

  return { calculateNextSuggestion };
})();

// ==========================================
// 3. P1-1 & P1-2: 恢复评分与肌群地图 (RecoveryEngine)
// ==========================================
const RecoveryEngine = (function () {
  const RECOVERY_HOURS = {
    chest: 48,
    back: 48,
    legs: 72,
    shoulders: 48,
    arms: 36,
    abs: 24,
    glutes: 48
  };

  function calculateRecovery() {
    const activities = DB.getActivities();
    const now = Date.now();
    const muscleStatus = {};

    Object.keys(RECOVERY_HOURS).forEach(group => {
      const groupActs = activities
        .filter(a => a.muscleGroup === group)
        .sort((a, b) => b.timestamp - a.timestamp);

      if (!groupActs.length) {
        muscleStatus[group] = {
          status: 'READY',
          percent: 100,
          hoursAgo: 999,
          hoursNeeded: RECOVERY_HOURS[group],
          recentVolume: 0
        };
      } else {
        const lastTrained = groupActs[0].timestamp;
        const hoursAgo = Math.max(0, (now - lastTrained) / 3600000);
        const needed = RECOVERY_HOURS[group];
        const progress = Math.min(100, Math.round((hoursAgo / needed) * 100));

        let status = 'READY';
        if (progress < 50) status = 'FATIGUED';
        else if (progress < 90) status = 'RECOVERING';

        const recentVolume = groupActs.slice(0, 3).reduce((sum, a) => sum + (a.volume || 0), 0);

        muscleStatus[group] = {
          status,
          percent: progress,
          hoursAgo: Math.round(hoursAgo),
          hoursNeeded: needed,
          recentVolume
        };
      }
    });

    const values = Object.values(muscleStatus).map(m => m.percent);
    let avgScore = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 100;

    // 联动每日状态打卡调整恢复分
    const checkin = DB.getTodayCheckIn();
    if (checkin) {
      if (checkin.status === 'tired') avgScore = Math.max(30, avgScore - 15);
      if (checkin.status === 'sleep_poor') avgScore = Math.max(25, avgScore - 20);
      if (checkin.status === 'good') avgScore = Math.min(100, avgScore + 5);
    }

    let overallState = 'READY';
    let recommendation = '状态饱满，适合正常或高强度训练！';

    if (avgScore < 50) {
      overallState = 'FATIGUED';
      recommendation = '肌群处于深度修复期，建议安排轻度拉伸或充分休息。';
    } else if (avgScore < 80) {
      overallState = 'RECOVERING';
      recommendation = '适度恢复中，建议避开未完全就绪部位，安排已恢复肌群训练。';
    }

    return {
      score: avgScore,
      state: overallState,
      recommendation,
      muscles: muscleStatus
    };
  }

  return { calculateRecovery };
})();

// ==========================================
// 4. P0-7: 规则驱动智能教练 (CoachEngine)
// ==========================================
const CoachEngine = (function () {
  function generateHomeInsight(profile) {
    const acts = DB.getActivities();
    if (!acts.length) {
      return '欢迎来到 FitTracker Pro！开启你的第一次训练，我将根据你的实际力量表现为你定制进阶策略。';
    }

    const recentActs = acts.slice(-6);
    const hasZeroRIR = recentActs.some(a => (a.setsDetail || []).some(s => Number(s.rir) === 0));
    const prs = DB.getAllPRs();
    const prNames = Object.keys(prs);
    const recovery = RecoveryEngine.calculateRecovery();

    if (recovery.score < 50) {
      return '检测到多处大肌群疲劳度较高，建议今天以主动恢复或睡眠调养为主，蓄力下一次突破。';
    } else if (hasZeroRIR) {
      return '检测到你最近训练中有接近绝对力竭（RIR=0）的高强度发挥。请保证蛋白质充足摄入。';
    } else if (prNames.length > 0) {
      const lastPRName = prNames[prNames.length - 1];
      return `你最近创造了 ${lastPRName} 的新突破！今天继续保持专注，按部就班执行计划即可。`;
    } else {
      return '目前训练节奏保持得很好。渐进超负荷的核心是持续标准完成每一组，今天继续稳步向前！';
    }
  }

  function generateWorkoutInsight(summary) {
    if (!summary) return '训练完成，干得漂亮！';
    let text = `今天完成了 ${summary.completedExCount} 个动作，总训练容量达到 ${(summary.totalVolume || 0).toLocaleString()} kg！`;
    if (summary.recordedPRs && summary.recordedPRs.length > 0) {
      text += ` 并在 ${summary.recordedPRs.map(p => p.exercise).join('、')} 上创造了新突破！`;
    } else {
      text += ' 全程动作标准度很高，建议训练后 30 分钟内补充优质蛋白质与碳水化合物。';
    }
    return text;
  }

  return { generateHomeInsight, generateWorkoutInsight };
})();

// ==========================================
// 5. P1-7: 训练分析引擎 (AnalyticsEngine)
// ==========================================
const AnalyticsEngine = (function () {
  function calculateStreak() {
    const acts = DB.getActivities();
    if (!acts.length) return 0;

    const uniqueDates = [...new Set(acts.map(a => {
      const d = new Date(a.timestamp);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }))].sort().reverse();

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    if (uniqueDates[0] !== todayStr && uniqueDates[0] !== yesterdayStr) return 0;

    let streak = 1;
    let curDate = new Date(uniqueDates[0]);

    for (let i = 1; i < uniqueDates.length; i++) {
      const prevDate = new Date(uniqueDates[i]);
      const diffDays = Math.round((curDate - prevDate) / 86400000);
      if (diffDays === 1) {
        streak++;
        curDate = prevDate;
      } else {
        break;
      }
    }
    return streak;
  }

  function calculateConsistency(days = 30) {
    const acts = DB.getActivities();
    const cutoff = Date.now() - days * 86400000;
    const recentActs = acts.filter(a => a.timestamp >= cutoff);
    const uniqueDays = new Set(recentActs.map(a => new Date(a.timestamp).toDateString())).size;
    const profile = DB.getProfile();
    const targetFreq = profile ? Number(profile.frequency) : 4;
    const expectedDaysIn30 = Math.round((targetFreq / 7) * days);

    const percent = Math.min(100, Math.round((uniqueDays / expectedDaysIn30) * 100));
    return { workoutDays: uniqueDays, expectedDays: expectedDaysIn30, percent: isNaN(percent) ? 0 : percent };
  }

  function calculateWeeklyVolumeChange() {
    const acts = DB.getActivities();
    const now = Date.now();
    const thisWeekCutoff = now - 7 * 86400000;
    const lastWeekCutoff = now - 14 * 86400000;

    const thisWeekActs = acts.filter(a => a.timestamp >= thisWeekCutoff);
    const lastWeekActs = acts.filter(a => a.timestamp >= lastWeekCutoff && a.timestamp < thisWeekCutoff);

    const thisVol = thisWeekActs.reduce((sum, a) => sum + (a.volume || 0), 0);
    const lastVol = lastWeekActs.reduce((sum, a) => sum + (a.volume || 0), 0);

    if (lastVol === 0) return { deltaPercent: thisVol > 0 ? 100 : 0, thisVol, lastVol };
    const deltaPercent = Math.round(((thisVol - lastVol) / lastVol) * 1000) / 10;
    return { deltaPercent, thisVol, lastVol };
  }

  function getMetricDelta(metricKey) {
    const metrics = DB.getBodyMetrics('all');
    const valid = metrics.filter(m => m[metricKey] !== null && m[metricKey] !== undefined);
    if (valid.length < 2) return null;

    const latest = valid[valid.length - 1][metricKey];
    const prev = valid[valid.length - 2][metricKey];
    const diff = Math.round((latest - prev) * 10) / 10;
    return { latest, prev, diff };
  }

  return { calculateStreak, calculateConsistency, calculateWeeklyVolumeChange, getMetricDelta };
})();

// ==========================================
// 6. P1.5: 陪练伙伴引擎 (CompanionEngine)
// ==========================================
const CompanionEngine = (function () {
  const STAGES = [
    { key: 'egg', name: '新生原初', minScore: 0, icon: '🥚', title: '新生萌芽' },
    { key: 'baby', name: '幼年萌宠', minScore: 20, icon: '🐣', title: '力量启蒙' },
    { key: 'young', name: '成长跃进', minScore: 40, icon: '🐥', title: '习惯养成' },
    { key: 'teen', name: '少年英姿', minScore: 60, icon: '🦊', title: '体态进阶' },
    { key: 'adult', name: '完全形态', minScore: 80, icon: '🐺', title: '钢铁纪律' },
    { key: 'final', name: '终极圣兽', minScore: 100, icon: '✨', title: '力量传奇' }
  ];

  function calculateGrowthScore() {
    const acts = DB.getActivities();
    const stats = DB.getStats();
    const prs = DB.getAllPRs();
    const metrics = DB.getBodyMetrics();
    const consistency = AnalyticsEngine.calculateConsistency(30);

    const completionScore = Math.min(30, Math.round((acts.length / 30) * 30));
    const consistencyScore = Math.min(20, Math.round((consistency.percent / 100) * 20));
    const volumeScore = Math.min(20, Math.round((stats.weekVolume / 5000) * 20));
    const prScore = Math.min(10, Object.keys(prs).length * 2.5);
    const planScore = Math.min(10, Math.round((acts.filter(a => a.source === 'workout_mode').length / 15) * 10));
    const bodyScore = Math.min(10, metrics.length * 2.5);

    return Math.min(100, Math.round(completionScore + consistencyScore + volumeScore + prScore + planScore + bodyScore));
  }

  function evaluateMood(companion) {
    const acts = DB.getActivities();
    const todayActs = DB.getTodayActivities();
    const checkin = DB.getTodayCheckIn();
    const now = Date.now();

    if (!acts.length) return 'happy';
    const lastWorkoutTime = acts[acts.length - 1].timestamp;
    const daysSince = (now - lastWorkoutTime) / 86400000;

    if (todayActs.length > 0) {
      const hasPR = todayActs.some(a => a.isPR);
      return hasPR ? 'celebrating' : 'proud';
    }
    if (checkin && (checkin.status === 'tired' || checkin.status === 'sleep_poor')) return 'sleepy';
    if (daysSince >= 4) return 'missing';
    return 'happy';
  }

  function getCompanionDialogue(companion) {
    const mood = evaluateMood(companion);
    const acts = DB.getActivities();
    const now = Date.now();
    const daysSince = acts.length ? Math.floor((now - acts[acts.length - 1].timestamp) / 86400000) : 0;

    switch (mood) {
      case 'celebrating': return '🎉 太棒了！今天我们一起创造了新的力量纪录，感觉全身都在充满力量！';
      case 'proud': return '💪 今天的训练表现非常扎实，你变强，我也跟着长大了！';
      case 'sleepy': return '🌙 感觉到你今天有些疲惫，我们以主动恢复为主，好好休息也是成长的一部分。';
      case 'missing': return `🌟 已经有 ${daysSince} 天没有一起流汗啦，我还在这里一直陪着你，随时准备开启轻松一练！`;
      case 'happy':
      default: return '⚡ 状态准备就绪！今天想挑战哪一组计划？我们一起稳步突破！';
    }
  }

  function addXP(amount, reason = '') {
    const comp = DB.getCompanion();
    comp.xp += amount;
    comp.lastInteraction = Date.now();

    const growth = calculateGrowthScore();
    comp.growthScore = growth;
    comp.growthPercent = growth;

    const newLevel = Math.floor(comp.xp / 150) + 1;
    comp.level = newLevel;

    let evolvedStage = null;
    for (let i = STAGES.length - 1; i >= 0; i--) {
      if (growth >= STAGES[i].minScore) {
        if (comp.stage !== STAGES[i].key && !comp.unlockedForms.includes(STAGES[i].key)) {
          comp.stage = STAGES[i].key;
          comp.unlockedForms.push(STAGES[i].key);
          comp.milestones.push({
            title: `进化至 ${STAGES[i].name}`,
            date: Date.now(),
            icon: STAGES[i].icon,
            desc: `在坚持与汗水中迎来了全新蜕变`
          });
          evolvedStage = STAGES[i];
        }
        break;
      }
    }

    DB.saveCompanion(comp);
    if (evolvedStage && window.triggerEvolutionCelebration) {
      window.triggerEvolutionCelebration(evolvedStage);
    }
    return { comp, evolvedStage };
  }

  return { STAGES, calculateGrowthScore, evaluateMood, getCompanionDialogue, addXP };
})();
window.CompanionEngine = CompanionEngine;