## Context

项目是 Chrome MV3 新标签页扩展（Vue 3 + Pinia + `@vueuse/core`）。当前数据分裂为两套：

- localStorage（`useStorage`）：`menus`、`bookmarks`、`todos_YYYY-MM`、`alarmTasks`、`homeAppList`、`yiyan`、`goOffWorkTimeConfig`、`config`（含 base64 背景图）、`searchEngine`、`appSetFrom`，以及 `QuickNote.vue` 中的 `quickNotes`。
- IndexedDB（`useIndexDb.js`：`newTabDb` / `newTableStore`）：仅 `scripts`，由 background service worker 每 5 秒轮询读取，contentScript 用 `eval5` 执行。

`useStorage` 是同步的，而 IndexedDB 是异步的；直接替换会让大量 `state.value = x` 调用点被迫改成 async。背景图 base64 存放在 localStorage 中有约 5MB 配额风险。脚本功能维护成本高，并把数据访问扩散到 background / contentScript 两个上下文。

本次决定删除脚本功能，因此跨上下文读写的复杂度消失，只剩“同一来源下的多个新标签页”这一并发来源。

## Goals / Non-Goals

**Goals:**

- 所有新标签页用户数据统一持久化到 IndexedDB。
- 保持业务代码同步读写的写法，异步加载与落盘封装在存储层内部。
- 首次升级自动、幂等地从 localStorage 迁移，且保留旧数据可回滚。
- 多个新标签页之间数据实时同步。
- 设置页提供导出、覆盖式导入、清空。
- 彻底移除脚本功能及其背景/注入依赖。

**Non-Goals:**

- 不引入规范化多表 schema、查询索引或分页；当前数据均为整体 JSON，单 `kv` 即可。
- 不做云端同步或跨设备同步。
- 不重构与存储无关的业务 UI。
- 不清理 `contentScript/iframe`、`offscreen` 这类与脚本功能无关的模板脚手架。

## Decisions

### 1. 单一 key-value store

沿用数据库 `newTabDb`，版本升到 2，使用新的对象仓库 `kv`（一个逻辑 key 一条记录）。升级时清理遗留的 `scripts` 键。

- 理由：现有数据都是整体对象，无关联查询需求；单 store + 内存缓存最简单，迁移成本最低。
- 备选：按领域拆多个 store（apps/todos/notes/config/assets）。收益低、改动大，否决。
- 备选：换成 `chrome.storage.local`。仍受异步与配额限制，且用户明确要求 IndexedDB，否决。

大对象（背景图 base64）本期仍放 `kv`，不单独拆 `assets` store；若后续体积问题突出再演进。

### 2. `usePersistedState(key, default)`：内存响应式 + 异步持久化

存储层导出组合式函数，返回同步 `ref`：

- 首次访问时按 key 懒加载（hydrate）IndexedDB 值；未完成前返回默认值。
- 对 ref 做深度 `watch`，改动后经防抖（约 200ms）写回 IndexedDB。
- 维护全局 `Map<key, ref>` 缓存，避免同一 key 多处实例不一致。
- 提供 `flushAll()`，导出前强制写入所有待写项。
- 在 `pagehide` / `visibilitychange(hidden)` 时同步触发一次 flush，降低防抖窗口内关闭页面的丢失风险。

- 理由：调用点（`config.value.bgImg = ...`、`notes.value.unshift(...)`）无需改成 async，风险最低。
- 备选：给每个调用点改成 `await set(key, value)`。改动面大且易漏，否决。

### 3. 多标签同步：信号 + 重读

写入 IndexedDB **提交成功后**，通过 `BroadcastChannel('newtab-sync')` 广播 `{ type: 'changed', key, tabId }`；其它标签页收到后从 IndexedDB 重读该 key 并更新内存缓存，更新时抑制持久化与再次广播。

- 只广播 key 而非值：背景图 base64 很大，避免跨标签复制大消息。
- 先落盘后广播：保证接收方重读时数据已提交。
- `tabId` 过滤自身消息，防回环。
- 导入 / 清空后广播 `{ type: 'reload' }`，其它标签页 `location.reload()` 重新 hydrate。
- 多标签并发写同一 key 采用“后提交者广播、后写覆盖”的最终一致语义，可接受。

- 理由：实现简单，避免大消息，符合当前数据模型。
- 备选：广播完整值。大对象成本高，否决。
- 备选：不用 BroadcastChannel，靠 `storage` 事件。IndexedDB 无原生变更事件，否决。

### 4. 迁移：幂等 + 标记 + 廉价锁

首次运行执行迁移：

1. 用 localStorage 哨兵 + IndexedDB 标记 `__migratedV2` 双重防并发。
2. 遍历白名单固定 key 与所有 `todos_*` 键，仅在 IndexedDB 中不存在时写入。
3. 删除遗留 `scripts` 键。
4. 写入迁移标记；旧 localStorage 数据保留不删。

- 理由：迁移幂等，重复执行无害；保留旧数据支持回滚。
- 备选：迁移后删除 localStorage。丢失回滚能力，否决。

### 5. 导出格式与白名单

带版本信封：

```json
{
  "app": "new-tab",
  "formatVersion": 1,
  "exportedAt": "2026-12-01T10:00:00Z",
  "data": { "menus": [], "todos_2026-12": {}, "config": { "bgImg": "data:..." } }
}
```

- 导出用白名单：固定用户 key + 所有 `todos_*`；排除 `yiyan`、`bookmarks`、`__migratedV2` 等内部键。
- `formatVersion` 与数据库版本解耦，单独演进。
- 导入语义为覆盖：校验 → 二次确认 →（自动导出当前数据备份）→ 清空白名单 key → 批量写入 → 广播 reload → 重载当前页。

### 6. 脚本功能移除范围

删除 UI（`views/script/*`、路由、侧边栏菜单）、store 中 `scripts` 状态、`useIndexDb.js`、`background/index.js`、`contentScript/index.js`、`DBNAME_SCRIPTS`，并从 `manifest.js` 移除 background / content_scripts / web_accessible_resources，从 `package.json` 移除 `eval5`、`@babel/standalone`。`scripting` 权限在实现阶段确认无其它用途后移除。

## Risks / Trade-offs

- [防抖窗口内关闭标签页导致丢最后一次写入] → 在 `pagehide` / `visibilitychange` 强制 flush；防抖时间保持较短。
- [多标签页同时写同一 key 的竞态，last-write-wins] → 接受该语义；广播保证最终一致，不做字段级合并。
- [迁移过程中浏览器崩溃导致部分迁移] → 迁移幂等，重复启动会补齐缺失 key。
- [多标签页同时触发首次迁移] → localStorage 哨兵 + IndexedDB 标记双重防重。
- [导出文件过大（背景图 base64）] → 属可接受；导入前自动备份时提示文件体积。
- [BroadcastChannel 消息不补发，晚打开的标签页错过更新] → 新标签页总是从 IndexedDB 全量 hydrate，无需历史消息。
- [IDB 版本升级与旧库并存] → 升版本到 2，升级回调确保 `kv` 存在并清理 `scripts`；旧 `newTableStore` 若无数据可移除或忽略。
- [`scripting` 权限可能被其它代码隐式依赖] → 实现阶段全局搜索确认后再删。
- [性能：深度 watch 大对象（背景图）] → hydrate 期间与远端更新时抑制 watch，只在用户实际修改时触发落盘。

## Migration Plan

1. 实现存储层与 `usePersistedState`，将现有 store 与组件切换到新层。
2. 首次启动执行 localStorage → IndexedDB 迁移，写入标记，保留旧数据。
3. 删除脚本功能相关代码与依赖，清理 `manifest.js`。
4. 设置页上线“数据”面板（导出 / 导入 / 清空）。
5. 回滚策略：旧 localStorage 数据仍在；如需回退旧版本，旧版本仍可读取 localStorage（尽管脚本功能已回退为旧代码）。

## Open Questions

- `manifest.js` 的 `scripting` 权限是否还有其它用途（实现时确认）。
- 旧 `newTableStore` 是否需要在升级回调中显式删除，还是保留空仓库（按实现时简化处理）。
