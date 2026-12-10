# 项目索引

> 状态：生效中
> 摘要：docs/ 全部文档的总目录，进项目先看这里

**项目一句话**：可在浏览器运行的竖屏策略游戏。

**代码在哪**：`index.html`

---

## 清单

| 文档 | 状态 | 说明 |
| --- | --- | --- |
| [AGENTS.md](../AGENTS.md) | 生效中 | 新会话开工前必读——先读 `docs/`，再动代码 |
| [NOW.md](NOW.md) | 生效中 | 当前进度快照与断点，新会话从这里接上 |
| [projectneed.md](projectneed.md) | 生效中 | 复现原创竖屏策略游戏主界面，并提供可玩的单人地图循环 |
| [WORKFLOW.md](WORKFLOW.md) | 生效中 | 从领需求到提交的流程、提交信息规范，以及每一步该动哪个文档 |
| [writing-rules.md](writing-rules.md) | 生效中 | 文档书写规范：分层、状态行、什么能改什么不能改 |
| [decisions/README.md](decisions/README.md) | 生效中 | ADR 目录的收录边界与命名规则 |
| [design/README.md](design/README.md) | 生效中 | 定论设计的收录边界 |
| [refactor/README.md](refactor/README.md) | 生效中 | 重构专项的收录边界与开工前置条件 |
| [0001-reference-scene.md](decisions/0001-reference-scene.md) | 已废弃（被 0003 取代） | 保留原图像素，通过独立交互层接入地图、面板和本地进度 |
| [界面与玩法](design/界面与玩法.md) | 生效中 | 说明固定界面、地图坐标与单人进度的协作方式 |
| [0002-static-hosting.md](decisions/0002-static-hosting.md) | 生效中 | 使用独立静态站点发布经过验证的游戏版本 |
| [0003-hd-world.md](decisions/0003-hd-world.md) | 生效中 | 用单张高清地形和浏览器绘制的界面替代整屏位图 |
| [0004-inline-release.md](decisions/0004-inline-release.md) | 生效中 | 把前端代码合并到发布入口，减少首屏请求和静态副本 |
| [0005-hud-atlas.md](decisions/0005-hud-atlas.md) | 生效中 | 用单张透明图集呈现彩色道具图标 |
| [0006-tactical-expeditions.md](decisions/0006-tactical-expeditions.md) | 生效中 | 通过招式预告、可恢复战斗和分层奖励扩展野外循环 |
| [0007-hero-forge.md](decisions/0007-hero-forge.md) | 生效中 | 据点产出训练与强化材料，新关卡按首胜依次开放 |
| `templates/` | — | 6 份模板：adr / prd / design / refactor / milestone / incident。目录本身无状态，模板自带的 `草案` 是占位提醒 |

`decisions/`、`design/`、`refactor/` 下每新增一份文档，就在这里补一行——格式是「链接 + 状态 + 说明」，状态照抄该文档头部的 `> 状态：`，说明照抄 `> 摘要：`。改名或删文档同样要回来改这张表。

---

## 怎么读这个目录

1. 第一次接触项目：`projectneed.md` → `decisions/` 按编号顺序读 → 关心的模块进 `design/`。
2. 接着上次做：直接读 `NOW.md`。
3. 找不到东西：`design/` 和 `decisions/` 的 README 写了各自的收录边界。

## 阅读顺序建议

新会话开工前：`NOW.md` → 与本任务相关的 ADR → 相关设计文档。**不要跳过 ADR 直接改设计**，里面的备选方案表会告诉你哪些路已经验证过走不通。
