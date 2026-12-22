# FitTracker Pro V4 — AI 智能健身计划追踪与决策应用

## 一、项目简介

**FitTracker Pro V4** 是一款纯原生 HTML / CSS / JavaScript 开发的离线优先多页面 Web 应用，基于浏览器 `localStorage` 持久化存储，无框架、无 npm 依赖、无构建步骤，双击 `index.html` 即可在浏览器中直接运行。

在 V1（MVP 闭环）→ V2（五引擎力量体系）→ V3（Buddy 游戏化陪练）的基础上，**V4 将 Buddy 升级为具备多轮决策能力的「AI Coach 智能教练」**，达到《人工智能应用实践》课程任务书**挑战档**要求：

1. **多轮上下文管理**：动态注入用户档案、7 肌群恢复评分、本周容量、PR 纪录、近期训练与今日计划；自动维护标准 `system / user / assistant` 消息数组并执行 8 条滑动窗口裁剪；内置健身领域安全护栏。
2. **状态流转（AI 输出决定下一步）**：约束模型输出严格 JSON 决策（`normal_train` / `reduce_volume` / `rest_day` / `swap_exercise` / `progress_overload` / `encouragement`），前端据此驱动真实业务动作——下调今日计划组数（支持一键恢复原计划）、调用 `getSmartAlternatives` 弹出智能替换、对接 `ProgressionEngine` 给出加重建议、切换至主动恢复视图或直接进入全屏训练模式。
3. **结果校验与强制降级**：支持剥离 `<think>` 与 Markdown 代码块的 JSON 提取与 Schema 校验；校验失败自动附带格式提醒重试 1 次；联网超时（18 秒）、断网或限频时无缝降级至本地多轮规则决策引擎，并在界面顶部明示当前运行模式。

---

## 二、快速打开与运行方式

1. 解压项目文件夹，确保目录内所有文件位于同一层级；
2. 直接双击 `index.html`（推荐使用 Chrome / Edge / Safari / Firefox 最新版）即可打开运行，**无需启动任何本地服务器**；
3. 如需体验「晨间决策流」：
   - 首次打开先在「计划」页完成 10 秒建档问卷；
   - 回到「首页」点击顶部 `🧠 AI 教练` 或 Buddy 卡片中的 `🧠 唤醒 AI Coach（晨间决策流）`；
   - 选择快捷场景或自由输入身体状态，查看结构化决策卡片并点击一键执行，随后可继续点击追问标签体验多轮动态调整。

---

## 三、目录结构

```text
FitTracker_V4/
├── index.html   # 4 个主页面视图（首页/记录/计划/个人）、全屏训练模式、12 个模态框、脚本依赖顺序加载
├── data.js      # DB 存储层：兼容全部 9 个 V3 原始键 + 新增 4 个 V4 AI/备份键（平滑升级零数据丢失）
├── plan.js      # 专业动作库 EXERCISE_LIBRARY、3 套分化模板、getSmartAlternatives 智能替换算法
├── engines.js   # 六大核心引擎：Workout / Progression / Recovery / Coach / Analytics / Companion
├── agent.js     # 【V4 核心】AI Coach 智能体：多轮上下文、状态机、主备免登录接口、JSON 校验、本地降级
├── ui.js        # 全量视图渲染、交互控制、AI Coach 对话流与决策执行联动、设置页配置
├── app.js       # DOMContentLoaded 入口初始化
├── style.css    # 紫色主题（#6C5CE7）、移动端优先卡片布局、完整深色模式适配
└── README.md    # 项目运行说明与架构文档
```

脚本严格按依赖顺序加载：`data.js` → `plan.js` → `engines.js` → `agent.js` → `ui.js` → `app.js`。

---

## 四、在线模式与本地离线模式说明

| 运行模式 | 触发条件 | 界面标识 | 说明 |
|---|---|---|---|
| **免登录在线模式（默认）** | 联网且未填自定义 Key | `🟢 在线 AI 模式` | 依次尝试主接口（Pollinations 免费接口 `https://text.pollinations.ai/`）与备用接口（LLM7 免费接口 `https://api.llm7.io/v1/chat/completions`），均支持 CORS 且免登录免 Key |
| **自定义 API 模式（可选）** | 用户在「个人 → AI Coach 设置」自填 Key | `🔑 自定义 API` | 支持接入任意 OpenAI 兼容平台（如 Pollinations Key、DeepSeek、OpenRouter 等），解除匿名限频 |
| **本地智能模式（强制兜底）** | 断网、请求超 18s、匿名限频（402/429）、JSON 重试仍失败或用户手动切换 | `🟡 本地智能模式` | 自动降级至本地多轮规则引擎（结合 `RecoveryEngine` + `ProgressionEngine` + `getSmartAlternatives`），输出完全同构的 JSON 决策并驱动相同的业务动作 |

---

## 五、可选自定义 API Key 配置方法（密钥安全红线）

- 本项目源码中**绝不写死任何 API Key**；
- 如需解除免费公开接口的匿名速率限制（如 Pollinations 匿名模式每网络每 45 秒 1 次回复），可前往「个人」页 →「🤖 AI Coach 智能体设置」：
  1. 填写 OpenAI 兼容的 `API 地址`（如 `https://gen.pollinations.ai/v1/chat/completions`）；
  2. 填写 `模型名称`（如 `openai`）与您自己的 `API Key`；
  3. 点击「💾 保存设置」及「🔌 测试连通」即可启用，随时可点击「清除密钥」彻底移除；
- 所有配置仅保存在您当前浏览器的 `localStorage`（键名 `fittracker_v4_ai_config`）中，除向您填写的目标接口发起请求外，绝不上传至任何第三方服务器。

---

## 六、浏览器兼容性与已知限制

- **兼容性**：支持桌面端与移动端 Chrome 90+、Edge 90+、Safari 15+、Firefox 90+（需支持 `fetch`、`AbortController`、`localStorage` 及 ES6+）。
- **已知限制**：
  1. 免费免登录公开接口存在匿名速率限制（如 Pollinations 约 45 秒/次，LLM7 按 IP 计每小时免费额度）；连续高频追问时若触发限频（HTTP 402/429），系统会自动平滑降级至本地智能模式以保证演示与使用不中断。
  2. 所有数据存储于本地浏览器 `localStorage`，清空浏览器缓存或更换设备后数据不会跨端同步。
  3. 健身与恢复建议仅供参考，不构成专业医疗诊断或处方。
