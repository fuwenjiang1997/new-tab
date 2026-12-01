## 1. 基础接入

- [x] 1.1 在 `src/overrides/App.vue` 的 `renderMenus` 固定数组中新增 `{ label: '乐', path: '/le', icon: GiftOutlined }` 并补充图标导入
- [x] 1.2 在 `src/overrides/index.js` 注册 `/le` 路由并引入 `LePage` 组件
- [x] 1.3 在 `src/_utils/storageKeys.js` 的 `USER_DATA_KEYS` 中加入 `lotteryDrawHistory`、`lotteryTickets`、`lotteryLongTerm`

## 2. 数据层

- [x] 2.1 新增 `src/_utils/lottery.js`：实现开奖接口请求、`lotteryDrawResult` 解析为前区/后区数组
- [x] 2.2 在 `src/_utils/lottery.js` 实现按期号增量合并、去重、降序排序的纯函数
- [x] 2.3 在 `src/_utils/lottery.js` 实现号码规范化与校验（前区 1-35、后区 1-12、区内不重复）
- [x] 2.4 在 `src/_utils/lottery.js` 实现 `calcPrizeLevel` 奖级映射（1~9 等奖 / 未中奖）
- [x] 2.5 新增 `src/_stores/lottery.js`，用 `usePersistedState` 管理 `lotteryDrawHistory`、`lotteryTickets`、`lotteryLongTerm`
- [x] 2.6 在 store 中实现派生：当前已买、历史买（含守号按 `longTermId+drawNum` 去重派生）、开奖历史表数据

## 3. 页面与交互

- [x] 3.1 新增 `src/overrides/views/le/LePage.vue`，实现顶部工具栏与左右三表布局
- [x] 3.2 实现「重新获取开奖记录」：加载态、失败提示、成功后合并刷新
- [x] 3.3 新增 `src/overrides/views/le/components/AddTicketDialog.vue`：前区 5/后区 2 录入、期号、追加、校验与重复拦截
- [x] 3.4 新增 `src/overrides/views/le/components/LongTermPoolDialog.vue`：守号列表、新增、删除
- [x] 3.5 在「当前已买」「历史买」表中实现行展示：号码、期号、追加、来源/状态、奖级
- [x] 3.6 在「开奖历史」表中实现期号、开奖日期、前区/后区号码、奖池展示
- [x] 3.7 为我的号码与守号实现删除操作

## 3.8 获取全部历史

- [x] 3.8.1 在 `src/_utils/lottery.js` 新增 `fetchDrawPage` 与 `fetchAllDrawHistory`（pageSize 100、并发 3、单页重试、进度回调）
- [x] 3.8.2 在 `src/_stores/lottery.js` 新增 `isFetchingAll`、`fetchAllProgress` 与 `refreshAllDraws`，逐页合并并保留部分数据
- [x] 3.8.3 在 `LePage.vue` 新增「获取全部历史」按钮，展示页进度并处理成功/部分失败提示

## 3.9 增量持久化

- [x] 3.9.1 `fetchAllDrawHistory` 支持 `knownDrawNums`：按期号识别已存在记录，遇到整页均已存在时停止
- [x] 3.9.2 `refreshAllDraws` 传入本地已存在期号集合，逐页增量合并，结果经 `usePersistedState` 写入 IndexedDB
- [x] 3.9.3 获取成功提示区分「无新增」与「新增 N 期」

## 3.10 历史分页

- [x] 3.10.1 为「开奖历史记录」表加入分页（页码 + 每页条数 + 总数）
- [x] 3.10.2 为「历史买（我买过）」表加入分页
- [x] 3.10.3 获取成功后重置到第一页
- [x] 3.10.4 分页改为面板底部独立 footer（`shrink-0`），表格区域内部滚动，分页始终可见

## 3.11 随机号码

- [x] 3.11.1 在 `src/_utils/lottery.js` 新增 `generateRandomNumbers`、`drawSignature`、`buildDrawSignatureSet`
- [x] 3.11.2 新增 `RandomNumbersDialog.vue`：开关「包含往期中奖号码」、数量（默认 1）、随机按钮、结果表格
- [x] 3.11.3 结果行提供「加入我的」「守号」，含重复校验
- [x] 3.11.4 在 `LePage.vue` 工具栏新增「随机号码」入口

## 3.12 批量添加与卡片入口

- [x] 3.12.1 卡片标题改为深色文字，三块卡片加 `text-neutral-800`
- [x] 3.12.2 移除工具栏「添加我的号码」，在「当前已买」「历史买」标题栏最右侧各加「添加」按钮
- [x] 3.12.3 `AddTicketDialog` 改为批量输入：每组 7 个号码，多组用 `;` 分隔，逐组校验并提示组号
- [x] 3.12.4 历史买模式要求从本地开奖历史选择期号；当前已买期号可选
- [x] 3.12.5 批量保存时跳过重复号码并提示新增/跳过数量

## 3.13 号码显示/隐藏

- [x] 3.13.1 在「当前已买」操作列增加显示/隐藏图标按钮，按行切换号码明文与掩码
- [x] 3.13.2 图标随状态在 `EyeOutlined` / `EyeInvisibleOutlined` 间切换，并带 tooltip

## 3.14 期号自动绑定

- [x] 3.14.1 `normalizeDraw` 保存 `saleEndTime`，新增 `drawDeadline` / `findNextDraw` / `isDrawAfterCreation`
- [x] 3.14.2 store 监听开奖历史变化，将未填期号的号码绑定到创建时间之后的下一期并自动归入历史
- [x] 3.14.3 守号历史只从创建时间之后（`saleEndTime`/`drawTime` 晚于创建时间）的期次生成，不回溯更早期次

## 3.15 复制号码

- [x] 3.15.1 在「当前已买」「历史买」操作列增加复制图标
- [x] 3.15.2 使用 `useClipboard` 复制空格分隔的 7 个号码并提示成功

## 3.16 操作列固定

- [x] 3.16.1 「当前已买」「历史买」表格开启横向滚动并设置操作列 `fixed: 'right'`

## 4. 验证

- [x] 4.1 手动验证录入合法/非法号码、重复号码的校验行为
- [x] 4.2 手动验证重复获取开奖记录不产生重复行且保留旧数据
- [x] 4.3 手动验证守号自动参与历史判定与删除后的行为
- [x] 4.4 验证奖级映射边界用例（5+2、3+1、2+2、0+2、未中奖）
- [x] 4.5 刷新页面验证三类数据从 IndexedDB 恢复，并确认导出包含乐透数据
- [x] 4.6 运行 `npm run format2` 与构建 `npm run build:chrome` 确认无报错
