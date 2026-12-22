/* ======================================
   FitTracker Pro V4 - Entry Initialization
   ====================================== */

document.addEventListener('DOMContentLoaded', () => {
  const profile = DB.getProfile();
  if (profile) {
    const plan = DB.getPlan();
    if (!plan) generatePlan(profile);
    DB.getCompanion(); // 确保 Buddy 实体存在
    DB.getAIState();   // 确保 V4 AI 智能体状态机持久化节点存在
  }
});