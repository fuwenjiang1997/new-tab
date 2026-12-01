## Why

当前新标签页的数据分散在两种后端：绝大多数状态通过 `@vueuse/core` 的 `useStorage` 存在 localStorage，只有脚本存在 IndexedDB。localStorage 有约 5MB 配额，背景图 base64 存于其中存在丢失风险，且同步写入难以支撑后续扩展。同时脚本功能维护成本高，还引入了 background / contentScript 的跨上下文复杂度。统一到 IndexedDB 并提供导入导出，可以提升数据可靠性、容量与可迁移性，并顺势精简项目。

## What Changes

- **BREAKING** 删除脚本功能：移除脚本管理页面、编辑弹窗、路由、侧边栏菜单、store 中的 `scripts` 状态，以及 background service worker、顶层 contentScript 注入、`eval5` / `@babel/standalone` 依赖和 IndexedDB 中的 `scripts` 键。
- 统一存储层：所有新标签页用户数据迁移到 IndexedDB `newTabDb`（版本升到 2，使用干净的 `kv` store），替换现有的 `useIndexDb.js`。
- 新增持久化组合式函数 `usePersistedState(key, default)`：内部“内存响应式 ref + 首次懒加载 hydrate + 防抖写回”，对外保持同步读写，调用点无需改为 async。
- 首次启动自动把现有 localStorage 已知 key 迁移进 IndexedDB；迁移后保留旧 localStorage 数据并写入迁移标记，便于回滚。
- 使用 `BroadcastChannel` 实现多标签页同步：写入落盘后广播变更信号，其它标签页重读对应 key；导入/清空时广播重载。
- 设置页新增“数据”面板，提供导出、导入（覆盖语义）、清空三项功能。
- 导出使用带版本的信封结构，按白名单导出用户数据（包含所有 `todos_*` 动态 key），排除 `yiyan` 缓存、`bookmarks` 与内部标记；导入先校验再清空写入并重载。
- 顺带修复 `src/_stores/app.js` 中切换月份时 todos key 缺少 `todos_` 前缀的问题。
- 移除未被使用的 `bookmarks` 状态。

## Capabilities

### New Capabilities

- `data-storage`: 统一的 IndexedDB 持久化层、启动时数据 hydrate、从 localStorage 的一次性迁移，以及基于 BroadcastChannel 的多标签页同步。
- `data-backup`: 设置页中的数据导出、覆盖式导入与清空能力，包含版本化导出信封与导入校验。

### Modified Capabilities

<!-- 当前 openspec/specs/ 为空，没有需要修改的既有能力。脚本功能为移除项，无既有 spec。 -->

## Impact

- 代码：
  - 删除：`src/overrides/views/script/*`、`src/background/index.js`、`src/contentScript/index.js`
  - 改写：`src/_stores/app.js`、`src/overrides/views/set/Set.vue`、`src/overrides/index.js`、`src/overrides/App.vue`
  - 新增：存储适配层（如 `src/_utils/db.js`）、`usePersistedState` 组合式函数、设置页“数据”面板组件
  - 替换：`src/_hooks/useIndexDb.js`
  - 其他调用点：`QuickNote.vue`、`Todo.vue` 等改为走新存储层
- 配置：`manifest.js`（移除 background、content_scripts、web_accessible_resources，确认 `scripting` 权限是否仍需保留）、`package.json`（移除 `eval5`、`@babel/standalone`）
- 数据：localStorage 已知 key 迁移到 IndexedDB；废弃 IndexedDB `scripts` 键
- 依赖：`idb` 继续使用
