## Why

新标签页目前只有"首页"一个功能入口，缺少记录和追踪大乐透号码的地方。用户希望在一个"乐"页面里，把体彩大乐透的开奖历史、自己买过的号、当前在追的号集中展示，并能自动判定中奖等级、维护守号池。目前没有任何现成能力，需要新增。

## What Changes

- 侧边栏新增固定入口「乐」，路由为 `/le`（与首页同级，不走 custom-page 占位页）。
- 新增 `LePage` 页面，主区域为三张表格：
  - 左上：当前已买（期号未开奖的号码 + 守号池生成的当期号码）。
  - 左下：我买过 / 历史买（期号已开奖的号码，显示中奖等级）。
  - 右侧：开奖历史记录（来自体彩接口，只读）。
- 接入体彩大乐透历史接口，支持"重新获取开奖记录"，按期号增量合并去重。
- 支持"添加我的号码"：仅录入单式 5+2（前区 5 个、后区 2 个），可指定期号与是否追加。
- 支持"守号池"：维护一组长期有效号码，每期自动生成当期条目，可增删。
- 中奖判定：根据前区/后区命中数推导奖级（一等至九等），仅显示"x 等奖"，不显示奖金金额。
- 新增数据持久化 key（开奖历史、我的号码、守号池），并纳入数据备份白名单。

## Capabilities

### New Capabilities

- `lottery-tracker`: 「乐」页面的固定导航入口、开奖历史抓取与增量合并、我的号码录入、守号池自动生成、当前/历史买分类，以及基于命中数的奖级判定。

### Modified Capabilities

<!-- 无既有 spec 的需求变更。新增持久化 key 属于实现细节，不改变 data-storage / data-backup 的既有需求。 -->

## Impact

- 代码：
  - 新增：`src/overrides/views/le/LePage.vue` 及子组件（号码录入弹窗、守号池弹窗、三张表）。
  - 修改：`src/overrides/App.vue`（renderMenus 增加固定「乐」入口）、`src/overrides/index.js`（新增 `/le` 路由）。
  - 修改：`src/_stores/app.js`（新增开奖历史 / 我的号码 / 守号池状态）或新增独立 store。
  - 修改：`src/_utils/storageKeys.js`（新 key 加入 `USER_DATA_KEYS`）。
  - 新增：大乐透接口请求与响应解析、奖级计算纯函数。
- 外部接口：`https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=85&provinceId=0&pageSize=30&isVerify=1&pageNo=1`。扩展已具备 `<all_urls>` host 权限，可直接 fetch。
- 数据：本地新增开奖历史、我的号码、守号池三类数据，统一走现有 IndexedDB 持久化与备份体系。
- 依赖：复用现有 `ant-design-vue`（a-table / a-modal / a-form 等），无新增依赖。
