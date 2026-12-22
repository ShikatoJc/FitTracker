/**
 * FitTracker Pro V4 - UI 交互与视图渲染控制器 (ui.js) — 集成 AI Coach 智能体对话与状态流转
 */

document.addEventListener('DOMContentLoaded', function () {
  const $ = s => document.querySelector(s);
  const groups = {
    chest: ['胸部', '🏋️'],
    back: ['背部', '🏋️'],
    legs: ['腿部', '🦵'],
    shoulders: ['肩部', '🏋️'],
    arms: ['手臂', '💪'],
    abs: ['腹部', '🔥'],
    glutes: ['臀部', '🍑']
  };

  const formatDate = d => new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(d));
  const localDate = d => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const escapeHTML = v => {
    const span = document.createElement('span');
    span.textContent = v || '';
    return span.innerHTML;
  };

  // ====== 1. 数字递增动效 ======
  function animateValue(obj, endValue, duration = 700) {
    if (!obj) return;
    const start = 0;
    const end = parseInt(endValue) || 0;
    if (end === 0) { obj.textContent = '0'; return; }
    const startTime = performance.now();
    const step = currentTime => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      obj.textContent = Math.floor(easeOut * (end - start) + start).toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
      else obj.textContent = end.toLocaleString();
    };
    requestAnimationFrame(step);
  }

  // ====== 2. 全屏粒子彩屑特效 ======
  function launchConfetti() {
    const canvas = $('#confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const pieces = Array.from({ length: 65 }, () => ({
      x: canvas.width / 2,
      y: canvas.height / 2,
      w: Math.random() * 8 + 4,
      h: Math.random() * 6 + 4,
      color: ['#6C5CE7', '#10B981', '#F59E0B', '#EC4899', '#3B82F6'][Math.floor(Math.random() * 5)],
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 1) * 14 - 4,
      gravity: 0.38,
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 10,
      opacity: 1
    }));

    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      pieces.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rotation += p.rotSpeed;
        p.opacity -= 0.014;
        if (p.opacity > 0) {
          alive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, p.opacity);
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      });
      if (alive) requestAnimationFrame(render);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    render();
  }

  // ====== 3. 悬浮组间休息倒计时器 ======
  const RestTimer = (function () {
    let totalSec = 90, leftSec = 90, timerId = null;
    const widget = $('#floating-timer');
    const ring = $('#timer-ring-circle');
    const display = $('#timer-display');
    const maxOffset = 144.5;

    function playBeep() {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch (_) {}
      if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    }

    function updateView() {
      const m = String(Math.floor(leftSec / 60)).padStart(2, '0');
      const s = String(leftSec % 60).padStart(2, '0');
      display.textContent = `${m}:${s}`;
      const progress = leftSec / totalSec;
      ring.style.strokeDashoffset = maxOffset - progress * maxOffset;
    }

    function start(sec = 90) {
      clearInterval(timerId);
      totalSec = sec;
      leftSec = sec;
      widget.classList.remove('hidden');
      updateView();

      timerId = setInterval(() => {
        leftSec--;
        if (leftSec <= 0) {
          clearInterval(timerId);
          leftSec = 0;
          updateView();
          playBeep();
          toast('🔔 休息结束，准备开始下一组！');
          setTimeout(() => widget.classList.add('hidden'), 3500);
        } else {
          updateView();
        }
      }, 1000);
    }

    function add(sec = 30) {
      leftSec += sec;
      totalSec = Math.max(totalSec, leftSec);
      updateView();
    }

    function stop() {
      clearInterval(timerId);
      widget.classList.add('hidden');
    }

    $('#timer-plus').onclick = () => add(30);
    $('#timer-skip').onclick = stop;

    return { start, add, stop };
  })();

  // ====== 4. 图片 Canvas 压缩 (限制在 50KB 左右) ======
  function compressImageFile(file, maxWidth = 600, quality = 0.6) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ====== 5. 路由与 Tab 切换 ======
  function switchPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    $(`#page-${pageId}`).classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pageId));
    ({ home: renderHome, log: renderLog, plan: renderPlan, profile: renderProfile })[pageId]();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.nav-btn').forEach(b => (b.onclick = () => switchPage(b.dataset.page)));
  const headerAiBtn = $('#btn-header-ai');
  if (headerAiBtn) headerAiBtn.onclick = openAICoachModal;

  // ====== 6. V2 首页 Dashboard ======
  function renderHome() {
    const profile = DB.getProfile();
    const stats = DB.getStats();
    const plan = DB.getPlan() || (profile ? generatePlan(profile) : null);
    const recovery = RecoveryEngine.calculateRecovery();
    const coachInsight = CoachEngine.generateHomeInsight(profile);
    const companion = DB.getCompanion();
    const checkin = DB.getTodayCheckIn();
    const prs = DB.getAllPRs();
    const todayPlanDay = plan ? plan.days[0] : null;

    const companionDialogue = CompanionEngine.getCompanionDialogue(companion);
    const currentStageObj = CompanionEngine.STAGES.find(s => s.key === companion.stage) || CompanionEngine.STAGES[0];

    $('#home-content').innerHTML = `
      <!-- Buddy 陪伴英雄区 -->
      <div class="buddy-hero-card">
        <div class="buddy-top-row">
          <div class="buddy-avatar-frame" id="btn-open-journey" title="点击查看伙伴成长历程">
            ${currentStageObj.icon}
          </div>
          <div class="buddy-info-col">
            <div class="buddy-name-row">
              <span class="buddy-name-text">${escapeHTML(companion.name)}</span>
              <span class="buddy-level-pill">Lv.${companion.level}</span>
            </div>
            <div style="font-size:11px; opacity:0.85;">${currentStageObj.name} · ${companion.evolutionPath}</div>
            <div class="buddy-growth-track">
              <div class="buddy-growth-fill" style="width: ${companion.growthPercent}%;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:10px; opacity:0.8;">
              <span>成长指数 ${companion.growthScore}/100</span>
              <span>${companion.xp} XP</span>
            </div>
          </div>
        </div>

        <div class="buddy-dialogue-bubble">${companionDialogue}</div>

        <div class="buddy-v4-actions">
          ${!checkin ? `
            <button class="checkin-banner-btn" id="btn-trigger-checkin">
              <span>✨ 每日状态打卡</span>
            </button>
          ` : ''}
          <button class="ai-coach-entry-btn" id="btn-open-ai-coach">
            <span>🧠 唤醒 AI Coach（晨间决策流）</span>
            <small>${DB.getAIConfig().mode === 'local' ? '本地模式' : (DB.getAIConfig().customApiKey ? '自定义 API' : '免登录在线/自动兜底')}</small>
          </button>
        </div>
      </div>

      ${DB.getAIState().activeAdjustment ? `
        <div class="ai-adjust-banner">
          <div>
            <b>🧠 AI Coach 已联动调整今日方案</b>
            <p>${escapeHTML(DB.getAIState().activeAdjustment.summary)}</p>
          </div>
          ${DB.getPlanBackup() ? '<button class="btn btn-sm btn-outline" id="btn-restore-plan">恢复原计划</button>' : ''}
        </div>
      ` : ''}

      <!-- 今日训练行动卡 -->
      <div class="hero-workout-card">
        <span class="hero-tag">🔥 TODAY'S WORKOUT</span>
        <div class="hero-title">${todayPlanDay ? todayPlanDay.name : '开启你的专属计划'}</div>
        <div class="hero-desc">
          ${todayPlanDay ? `${todayPlanDay.exercises.length} 个动作 · 预计 50 min · 包含渐进超负荷建议` : '算法将根据身体状态为你动态规划'}
        </div>
        <button class="btn-start-hero" id="btn-hero-start">
          <span>⚡ 开始今日训练</span>
        </button>
      </div>

      <!-- Coach Insight 建议 -->
      <div class="coach-insight-card">
        <div class="coach-header"><span>💡</span> <span>COACH INSIGHT</span></div>
        <div class="coach-text">${coachInsight}</div>
      </div>

      <!-- 恢复评分与肌群地图 -->
      <div class="card">
        <div class="card-title">
          <span>身体恢复评分 (Recovery)</span>
          <span class="recovery-status-pill status-${recovery.state.toLowerCase()}">${recovery.state}</span>
        </div>
        <div class="recovery-grid">
          <div class="recovery-gauge">
            <svg class="recovery-gauge-svg" width="84" height="84" viewBox="0 0 84 84">
              <circle class="gauge-circle-bg" cx="42" cy="42" r="36" />
              <circle class="gauge-circle-val" cx="42" cy="42" r="36"
                style="stroke-dashoffset: ${226 - (recovery.score / 100) * 226}; stroke: ${recovery.score > 70 ? 'var(--success)' : recovery.score > 40 ? 'var(--warning)' : 'var(--danger)'};" />
            </svg>
            <div class="recovery-gauge-score">${recovery.score}<small>/100</small></div>
          </div>
          <div style="font-size:12px; color:var(--text-secondary); line-height:1.5;">
            <b>${recovery.recommendation}</b>
            <div style="margin-top:4px; font-size:11px;">点击下方肌群卡片查看恢复详情</div>
          </div>
        </div>

        <div class="muscle-recovery-list">
          ${Object.entries(recovery.muscles).map(([k, v]) => `
            <div class="muscle-bar-item" onclick="window.openMuscleDetail('${k}')">
              <div class="muscle-bar-header">
                <span>${groups[k]?.[0] || k}</span>
                <span style="color:${v.percent >= 90 ? 'var(--success)' : v.percent >= 50 ? 'var(--warning)' : 'var(--danger)'}">${v.status}</span>
              </div>
              <div class="muscle-progress-track">
                <div class="muscle-progress-fill" style="width:${v.percent}%; background:${v.percent >= 90 ? 'var(--success)' : v.percent >= 50 ? 'var(--warning)' : 'var(--danger)'};"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 周容量与 PR 统计 -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value" id="stat-vol">0</div>
          <div class="stat-label">本周总容量 (kg)</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="stat-prs">${Object.keys(prs).length}</div>
          <div class="stat-label">已解锁 PR 纪录</div>
        </div>
      </div>
    `;

    animateValue($('#stat-vol'), stats.weekVolume);

    $('#btn-open-journey').onclick = openBuddyJourneyModal;
    const checkinBtn = $('#btn-trigger-checkin');
    if (checkinBtn) checkinBtn.onclick = openBuddyCheckinModal;
    const aiCoachBtn = $('#btn-open-ai-coach');
    if (aiCoachBtn) aiCoachBtn.onclick = openAICoachModal;
    const restoreBtn = $('#btn-restore-plan');
    if (restoreBtn) {
      restoreBtn.onclick = () => {
        if (DB.restorePlanFromBackup()) {
          toast('♻️ 已恢复为原始周计划');
          renderHome();
        }
      };
    }

    $('#btn-hero-start').onclick = () => {
      if (!profile) switchPage('plan');
      else openWorkoutMode(todayPlanDay || plan.days[0]);
    };
  }

  // ====== 7. Workout Mode ======
  function openWorkoutMode(dayPlan) {
    const session = WorkoutEngine.startWorkout(dayPlan);
    const view = $('#workout-mode-view');
    view.classList.remove('hidden');
    renderWorkoutModeStep();
  }

  function renderWorkoutModeStep() {
    const session = WorkoutEngine.getActiveSession();
    if (!session) return;

    const currentEx = session.exercises[session.currentExIndex];
    if (!currentEx) {
      const summary = WorkoutEngine.finishWorkout();
      $('#workout-mode-view').classList.add('hidden');
      openSummaryModal(summary);
      return;
    }

    const suggestion = ProgressionEngine.calculateNextSuggestion(currentEx.name, currentEx.reps);
    const m = String(Math.floor(session.durationSeconds / 60)).padStart(2, '0');
    const s = String(session.durationSeconds % 60).padStart(2, '0');

    $('#workout-mode-content').innerHTML = `
      <div class="workout-top-bar">
        <button class="btn btn-sm btn-outline" id="btn-quit-workout">✕ 退出</button>
        <span class="workout-timer-chip" id="live-timer-text">⏱️ ${m}:${s}</span>
        <button class="btn btn-sm btn-success" id="btn-finish-early">完成训练</button>
      </div>

      <div class="workout-body">
        <div style="font-size:12px; color:var(--text-secondary); font-weight:700; margin-bottom:6px;">
          第 ${session.currentExIndex + 1} / ${session.exercises.length} 个动作 · ${session.dayName}
        </div>

        <div class="active-ex-card">
          <div class="active-ex-header">
            <div>
              <div class="active-ex-title" id="trigger-ex-guide" style="cursor:pointer; text-decoration:underline;">
                ${escapeHTML(currentEx.name)} 📖
              </div>
              <div class="active-ex-meta">
                <span>${groups[currentEx.muscleGroup]?.[0] || currentEx.muscleGroup}</span>
                <span>· 目标 ${currentEx.sets} 组 × ${currentEx.reps}</span>
                <span>· 休息 ${currentEx.restTime || 90}s</span>
              </div>
            </div>
            <button class="btn btn-sm btn-outline" id="btn-swap-live">🔄 智能换</button>
          </div>

          <div class="overload-box">
            <div class="overload-header">
              <span style="font-size:12px; font-weight:800; color:#92400E;">💡 负荷建议: ${suggestion.badge}</span>
              ${suggestion.deltaWeight > 0 ? `<button class="btn btn-sm btn-primary" id="btn-accept-overload" style="padding:2px 8px; font-size:11px;">接受建议</button>` : ''}
            </div>
            <div style="font-size:11px; color:#78350F; margin-top:3px;">${suggestion.reason}</div>
          </div>

          <div class="workout-set-table">
            <div class="set-table-head">
              <span>组</span><span>重量(kg)</span><span>次数</span><span>RIR</span><span>打卡</span>
            </div>
            ${currentEx.setsData.map((setData, idx) => `
              <div class="set-row-live ${setData.completed ? 'completed' : ''}" data-idx="${idx}">
                <span class="set-badge-num">${idx + 1}</span>
                <input type="number" class="set-input-live set-w-live" value="${setData.weight}" step="0.5">
                <input type="number" class="set-input-live set-r-live" value="${setData.reps}" step="1">
                <select class="set-select-rir set-rir-live">
                  ${[0, 1, 2, 3, '4+'].map(val => `<option value="${val}" ${String(setData.rir) === String(val) ? 'selected' : ''}>${val}</option>`).join('')}
                </select>
                <button class="btn-check-set ${setData.completed ? 'done' : ''}" data-idx="${idx}">
                  ${setData.completed ? '✓' : 'GO'}
                </button>
              </div>
            `).join('')}
          </div>

          <div style="display:flex; gap:8px; margin-top:12px;">
            <button class="btn btn-sm btn-secondary" id="btn-add-set-live">＋ 加一组</button>
            <button class="btn btn-sm btn-outline" id="btn-skip-ex-live">跳过此动作</button>
          </div>
        </div>
      </div>
    `;

    $('#trigger-ex-guide').onclick = () => openExerciseGuideModal(currentEx.name);

    const acceptBtn = $('#btn-accept-overload');
    if (acceptBtn) {
      acceptBtn.onclick = () => {
        currentEx.setsData.forEach(s => s.weight = suggestion.suggestedWeight);
        toast(`✅ 已应用建议负荷：${suggestion.suggestedWeight} kg`);
        renderWorkoutModeStep();
      };
    }

    document.querySelectorAll('.set-row-live').forEach(row => {
      const idx = Number(row.dataset.idx);
      row.querySelector('.set-w-live').onchange = e => WorkoutEngine.updateSet(session.currentExIndex, idx, 'weight', Number(e.target.value));
      row.querySelector('.set-r-live').onchange = e => WorkoutEngine.updateSet(session.currentExIndex, idx, 'reps', Number(e.target.value));
      row.querySelector('.set-rir-live').onchange = e => WorkoutEngine.updateSet(session.currentExIndex, idx, 'rir', e.target.value);
      row.querySelector('.btn-check-set').onclick = () => {
        WorkoutEngine.completeSet(session.currentExIndex, idx);
        RestTimer.start(currentEx.restTime || 90);
        renderWorkoutModeStep();
      };
    });

    $('#btn-add-set-live').onclick = () => {
      WorkoutEngine.addSet(session.currentExIndex);
      renderWorkoutModeStep();
    };

    $('#btn-skip-ex-live').onclick = () => {
      session.currentExIndex++;
      renderWorkoutModeStep();
    };

    $('#btn-swap-live').onclick = () => openSwapModal(currentEx.name, currentEx.muscleGroup, newEx => {
      WorkoutEngine.swapActiveExercise(session.currentExIndex, newEx);
      toast(`🔄 已置换为 ${newEx.name}`);
      renderWorkoutModeStep();
    });

    $('#btn-quit-workout').onclick = () => {
      if (confirm('确定要退出当前训练吗？已完成的组数将被保存。')) {
        const summary = WorkoutEngine.finishWorkout();
        $('#workout-mode-view').classList.add('hidden');
        if (summary.completedSetsCount > 0) openSummaryModal(summary);
        else renderHome();
      }
    };

    $('#btn-finish-early').onclick = () => {
      const summary = WorkoutEngine.finishWorkout();
      $('#workout-mode-view').classList.add('hidden');
      openSummaryModal(summary);
    };
  }

  // ====== 8. 各类模态框控制器 ======
  function openSummaryModal(summary) {
    if (!summary) return;
    launchConfetti();
    const modal = $('#workout-summary-view');
    const content = $('#summary-content');
    modal.classList.remove('hidden');

    const insight = CoachEngine.generateWorkoutInsight(summary);

    content.innerHTML = `
      <div style="text-align:center; margin-bottom:16px;">
        <span style="font-size:48px;">🎉</span>
        <h2 style="font-size:22px; font-weight:900; margin-top:4px;">Workout Complete!</h2>
        <p style="font-size:12px; color:var(--text-secondary);">${summary.dayName} · 训练达成</p>
      </div>

      ${summary.recordedPRs && summary.recordedPRs.length > 0 ? `
        <div class="pr-badge-anim">
          <span>🏆 创造了 ${summary.recordedPRs.length} 项新纪录！</span>
          <span>${summary.recordedPRs.map(p => p.exercise).join(', ')}</span>
        </div>
      ` : ''}

      <div class="stats-grid" style="margin:16px 0;">
        <div class="stat-card">
          <div class="stat-value">${summary.durationMinutes} <small style="font-size:12px;">min</small></div>
          <div class="stat-label">训练时长</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${(summary.totalVolume || 0).toLocaleString()} <small style="font-size:12px;">kg</small></div>
          <div class="stat-label">总训练容量</div>
        </div>
      </div>

      <div class="coach-insight-card" style="margin-bottom:18px;">
        <div class="coach-header"><span>🤖</span> <span>COACH SUMMARY</span></div>
        <div class="coach-text">${insight}</div>
      </div>

      <button class="btn btn-primary btn-block" id="btn-close-summary">返回首页</button>
    `;

    $('#btn-close-summary').onclick = () => {
      modal.classList.add('hidden');
      switchPage('home');
    };
  }

  function openExerciseGuideModal(exerciseName) {
    const modal = $('#exercise-guide-modal');
    const content = $('#exercise-guide-content');
    modal.classList.remove('hidden');

    let exData = null;
    for (const group of Object.values(EXERCISE_LIBRARY)) {
      const match = group.find(e => e.name === exerciseName);
      if (match) { exData = match; break; }
    }

    if (!exData) {
      content.innerHTML = `
        <div style="text-align:center; padding:20px;">
          <h3>${escapeHTML(exerciseName)}</h3>
          <p style="color:var(--text-secondary); margin-top:8px;">暂未收录该动作的深度要点。</p>
          <button class="btn btn-secondary btn-block" style="margin-top:16px;" id="btn-close-guide">关闭</button>
        </div>
      `;
      $('#btn-close-guide').onclick = () => modal.classList.add('hidden');
      return;
    }

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:18px; font-weight:900;">📖 ${escapeHTML(exData.name)}</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-guide">✕</button>
      </div>

      <div style="font-size:12px; color:var(--text-secondary); margin-bottom:12px; display:flex; gap:6px; flex-wrap:wrap;">
        <span class="badge-pro" style="background:var(--primary);">${groups[exData.muscleGroup]?.[0]}</span>
        <span class="badge-pro" style="background:#475569;">器械: ${exData.equipment}</span>
        <span class="badge-pro" style="background:#059669;">难度: ${exData.difficulty}</span>
      </div>

      <div style="font-size:13px; font-weight:800; margin-bottom:6px;">🎯 标准动作步骤：</div>
      <div>
        ${(exData.instructions || []).map((step, i) => `
          <div class="guide-step-box"><b>${i + 1}.</b> ${escapeHTML(step)}</div>
        `).join('')}
      </div>

      <div style="font-size:13px; font-weight:800; margin:14px 0 6px;">⚠️ 常见避坑错误：</div>
      <div>
        ${(exData.commonMistakes || []).map(m => `
          <div class="guide-mistake-box">${escapeHTML(m)}</div>
        `).join('')}
      </div>
    `;

    $('#btn-close-guide').onclick = () => modal.classList.add('hidden');
  }
  window.openExGuide = openExerciseGuideModal;

  function openSwapModal(currentName, muscleGroup, onSelectCallback) {
    const modal = $('#exercise-swap-modal');
    const content = $('#exercise-swap-content');
    modal.classList.remove('hidden');

    function renderAlternatives(reason) {
      const alts = getSmartAlternatives(currentName, muscleGroup, reason);
      content.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="font-size:16px; font-weight:800;">🔄 智能动作替换</h3>
          <button class="btn btn-sm btn-outline" id="btn-close-swap">✕</button>
        </div>

        <label style="font-size:12px; font-weight:700; color:var(--text-secondary);">请选择替换原因：
          <select class="form-select" id="swap-reason-select" style="margin:4px 0 14px;">
            <option value="variety" ${reason === 'variety' ? 'selected' : ''}>想换个新鲜刺激</option>
            <option value="no_equipment" ${reason === 'no_equipment' ? 'selected' : ''}>器械被占用 / 缺少器械</option>
            <option value="too_difficult" ${reason === 'too_difficult' ? 'selected' : ''}>动作难度过高</option>
            <option value="discomfort" ${reason === 'discomfort' ? 'selected' : ''}>关节不适 / 寻找友好替代</option>
          </select>
        </label>

        <div style="max-height:260px; overflow-y:auto;">
          ${alts.map(alt => `
            <div class="exercise-row" style="cursor:pointer;" data-name="${alt.name}">
              <div class="exercise-info">
                <b>${escapeHTML(alt.name)}</b>
                <span>器械: ${alt.equipment} · 难度: ${alt.difficulty}</span>
              </div>
              <span class="badge-pro" style="background:var(--success);">匹配度 ${alt.matchScore}%</span>
            </div>
          `).join('')}
        </div>
      `;

      $('#btn-close-swap').onclick = () => modal.classList.add('hidden');
      $('#swap-reason-select').onchange = e => renderAlternatives(e.target.value);

      content.querySelectorAll('.exercise-row[data-name]').forEach(row => {
        row.onclick = () => {
          const selected = alts.find(a => a.name === row.dataset.name);
          modal.classList.add('hidden');
          if (onSelectCallback) onSelectCallback(selected);
        };
      });
    }

    renderAlternatives('variety');
  }

  function openMuscleDetailModal(muscleKey) {
    const recovery = RecoveryEngine.calculateRecovery();
    const info = recovery.muscles[muscleKey];
    if (!info) return;

    const modal = $('#muscle-detail-modal');
    const content = $('#muscle-detail-content');
    modal.classList.remove('hidden');

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <h3 style="font-size:18px; font-weight:900;">${groups[muscleKey]?.[1]} ${groups[muscleKey]?.[0]}恢复详情</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-muscle">✕</button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${info.percent}%</div>
          <div class="stat-label">修复进度</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--primary);">${info.status}</div>
          <div class="stat-label">就绪状态</div>
        </div>
      </div>

      <div style="font-size:13px; line-height:1.8; color:var(--text-secondary); margin-top:8px;">
        <div>距离上次训练：<b>${info.hoursAgo >= 999 ? '近期无记录' : `${info.hoursAgo} 小时前`}</b></div>
        <div>标准修复周期：<b>${info.hoursNeeded} 小时</b></div>
        <div>近 3 次累计容量：<b>${(info.recentVolume || 0).toLocaleString()} kg</b></div>
      </div>
    `;

    $('#btn-close-muscle').onclick = () => modal.classList.add('hidden');
  }
  window.openMuscleDetail = openMuscleDetailModal;

  function openBuddyCheckinModal() {
    const modal = $('#buddy-checkin-modal');
    const content = $('#buddy-checkin-content');
    modal.classList.remove('hidden');

    content.innerHTML = `
      <div style="text-align:center; margin-bottom:12px;">
        <span style="font-size:36px;">🐣</span>
        <h3 style="font-size:18px; font-weight:900; margin-top:4px;">今天感觉怎么样？</h3>
        <p style="font-size:12px; color:var(--text-secondary);">我会根据你的身体感受贴心调整今日恢复建议</p>
      </div>

      <div class="checkin-options-grid">
        <div class="checkin-opt-card" data-status="good">
          <span>😊</span>
          <b>状态饱满</b>
          <small>精力充沛，准备开练</small>
        </div>
        <div class="checkin-opt-card" data-status="normal">
          <span>😐</span>
          <b>一般平稳</b>
          <small>正常节奏，按部就班</small>
        </div>
        <div class="checkin-opt-card" data-status="tired">
          <span>😫</span>
          <b>略感疲惫</b>
          <small>肌肉酸痛，降低容量</small>
        </div>
        <div class="checkin-opt-card" data-status="sleep_poor">
          <span>😴</span>
          <b>睡眠不足</b>
          <small>以主动拉伸恢复为主</small>
        </div>
      </div>

      <button class="btn btn-outline btn-block" id="btn-close-checkin">稍后再说</button>
    `;

    $('#btn-close-checkin').onclick = () => modal.classList.add('hidden');

    content.querySelectorAll('.checkin-opt-card').forEach(card => {
      card.onclick = () => {
        const st = card.dataset.status;
        DB.saveTodayCheckIn(st);
        CompanionEngine.addXP(20, '完成每日状态打卡');
        modal.classList.add('hidden');
        toast('✅ 收到！已为你优化今日建议');
        renderHome();
      };
    });
  }

  function openBuddyJourneyModal() {
    const companion = DB.getCompanion();
    const modal = $('#buddy-journey-modal');
    const content = $('#buddy-journey-content');
    modal.classList.remove('hidden');

    const currentStageObj = CompanionEngine.STAGES.find(s => s.key === companion.stage) || CompanionEngine.STAGES[0];

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:18px; font-weight:900;">🌟 伙伴成长历程</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-journey">✕</button>
      </div>

      <div style="text-align:center; padding:12px; background:var(--bg); border-radius:var(--radius); margin-bottom:16px;">
        <div style="font-size:48px;">${currentStageObj.icon}</div>
        <div style="font-size:16px; font-weight:900; margin-top:4px;">${companion.name} (Lv.${companion.level})</div>
        <div style="font-size:12px; color:var(--text-secondary);">${currentStageObj.name} · ${currentStageObj.title}</div>
      </div>

      <div style="font-size:13px; font-weight:800; margin-bottom:8px;">📜 共同走过的蜕变足迹：</div>
      <div class="journey-timeline">
        ${companion.milestones.slice().reverse().map(m => `
          <div class="journey-item">
            <div class="journey-dot">${m.icon || '⭐'}</div>
            <div class="journey-content">
              <b>${escapeHTML(m.title)}</b>
              <span>${m.desc}</span>
              <div style="font-size:10px; color:var(--text-secondary); margin-top:2px;">${new Date(m.date).toLocaleDateString()}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    $('#btn-close-journey').onclick = () => modal.classList.add('hidden');
  }

  function triggerEvolutionCelebration(stageObj) {
    launchConfetti();
    const modal = $('#buddy-evolution-modal');
    const content = $('#buddy-evolution-content');
    modal.classList.remove('hidden');

    content.innerHTML = `
      <div class="evolution-card">
        <span class="badge-pro" style="background:var(--success);">EVOLUTION!</span>
        <h2 style="font-size:24px; font-weight:900; margin-top:8px;">你的伙伴进化了！</h2>
        <div class="evolution-anim-avatar">${stageObj.icon}</div>
        <h3 style="font-size:18px; font-weight:800;">迈入【${stageObj.name}】形态</h3>
        <p style="font-size:13px; color:var(--text-secondary); margin:8px 0 20px;">
          你变强，它也成长。这是你们共同坚持的最好见证！
        </p>
        <button class="btn btn-primary btn-block" id="btn-close-evolve">见证荣耀并继续加油</button>
      </div>
    `;

    $('#btn-close-evolve').onclick = () => {
      modal.classList.add('hidden');
      renderHome();
    };
  }
  window.triggerEvolutionCelebration = triggerEvolutionCelebration;

  function openExerciseHistoryModal(exerciseName) {
    const modal = $('#exercise-history-modal');
    const content = $('#exercise-history-content');
    const history = DB.getExerciseHistory(exerciseName);
    modal.classList.remove('hidden');

    if (!history) {
      content.innerHTML = `
        <div style="text-align:center; padding:20px;">
          <h3>${escapeHTML(exerciseName)}</h3>
          <p style="color:var(--text-secondary); margin-top:8px;">暂无历史记录，完成该动作后将自动生成 8 周力量趋势。</p>
          <button class="btn btn-secondary btn-block" style="margin-top:16px;" id="btn-close-hist">关闭</button>
        </div>
      `;
      $('#btn-close-hist').onclick = () => modal.classList.add('hidden');
      return;
    }

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:18px; font-weight:900;">${escapeHTML(exerciseName)}</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-hist">✕</button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${history.best1RM} <small style="font-size:11px;">kg</small></div>
          <div class="stat-label">历史预估 1RM 极限</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--success);">${history.progressPercent > 0 ? `+${history.progressPercent}%` : `${history.progressPercent}%`}</div>
          <div class="stat-label">8 周力量进阶幅度</div>
        </div>
      </div>

      <div class="card" style="padding:12px; margin-bottom:12px;">
        <div class="card-title" style="font-size:13px;">8 周历史训练流</div>
        <div style="max-height:180px; overflow-y:auto;">
          ${history.history.slice(-8).reverse().map(h => `
            <div class="exercise-row">
              <div class="exercise-info">
                <b>${h.dateStr}</b>
                <span>${h.setsDetail?.length || 1} 组 · 最高负重 ${h.weight}kg · 容量 ${h.volume}kg</span>
              </div>
              <span style="font-weight:800; color:var(--primary); font-size:12px;">1RM: ${h.estimated1RM}kg</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    $('#btn-close-hist').onclick = () => modal.classList.add('hidden');
  }
  window.openExHistory = openExerciseHistoryModal;

  function openMetricEntryModal() {
    const modal = $('#metric-entry-modal');
    const content = $('#metric-entry-content');
    modal.classList.remove('hidden');

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <h3 style="font-size:18px; font-weight:900;">⚖️ 记录今日身体围度</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-metric-entry">✕</button>
      </div>

      <form id="form-full-metric" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <label style="font-size:12px; font-weight:700;">体重 (kg) *
          <input class="set-input-live" id="m-weight" type="number" step="0.1" placeholder="如 72.5" required>
        </label>
        <label style="font-size:12px; font-weight:700;">体脂率 (%)
          <input class="set-input-live" id="m-fat" type="number" step="0.1" placeholder="如 18.0">
        </label>
        <label style="font-size:12px; font-weight:700;">腰围 (cm)
          <input class="set-input-live" id="m-waist" type="number" step="0.5" placeholder="如 80">
        </label>
        <label style="font-size:12px; font-weight:700;">胸围 (cm)
          <input class="set-input-live" id="m-chest" type="number" step="0.5" placeholder="如 98">
        </label>
        <label style="font-size:12px; font-weight:700;">臀围 (cm)
          <input class="set-input-live" id="m-hips" type="number" step="0.5" placeholder="如 95">
        </label>
        <label style="font-size:12px; font-weight:700;">左臂围 (cm)
          <input class="set-input-live" id="m-arm-l" type="number" step="0.5" placeholder="如 36">
        </label>
        <label style="font-size:12px; font-weight:700;">右臂围 (cm)
          <input class="set-input-live" id="m-arm-r" type="number" step="0.5" placeholder="如 36.5">
        </label>
        <label style="font-size:12px; font-weight:700;">大腿围 (cm)
          <input class="set-input-live" id="m-thigh" type="number" step="0.5" placeholder="如 56">
        </label>
        <button class="btn btn-primary btn-block" style="grid-column: span 2; margin-top:8px;">保存身体指标</button>
      </form>
    `;

    $('#btn-close-metric-entry').onclick = () => modal.classList.add('hidden');

    $('#form-full-metric').onsubmit = e => {
      e.preventDefault();
      DB.addBodyMetric({
        weight: $('#m-weight').value,
        bodyFat: $('#m-fat').value,
        waist: $('#m-waist').value,
        chest: $('#m-chest').value,
        hips: $('#m-hips').value,
        armLeft: $('#m-arm-l').value,
        armRight: $('#m-arm-r').value,
        thigh: $('#m-thigh').value
      });
      modal.classList.add('hidden');
      toast('✅ 身体围度指标已保存！');
      renderProfile();
    };
  }

  function openPhotoCompareModal() {
    const photos = DB.getProgressPhotos();
    if (photos.length < 2) return;

    const modal = $('#photo-compare-modal');
    const content = $('#photo-compare-content');
    modal.classList.remove('hidden');

    const oldest = photos[photos.length - 1];
    const newest = photos[0];

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:18px; font-weight:900;">📸 Before vs After 对比</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-compare">✕</button>
      </div>

      <div class="compare-container">
        <div class="compare-card">
          <img src="${oldest.dataUrl}">
          <div class="compare-label" style="color:var(--text-secondary);">BEFORE</div>
          <small style="font-size:10px; color:var(--text-secondary);">${new Date(oldest.timestamp).toLocaleDateString()}</small>
        </div>
        <div class="compare-card">
          <img src="${newest.dataUrl}">
          <div class="compare-label" style="color:var(--success);">AFTER</div>
          <small style="font-size:10px; color:var(--text-secondary);">${new Date(newest.timestamp).toLocaleDateString()}</small>
        </div>
      </div>

      <p style="font-size:12px; color:var(--text-secondary); text-align:center;">
        见证坚持的力量 · 距离最初记录已过去 ${Math.max(1, Math.round((newest.timestamp - oldest.timestamp) / 86400000))} 天
      </p>
    `;

    $('#btn-close-compare').onclick = () => modal.classList.add('hidden');
  }

  // ====== 9. 记录页 ======
  function renderLog() {
    const all = DB.getActivities().sort((a, b) => b.timestamp - a.timestamp);
    const prs = DB.getAllPRs();

    $('#log-content').innerHTML = `
      <div class="card">
        <div class="card-title">🏆 个人力量里程碑 (Personal Records)</div>
        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
          ${Object.entries(prs).map(([name, pr]) => `
            <div class="stat-card" style="cursor:pointer;" onclick="window.openExHistory('${escapeHTML(name)}')">
              <div style="font-size:12px; font-weight:800;">${escapeHTML(name)}</div>
              <div style="font-size:16px; font-weight:900; color:var(--primary); margin-top:2px;">
                ${pr.maxWeight} kg <small style="font-size:10px; color:var(--text-secondary);">(1RM: ${pr.max1RM})</small>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title">历史训练流 (${all.length})</div>
        ${all.slice(0, 15).map(a => `
          <div class="exercise-row" style="cursor:pointer;" onclick="window.openExHistory('${escapeHTML(a.exercise)}')">
            <div class="exercise-info">
              <b>${escapeHTML(a.exercise)} ${a.isPR ? '<span class="badge-pro" style="background:var(--accent);">PR!</span>' : ''}</b>
              <span>${formatDate(a.timestamp)} · ${a.sets} 组 · 容量 ${(a.volume || 0).toLocaleString()}kg</span>
            </div>
            <span style="font-size:12px; font-weight:800; color:var(--primary);">1RM: ${a.estimated1RM || '-'}kg</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ====== 10. 计划页 ======
  function renderPlan() {
    const profile = DB.getProfile();
    if (!profile) return renderQuiz($('#plan-root'));
    const plan = DB.getPlan() || generatePlan(profile);

    $('#plan-root').innerHTML = `
      <div style="text-align:center; margin-bottom:16px;">
        <h2 style="font-size:20px; font-weight:900;">${plan.splitName}</h2>
        <p style="font-size:12px; color:var(--text-secondary); margin-top:2px;">
          ${plan.splitDescription} · 为 ${escapeHTML(profile.name)} 定制
        </p>
      </div>

      ${plan.days.map(day => `
        <article class="card" style="padding:14px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:15px; font-weight:800;">第 ${day.day} 天 · ${day.name}</span>
            <button class="btn btn-sm btn-primary" onclick="window.startPlanDay(${day.day})">⚡ 开练</button>
          </div>
          <div>
            ${day.exercises.map((ex, idx) => `
              <div class="exercise-row">
                <div class="exercise-info">
                  <b style="cursor:pointer; text-decoration:underline;" onclick="window.openExGuide('${escapeHTML(ex.name)}')">
                    ${escapeHTML(ex.name)} 📖
                  </b>
                  <span>${groups[ex.muscleGroup]?.[0] || ex.muscleGroup} · 建议 ${ex.sets} 组 × ${ex.reps}</span>
                </div>
                <button class="btn btn-sm btn-outline" onclick="window.swapPlanDayEx(${day.day}, ${idx}, '${ex.name}', '${ex.muscleGroup}')">🔄 换</button>
              </div>
            `).join('')}
          </div>
        </article>
      `).join('')}
    `;
  }
  window.startPlanDay = dayNum => {
    const plan = DB.getPlan();
    const day = plan.days.find(d => d.day === dayNum);
    if (day) openWorkoutMode(day);
  };
  window.swapPlanDayEx = (dayNum, idx, name, group) => {
    openSwapModal(name, group, newEx => {
      const plan = DB.getPlan();
      plan.days.find(d => d.day === dayNum).exercises[idx] = newEx;
      DB.savePlan(plan);
      toast(`✅ 已替换为 ${newEx.name}`);
      renderPlan();
    });
  };

  // ====== 11. 个人中心与身材追踪 ======
  let currentMetricsRange = '30D';

  function renderProfile() {
    const profile = DB.getProfile();
    const streak = AnalyticsEngine.calculateStreak();
    const consistency = AnalyticsEngine.calculateConsistency(30);
    const weeklyVol = AnalyticsEngine.calculateWeeklyVolumeChange();
    const metrics = DB.getBodyMetrics(profile?.id, currentMetricsRange);
    const photos = DB.getProgressPhotos();
    const latestM = metrics[metrics.length - 1] || {};

    const weightDelta = AnalyticsEngine.getMetricDelta('weight');
    const waistDelta = AnalyticsEngine.getMetricDelta('waist');

    $('#profile-content').innerHTML = `
      <div class="consistency-badge-card">
        <div class="consistency-header">
          <span style="font-size:14px; font-weight:800;">🔥 训练坚持度 (Consistency)</span>
          <span style="color:#10B981; font-weight:900;">连续 ${streak} 天</span>
        </div>
        <div class="consistency-bar-bg">
          <div class="consistency-bar-fill" style="width: ${consistency.percent}%;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:11px; opacity:0.8; margin-top:4px;">
          <span>过去 30 天打卡: ${consistency.workoutDays} / ${consistency.expectedDays} 天</span>
          <span>达成率: ${consistency.percent}%</span>
        </div>
        <div style="font-size:11px; color:#A7F3D0; margin-top:8px;">
          ⚡ 本周训练容量: <b>${(weeklyVol.thisVol || 0).toLocaleString()} kg</b>
          (${weeklyVol.deltaPercent >= 0 ? `+${weeklyVol.deltaPercent}%` : `${weeklyVol.deltaPercent}%`} 环比上周)
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>⚖️ 身体数据看板</span>
          <button class="btn btn-sm btn-primary" id="btn-open-metric-form" style="padding:3px 8px; font-size:11px;">＋ 记录数据</button>
        </div>

        <div class="metrics-tabs">
          ${['7D', '30D', '90D', '1Y'].map(r => `
            <button class="metrics-tab-btn ${currentMetricsRange === r ? 'active' : ''}" data-range="${r}">${r}</button>
          `).join('')}
        </div>

        <div class="stats-grid" style="margin-bottom:12px;">
          <div class="stat-card">
            <div class="stat-value">
              ${latestM.weight || '--'} <small style="font-size:11px;">kg</small>
              ${weightDelta ? `<span class="metric-delta-badge ${weightDelta.diff <= 0 ? 'delta-down' : 'delta-up'}">${weightDelta.diff <= 0 ? `↓ ${Math.abs(weightDelta.diff)}` : `↑ ${weightDelta.diff}`}</span>` : ''}
            </div>
            <div class="stat-label">最新体重</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">
              ${latestM.waist || '--'} <small style="font-size:11px;">cm</small>
              ${waistDelta ? `<span class="metric-delta-badge ${waistDelta.diff <= 0 ? 'delta-down' : 'delta-up'}">${waistDelta.diff <= 0 ? `↓ ${Math.abs(waistDelta.diff)}` : `↑ ${waistDelta.diff}`}</span>` : ''}
            </div>
            <div class="stat-label">最新腰围</div>
          </div>
        </div>

        <div style="font-size:12px; font-weight:700; color:var(--text-secondary); margin-bottom:4px;">体重变化走势 (${currentMetricsRange})</div>
        <div class="mini-trend-chart">
          ${metrics.length ? metrics.map((m, idx) => {
            const minW = Math.min(...metrics.map(x => x.weight || 70));
            const maxW = Math.max(...metrics.map(x => x.weight || 80));
            const h = maxW === minW ? 50 : Math.max(15, Math.round(((m.weight - minW) / (maxW - minW || 1)) * 80 + 15));
            return `<div class="mini-trend-bar ${idx === metrics.length - 1 ? 'latest' : ''}" style="height:${h}%;"></div>`;
          }).join('') : '<div style="font-size:11px; color:var(--text-secondary); text-align:center; width:100%; padding:20px 0;">当前周期暂无数据</div>'}
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>📸 进度照片与对比</span>
          ${photos.length >= 2 ? `<button class="btn btn-sm btn-secondary" id="btn-open-compare" style="padding:3px 8px; font-size:11px;">🔍 Before / After 对比</button>` : ''}
        </div>

        <div class="photos-gallery">
          <label class="photo-upload-tile">
            <span style="font-size:24px;">＋</span>
            <span style="font-size:10px; font-weight:700; color:var(--text-secondary); margin-top:4px;">拍照记录</span>
            <input type="file" accept="image/*" id="photo-file-input" style="display:none;">
          </label>

          ${photos.map(p => `
            <div class="photo-card-item">
              <img src="${p.dataUrl}">
              <button class="photo-delete-btn" data-id="${p.id}">✕</button>
              <span class="photo-badge-date">${new Date(p.timestamp).toLocaleDateString('zh-CN', { month:'numeric', day:'numeric' })}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>🤖 AI Coach 智能体设置</span>
          <span class="ai-mode-pill ${DB.getAIConfig().mode === 'local' ? 'mode-local' : (DB.getAIConfig().customApiKey ? 'mode-custom' : 'mode-online')}">
            ${DB.getAIConfig().mode === 'local' ? '🟡 本地离线' : (DB.getAIConfig().customApiKey ? '🔑 自定义 API' : '🟢 免登录在线')}
          </span>
        </div>
        <p style="font-size:11px; color:var(--text-secondary); margin-bottom:10px; line-height:1.5;">
          默认免登录直连免费公开接口，断网或超时自动降级本地智能引擎。如需解除匿名限频，可在下方填写您自己的 OpenAI 兼容接口密钥（仅存于本机浏览器 localStorage，绝不上传第三方）。
        </p>
        <form id="form-ai-config" style="display:flex; flex-direction:column; gap:8px;">
          <label style="font-size:12px; font-weight:700;">运行模式
            <select class="form-select" id="ai-cfg-mode" style="margin-top:4px;">
              <option value="auto" ${DB.getAIConfig().mode === 'auto' ? 'selected' : ''}>自动模式（优先联网，失败自动降级本地）</option>
              <option value="local" ${DB.getAIConfig().mode === 'local' ? 'selected' : ''}>纯本地离线模式（零网络请求）</option>
            </select>
          </label>
          <label style="font-size:12px; font-weight:700;">可选自定义 API 地址 (OpenAI 兼容)
            <input class="set-input-live" id="ai-cfg-url" type="url" value="${escapeHTML(DB.getAIConfig().customBaseUrl)}" placeholder="如 https://gen.pollinations.ai/v1/chat/completions" style="text-align:left; padding:0 10px; font-size:12px; margin-top:4px;">
          </label>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <label style="font-size:12px; font-weight:700;">模型名称
              <input class="set-input-live" id="ai-cfg-model" type="text" value="${escapeHTML(DB.getAIConfig().customModel)}" placeholder="如 openai / deepseek-chat" style="text-align:left; padding:0 10px; font-size:12px; margin-top:4px;">
            </label>
            <label style="font-size:12px; font-weight:700;">API Key (仅存本地)
              <input class="set-input-live" id="ai-cfg-key" type="password" value="${escapeHTML(DB.getAIConfig().customApiKey)}" placeholder="留空则使用免 Key 方案" style="text-align:left; padding:0 10px; font-size:12px; margin-top:4px;">
            </label>
          </div>
          <div style="display:flex; gap:8px; margin-top:4px;">
            <button type="submit" class="btn btn-primary btn-sm" style="flex:1;">💾 保存设置</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-test-ai-conn">🔌 测试连通</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-clear-ai-key">清除密钥</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-title">👤 个人档案设置</div>
        <div style="font-size:13px; line-height:1.8;">
          <div>昵称：<b>${profile ? escapeHTML(profile.name) : '-'}</b></div>
          <div>训练经验：<b>${profile ? profile.experience : '-'}</b></div>
          <div>训练频次：<b>每周 ${profile ? profile.frequency : '-'} 天</b></div>
        </div>
        <button class="btn btn-secondary btn-block" style="margin-top:10px;" id="btn-re-quiz">重新填写问卷</button>
      </div>
    `;

    document.querySelectorAll('.metrics-tab-btn').forEach(btn => {
      btn.onclick = () => {
        currentMetricsRange = btn.dataset.range;
        renderProfile();
      };
    });

    $('#btn-open-metric-form').onclick = openMetricEntryModal;

    $('#photo-file-input').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        toast('⏳ 正在压缩优化照片...');
        const compressedDataUrl = await compressImageFile(file, 600, 0.6);
        DB.addProgressPhoto({ dataUrl: compressedDataUrl, type: 'front' });
        toast('🎉 照片保存成功！');
        renderProfile();
      } catch (_) {
        toast('❌ 照片处理失败，请重试');
      }
    };

    document.querySelectorAll('.photo-delete-btn').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        if (confirm('确定删除该张进度照片吗？')) {
          DB.deleteProgressPhoto(btn.dataset.id);
          toast('🗑️ 照片已删除');
          renderProfile();
        }
      };
    });

    const compareBtn = $('#btn-open-compare');
    if (compareBtn) compareBtn.onclick = openPhotoCompareModal;

    $('#btn-re-quiz').onclick = () => renderQuiz($('#profile-content'));

    const aiCfgForm = $('#form-ai-config');
    if (aiCfgForm) {
      aiCfgForm.onsubmit = e => {
        e.preventDefault();
        DB.saveAIConfig({
          mode: $('#ai-cfg-mode').value,
          customBaseUrl: $('#ai-cfg-url').value,
          customModel: $('#ai-cfg-model').value,
          customApiKey: $('#ai-cfg-key').value
        });
        toast('✅ AI Coach 配置已保存至本地');
        renderProfile();
      };
    }
    const btnTestConn = $('#btn-test-ai-conn');
    if (btnTestConn) {
      btnTestConn.onclick = async () => {
        btnTestConn.disabled = true;
        btnTestConn.textContent = '⏳ 测试中...';
        try {
          const res = await AICoachAgent.testConnection();
          if (res.ok) toast(`✅ 连通成功：${res.providerName}`);
          else toast(`🟡 联网不可用，将自动降级本地模式（${res.reason.slice(0, 32)}）`);
        } catch (err) {
          toast(`🟡 测试异常：${err.message}`);
        } finally {
          btnTestConn.disabled = false;
          btnTestConn.textContent = '🔌 测试连通';
        }
      };
    }
    const btnClearKey = $('#btn-clear-ai-key');
    if (btnClearKey) {
      btnClearKey.onclick = () => {
        DB.saveAIConfig({ ...DB.getAIConfig(), customApiKey: '' });
        toast('🗑️ 已清除本地保存的 API Key');
        renderProfile();
      };
    }
  }

  // ====== 12. 初次建档问卷 ======
  function renderQuiz(container) {
    container.innerHTML = `
      <div style="text-align:center; margin-bottom:20px;">
        <h2 style="font-size:22px; font-weight:900;">🎯 建立你的训练档案</h2>
        <p style="font-size:12px; color:var(--text-secondary);">算法将根据你的目标与经验动态定制训练伙伴与进阶方案</p>
      </div>
      <form id="quiz-form" style="display:flex; flex-direction:column; gap:14px;">
        <label style="font-size:13px; font-weight:700;">你的名字
          <input class="set-input-live" id="q-name" required placeholder="如：Alex" style="text-align:left; padding:0 12px; margin-top:4px;">
        </label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <label style="font-size:13px; font-weight:700;">每周训练天数
            <select class="set-select-rir" id="q-freq" style="margin-top:4px;">
              <option value="3">3 天 (全身激活)</option>
              <option value="4" selected>4 天 (上下分化)</option>
              <option value="5">5 天 (推拉腿 PPL)</option>
            </select>
          </label>
          <label style="font-size:13px; font-weight:700;">训练经验
            <select class="set-select-rir" id="q-exp" style="margin-top:4px;">
              <option value="beginner">初学者</option>
              <option value="intermediate" selected>中级进阶</option>
              <option value="advanced">高阶老手</option>
            </select>
          </label>
        </div>
        <button class="btn btn-primary btn-block" style="margin-top:10px;">⚡ 生成周计划并领养 Buddy</button>
      </form>
    `;

    $('#quiz-form').onsubmit = e => {
      e.preventDefault();
      const p = DB.saveProfile({
        name: $('#q-name').value.trim(),
        frequency: $('#q-freq').value,
        experience: $('#q-exp').value
      });
      generatePlan(p);
      DB.getCompanion(); // 初始化伙伴
      launchConfetti();
      toast('🎉 计划生成成功！Buddy 已来到你的身边');
      switchPage('home');
    };
  }


  // ====== 12.5 V4 AI Coach 智能教练多轮对话与状态流转模态框 ======
  let aiSending = false;
  let lastFailedPrompt = '';

  function openAICoachModal() {
    const modal = $('#ai-coach-modal');
    modal.classList.remove('hidden');
    renderAICoachModal();
  }
  window.openAICoach = openAICoachModal;

  function renderAICoachModal() {
    const content = $('#ai-coach-content');
    const history = DB.getAIChatHistory();
    const state = DB.getAIState();
    const cfg = DB.getAIConfig();
    const recovery = RecoveryEngine.calculateRecovery();
    const currentMode = cfg.mode === 'local' ? 'local' : (state.lastMode || (cfg.customApiKey ? 'custom' : 'online'));
    const modeLabel = currentMode === 'custom' ? '🔑 自定义 API' : currentMode === 'online' ? '🟢 在线 AI 模式' : '🟡 本地智能模式';
    const phaseLabel = AICoachAgent.PHASE_LABELS[state.phase] || AICoachAgent.PHASE_LABELS.IDLE;

    const quickStarters = [
      '😴 昨晚只睡4小时，今天腿很酸，还能练吗？',
      '🔥 今天状态爆棚，卧推想尝试突破加重',
      '🤕 右肩有点不舒服，今天推举想换个动作',
      '😫 稍微有点累但不想断签，帮我降低容量'
    ];

    content.innerHTML = `
      <div class="ai-modal-header">
        <div>
          <div style="display:flex; align-items:center; gap:6px;">
            <h3 style="font-size:17px; font-weight:900;">🧠 AI Coach 智能教练</h3>
            <span class="ai-mode-pill mode-${currentMode}">${modeLabel}</span>
          </div>
          <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">
            状态机：<b>${phaseLabel}</b> · 恢复分 ${recovery.score}/100
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-sm btn-outline" id="btn-ai-clear" title="清空对话">清空</button>
          <button class="btn btn-sm btn-outline" id="btn-ai-close">✕</button>
        </div>
      </div>

      <div class="ai-chat-stream" id="ai-chat-stream">
        ${history.length === 0 ? `
          <div class="ai-welcome-box">
            <div style="font-size:28px; margin-bottom:4px;">🌅</div>
            <b>开启今日「晨间决策流」</b>
            <p>告诉我你昨晚的睡眠、肌肉酸痛或今日目标，我会结合你的恢复评分（${recovery.score}/100）与历史记录动态决策，并直接联动修改计划或替换动作。</p>
            <div class="ai-quick-chips">
              ${quickStarters.map(q => `<button class="ai-chip-btn" data-prompt="${escapeHTML(q)}">${escapeHTML(q)}</button>`).join('')}
            </div>
          </div>
        ` : history.map(m => {
          if (m.role === 'user') {
            return `<div class="ai-msg ai-msg-user"><div class="ai-bubble-user">${escapeHTML(m.content)}</div></div>`;
          }
          const dec = m.decision;
          const meta = dec ? (AICoachAgent.ACTION_META[dec.action] || AICoachAgent.ACTION_META.encouragement) : null;
          return `
            <div class="ai-msg ai-msg-bot">
              <div class="ai-bubble-bot">
                <div class="ai-reply-text">${escapeHTML(m.content)}</div>
                ${dec ? `
                  <div class="ai-decision-card" style="border-left-color:${meta.color};">
                    <div class="ai-decision-head">
                      <span class="ai-action-badge" style="background:${meta.color};">${meta.icon} ${meta.label}</span>
                      <span class="ai-meta-src">${m.mode === 'local' ? '本地引擎' : '在线大模型'}</span>
                    </div>
                    <div class="ai-decision-reason">依据：${escapeHTML(dec.reason)}</div>
                    <button class="btn btn-sm btn-primary btn-block ai-exec-btn" data-msgid="${m.id}" ${m.executed ? 'disabled' : ''}>
                      ${m.executed ? '✅ 已执行该决策' : meta.btnText}
                    </button>
                  </div>
                  ${Array.isArray(dec.nextSuggestions) && dec.nextSuggestions.length ? `
                    <div class="ai-followup-row">
                      ${dec.nextSuggestions.map(s => `<button class="ai-followup-chip" data-prompt="${escapeHTML(s)}">${escapeHTML(s)}</button>`).join('')}
                    </div>
                  ` : ''}
                ` : ''}
                ${m.metaNote ? `<div class="ai-meta-note">${escapeHTML(m.metaNote)}</div>` : ''}
              </div>
            </div>
          `;
        }).join('')}
        ${aiSending ? `<div class="ai-msg ai-msg-bot"><div class="ai-bubble-bot ai-typing">🧠 AI Coach 正在结合你的恢复分与训练历史分析决策...</div></div>` : ''}
      </div>

      ${lastFailedPrompt ? `
        <div class="ai-error-bar">
          <span>上次请求异常</span>
          <button class="btn btn-sm btn-secondary" id="btn-ai-retry">🔄 重试</button>
        </div>
      ` : ''}

      <form class="ai-input-bar" id="ai-chat-form">
        <input class="ai-input-field" id="ai-chat-input" type="text" placeholder="说说你今天的状态，如：昨晚没睡好，腿有点酸..." ${aiSending ? 'disabled' : ''} autocomplete="off">
        <button class="btn btn-primary btn-sm" type="submit" ${aiSending ? 'disabled' : ''}>发送</button>
      </form>
    `;

    const stream = $('#ai-chat-stream');
    if (stream) stream.scrollTop = stream.scrollHeight;

    $('#btn-ai-close').onclick = () => $('#ai-coach-modal').classList.add('hidden');
    $('#btn-ai-clear').onclick = () => {
      AICoachAgent.clearConversation();
      lastFailedPrompt = '';
      toast('🧹 对话与决策状态已重置');
      renderAICoachModal();
      renderHome();
    };

    content.querySelectorAll('.ai-chip-btn, .ai-followup-chip').forEach(btn => {
      btn.onclick = () => handleAISend(btn.dataset.prompt);
    });

    content.querySelectorAll('.ai-exec-btn').forEach(btn => {
      btn.onclick = () => {
        const msgId = btn.dataset.msgid;
        const hist = DB.getAIChatHistory();
        const found = hist.find(x => x.id === msgId);
        if (found && found.decision) handleExecuteAIDecision(found.decision, msgId);
      };
    });

    const retryBtn = $('#btn-ai-retry');
    if (retryBtn) {
      retryBtn.onclick = () => {
        const p = lastFailedPrompt;
        lastFailedPrompt = '';
        handleAISend(p);
      };
    }

    $('#ai-chat-form').onsubmit = e => {
      e.preventDefault();
      const val = $('#ai-chat-input').value.trim();
      if (!val || aiSending) return;
      handleAISend(val);
    };
  }

  async function handleAISend(text) {
    if (!text || aiSending) return;
    aiSending = true;
    lastFailedPrompt = '';
    renderAICoachModal();
    try {
      await AICoachAgent.sendMessage(text);
    } catch (err) {
      lastFailedPrompt = text;
      toast(`⚠️ ${err.message || '请求失败，请点击重试'}`);
    } finally {
      aiSending = false;
      renderAICoachModal();
      renderHome();
    }
  }

  function handleExecuteAIDecision(decision, msgId) {
    const res = AICoachAgent.executeDecisionAction(decision, msgId);
    if (!res.ok) {
      toast(`⚠️ ${res.summary || '执行失败'}`);
      return;
    }

    toast(`✅ ${res.summary}`);
    renderAICoachModal();
    renderHome();

    if (res.action === 'reduce_volume') {
      // 刷新计划页并在当前弹窗反馈
      if ($('#page-plan').classList.contains('active')) renderPlan();
    } else if (res.action === 'rest_day') {
      $('#ai-coach-modal').classList.add('hidden');
      openAIRecoveryModal(decision, res.recoveryPlan);
    } else if (res.action === 'swap_exercise' && res.swapTarget) {
      $('#ai-coach-modal').classList.add('hidden');
      const t = res.swapTarget;
      openSwapModal(t.exerciseName, t.muscleGroup, newEx => {
        const plan = DB.getPlan();
        const day = plan && plan.days.find(d => d.day === t.dayNum);
        if (day && day.exercises[t.exIdx]) {
          day.exercises[t.exIdx] = newEx;
          DB.savePlan(plan);
          toast(`✅ AI 联动替换成功：${t.exerciseName} → ${newEx.name}`);
          renderPlan();
          renderHome();
        }
      });
      const sel = $('#swap-reason-select');
      if (sel) {
        sel.value = t.swapReason;
        sel.dispatchEvent(new Event('change'));
      }
    } else if (res.action === 'progress_overload' || res.action === 'normal_train') {
      const plan = DB.getPlan();
      const dayPlan = (res.overloadInfo && res.overloadInfo.dayPlan) || res.dayPlan || (plan && plan.days[0]);
      if (dayPlan) {
        $('#ai-coach-modal').classList.add('hidden');
        openWorkoutMode(dayPlan);
      } else {
        $('#ai-coach-modal').classList.add('hidden');
        switchPage('plan');
      }
    }
  }

  function openAIRecoveryModal(decision, recoveryPlan) {
    const modal = $('#ai-recovery-modal');
    const content = $('#ai-recovery-content');
    const recovery = RecoveryEngine.calculateRecovery();
    modal.classList.remove('hidden');

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:18px; font-weight:900;">🧘 今日主动恢复方案</h3>
        <button class="btn btn-sm btn-outline" id="btn-close-ai-rec">✕</button>
      </div>
      <div class="coach-insight-card" style="margin-bottom:12px;">
        <div class="coach-header"><span>🧠</span> <span>AI COACH 恢复处方</span></div>
        <div class="coach-text">${escapeHTML(decision.reason || '当前身体需要优先修复')}</div>
      </div>
      <div style="font-size:13px; font-weight:800; margin-bottom:8px;">📋 推荐执行清单（当前恢复分 ${recovery.score}/100）：</div>
      ${(recoveryPlan || []).map((step, i) => `
        <div class="guide-step-box"><b>步骤 ${i + 1}：</b>${escapeHTML(step)}</div>
      `).join('')}
      <div style="display:flex; gap:8px; margin-top:14px;">
        <button class="btn btn-success btn-block" id="btn-finish-recovery">✅ 完成主动恢复 (+25 XP)</button>
      </div>
      <button class="btn btn-outline btn-block" style="margin-top:8px;" id="btn-back-ai-coach">💬 返回 AI Coach 继续沟通</button>
    `;

    $('#btn-close-ai-rec').onclick = () => modal.classList.add('hidden');
    $('#btn-finish-recovery').onclick = () => {
      if (window.CompanionEngine) CompanionEngine.addXP(25, '完成 AI 主动恢复方案');
      modal.classList.add('hidden');
      launchConfetti();
      toast('🌿 主动恢复打卡完成！Buddy 获得 +25 XP');
      renderHome();
    };
    $('#btn-back-ai-coach').onclick = () => {
      modal.classList.add('hidden');
      openAICoachModal();
    };
  }

  // ====== 13. Toast 提示 ======
  function toast(msg) {
    const old = $('.toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }

  switchPage(DB.getProfile() ? 'home' : 'plan');
});