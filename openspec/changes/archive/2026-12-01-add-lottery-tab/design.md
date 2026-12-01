## Context

新标签页是 Vue 3 + Pinia + Ant Design Vue 的 Chrome 扩展页。导航为"固定首页 + 动态菜单"，`src/overrides/App.vue` 的 `renderMenus` 渲染侧边栏，`src/overrides/index.js` 定义路由；动态菜单落到 `Custom.vue` 占位页。持久化统一走 `usePersistedState(key, default)`（内存 ref + IndexedDB hydrate + 防抖写回），备份白名单在 `src/_utils/storageKeys.js` 的 `USER_DATA_KEYS`。

大乐透历史接口 `getHistoryPageListV1.qry?gameNo=85...` 返回分页的 `value.list`，每期含 `lotteryDrawNum`、`lotteryDrawTime`、`lotteryDrawResult`（前区 5 + 后区 2，空格分隔）、`poolBalance`。扩展已配置 `host_permissions: ['<all_urls>']`，可直接 fetch。

本设计只解决"乐"页面的数据与交互落地方式，不涉及其他页面。

## Goals / Non-Goals

**Goals:**

- 以固定入口「乐」(`/le`) 接入一个独立页面，侧边栏与首页同级。
- 三张表：当前已买（左上）、历史买/我买过（左下）、开奖历史（右侧）。
- 开奖历史按期号增量合并、去重、降序；支持手动"重新获取"。
- 我的号码仅支持单式 5+2 录入，可指定期号、追加标记。
- 守号池维护长期号码，按开奖记录自动参与每期开奖判定。
- 依据前区/后区命中数计算奖级，仅展示"x 等奖"，不展示奖金。

**Non-Goals:**

- 不支持复式、胆拖、机选、多倍投注。
- 不展示各奖级奖金金额、不计算盈亏。
- 不实现自动定时抓取后台任务；全量历史仅在用户点击「获取全部历史」时手动触发。
- 不做开奖推送通知。

## Decisions

### 1. 固定入口而非动态菜单

在 `renderMenus` 的固定数组里追加 `{ label: '乐', path: '/le', icon: GiftOutlined }`，并在 `src/overrides/index.js` 注册 `{ path: '/le', component: LePage }`。

理由：`Custom.vue` 目前只是占位页，动态菜单需要额外做"按 pageName 分发组件"的分发器；固定入口与首页模式一致、改动最小、路由清晰。代价是入口不可由用户删除，符合"常驻功能"预期。

### 2. 独立 lottery store，而非塞进 app store

新增 `src/_stores/lottery.js`，用 `usePersistedState` 管理三类数据：

```
lotteryDrawHistory : Draw[]      // 开奖历史
lotteryTickets     : Ticket[]    // 我录入的号码
lotteryLongTerm    : LongTerm[]  // 守号池
```

数据模型：

```js
Draw    = { drawNum, drawTime, front: [5], back: [2], poolBalance }
Ticket  = { id, front: [5], back: [2], additional: bool, issue: string, createdAt }
LongTerm= { id, front: [5], back: [2], additional: bool, createdAt }
```

- `Draw` 只保留展示与判定所需字段，丢弃 `prizeLevelList` 等大字段，控制 IndexedDB 体积。
- 号码统一存两位字符串（`'01'`），便于展示与比较。
- 分类不落库，由派生逻辑计算，避免状态不一致。

理由：app store 已承载菜单/待办/通知/下班等大量逻辑，另开 store 降低耦合，也便于单独测试判定与合并逻辑。

### 3. 当前/历史买由"期号是否已开奖"派生

- 我的号码：`drawMap[ticket.issue]` 存在 → 归入历史买并计算奖级；不存在 → 归入当前已买（提示"待开奖/未获取开奖"）。
- 守号池：不落库生成当期记录，而是按需派生：
  - 当前已买：每条守号显示为一行"守号（待开奖）"。
  - 历史买：对本地已有的每一期 Draw，若该期尚未出现同一守号的判定行，则派生一行 `LongTerm × Draw` 的判定结果。用 `longTermId + drawNum` 作为行 key 去重。

理由：避免猜测"下一期期号"（跨年编号不连续），也避免每期物化写入造成数据膨胀与重复。派生结果等价于"每期自动参与"，且随历史合并自然更新。

替代方案（否决）：每发现新开奖就为守号池物化一条 ticket。问题是要处理去重、期号推进与跨年，且备份数据持续增长。

期号自动绑定：未填期号的号码保留 `createdAt`，store 在开奖历史变化时调用 `findNextDraw`，按 `saleEndTime`（缺失时回退 `drawTime 21:00`）找出创建时间之后最近的一期开奖并回填 `issue`。因此待开奖号码会在下一期开奖数据被拉取后自动归入历史买。守号池则用 `isDrawAfterCreation` 过滤派生历史，只对创建时间之后的期次生成历史行，不回溯更早的期次。

### 4. 奖级计算为纯函数

`src/_utils/lottery.js` 暴露 `calcPrizeLevel(front, back, draw)`，返回 `null` 或 1~9：

```
5+2 → 1   5+1 → 2   5+0 → 3
4+2 → 4   4+1 → 5   3+2 → 6
4+0 → 7
3+1 / 2+2 → 8
3+0 / 2+1 / 1+2 / 0+2 → 9
其余 → null
```

命中数为前区交集大小、后区交集大小。追加标记只影响奖金、不影响奖级，因此判定忽略 `additional`，仅用于展示。

理由：纯函数易测试、与 UI 解耦。

### 5. 抓取与合并策略

`fetchDraws({ pageNo = 1, pageSize = 30 })` 请求接口，把 `lotteryDrawResult` 解析为 `front/back`，按期号合并进 `lotteryDrawHistory`：

- 同一 `drawNum` 以新数据覆盖旧数据；
- 合并后按 `drawNum` 降序（回退用 `drawTime`）；
- "重新获取"表现为：拉第一页 + 合并 + 更新 `lastFetchAt`，按钮在请求中禁用并显示 loading。

理由：固定第一页满足"最近开奖"诉求，增量合并保证不丢用户已拉到的更早期次，也不会因接口抖动清空本地。

补充「获取全部历史」：接口 `pageSize` 上限为 100（服务端会把更大的值压回 100），`total` 约 2955 期，即约 30 页。实现 `fetchAllDrawHistory` 拉取首页拿到 `pages`，以并发 3 的 worker 池拉取剩余页，每页成功后立即 `onPage` 增量并入本地并 `onProgress` 回报进度；单页失败自动重试 2 次，仍失败则停止并保留已并入的部分数据。UI 按钮展示 `已获取页/总页` 进度。

历史数据通过 `usePersistedState('lotteryDrawHistory')` 持久化在 IndexedDB。后续获取为增量：调用方传入本地已存在的期号集合 `knownDrawNums`，翻页按期号降序，遇到整页都已存在即停止（更早期次必然已在本地），因此第二次全量获取通常只请求前 1-2 页。

分页展示：开奖历史表与历史买表关闭 `a-table` 内置分页，改为手动切片 + 面板底部独立 `a-pagination` footer。面板为 `flex-col`，表格区 `flex-1 min-h-0 overflow-auto` 内部滚动，footer `shrink-0` 固定在面板底部，随面板高度始终停留在可视区。获取成功后重置到第一页。

### 6. UI 与校验

- `LePage.vue`：顶部工具栏（重新获取、添加我的号码、守号配置）+ 左右栅格（左列上下两表、右列一表）。
- `AddTicketDialog.vue`：批量录入一个文本域，每组 7 个号码（前区 5 + 后区 2），多组用 `;` 分隔；逐组复用 `validateNumberGroup` 校验（前区 1-35、后区 1-12、不重复），预览表按组展示合法/错误；提交时逐组查重、跳过重复并批量保存，追加标记作用于整批。弹窗以 `show(mode)` 区分模式：`current` 期号可选，`history` 要求从本地开奖历史选择期号。入口分别位于「当前已买」「历史买」卡片标题栏最右侧。
- `LongTermPoolDialog.vue`：列表 + 新增/删除守号，复用同一号码校验。
- 删除我的号码 / 删除守号提供行操作。

### 7. 随机号码生成

`src/_utils/lottery.js` 提供 `generateRandomNumbers({ count, excludeSignatures })`：前区从 1-35 洗牌取 5、后区从 1-12 洗牌取 2，升序两位化；结果内部用签名去重，并用 `excludeSignatures` 排除指定组合。弹窗关闭「包含往期中奖号码」时，用本地开奖历史构建签名集合传入排除；开启时不排除。生成结果可一键「加入我的」（issue 为空，归入当前已买）或「守号」，均复用现有重复校验。

## Risks / Trade-offs

- [接口不可用或返回结构变化] → 请求失败时不修改本地数据，`message.error` 提示；解析对 `lotteryDrawResult` 做空值保护。
- [守号派生导致历史表行数增长] → 历史仅保留本地已有期次（默认 30 期），规模受控；行 key 去重避免重复。
- [用户录入的期号早于本地历史，被误判为"当前"] → 行上显示"未获取开奖"提示，并在刷新后自动归入历史。
- [号码重复录入] → 添加时对同号码 + 同期号做重复校验提示。
- [存储体积] → Draw 仅存必要字段，丢弃奖级明细；备份白名单仅新增三类 key，体积可控。

## Migration Plan

- 无历史数据需要迁移：三个 key 首次访问时以空数组初始化。
- 需在 `src/_utils/storageKeys.js` 的 `USER_DATA_KEYS` 追加三个 key，使已有备份/导入导出自动覆盖。
- 回滚：移除固定菜单与路由、删除页面与 store，残留的三个 key 不影响其他功能。

## Open Questions

- 开奖历史是否需要"加载更多"翻页入口？（当前设计只拉第一页 30 期，可用后续迭代补）
- 「当前已买」中守号行是否需要显示用户可编辑的期号备注？（当前仅显示"守号/待开奖"）
