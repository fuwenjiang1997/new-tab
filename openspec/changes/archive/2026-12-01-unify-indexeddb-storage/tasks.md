## 1. 存储基础层

- [x] 1.1 新增 `src/_utils/db.js`：用 `idb` 打开 `newTabDb`（version 2），创建 `kv` store，实现 `get/set/del/keys/entries/clear`；升级时确保 `kv` 存在并删除遗留 `scripts` 键
- [x] 1.2 新增逻辑 key 白名单/常量（固定用户 key + `todos_*` 匹配规则），标记 `yiyan`、`bookmarks`、`__migratedV2` 等内部键
- [x] 1.3 新增 `src/_hooks/usePersistedState.js`：内存 ref 缓存 + 懒 hydrate + 深度 watch + 防抖写回，提供 `flushAll()`
- [x] 1.4 在 `pagehide` / `visibilitychange(hidden)` 触发 flush
- [x] 1.5 实现 `BroadcastChannel('newtab-sync')`：写入落盘后广播 `{type:'changed', key, tabId}`；接收方重读并抑制回环；支持 `{type:'reload'}`
- [x] 1.6 处理 hydrate 期间与远端更新时的写入抑制，避免大对象（背景图）触发多余落盘

## 2. localStorage 迁移

- [x] 2.1 实现首次迁移：遍历白名单固定 key 与所有 `todos_*`，仅当 IDB 中不存在时写入
- [x] 2.2 使用 localStorage 哨兵 + IndexedDB `__migratedV2` 标记双重防并发，保证幂等
- [x] 2.3 迁移后保留旧 localStorage 数据不删除，并写入迁移标记
- [x] 2.4 在应用启动时接入迁移（供 store 初始化前执行）

## 3. 切换现有数据到新存储层

- [x] 3.1 替换 `src/_stores/app.js` 中所有 `useStorage` 为 `usePersistedState`（menus、todos、alarmTasks、homeAppList、goOffWorkTimeConfig、config、searchEngine、appSetForm）
- [x] 3.2 移除 `app.js` 中的 `bookmarks` 状态；`yiyan` 仍保留但归为缓存（不导出）
- [x] 3.3 修复 `app.js` 跨月切换 todos 时缺失 `todos_` 前缀的 bug
- [x] 3.4 将 `QuickNote.vue` 的 `quickNotes` 切换到 `usePersistedState`
- [x] 3.5 将 `Todo.vue` 中直接调用的 `useStorage` 切换为 store 或 `usePersistedState`
- [x] 3.6 确认背景图 `config.bgImg` 通过新存储层写入 IndexedDB 且大文件正常

## 4. 设置页“数据”面板

- [x] 4.1 在 `Set.vue` 的 `menuOptions` 增加“数据”菜单项与面板组件
- [x] 4.2 实现导出：先 `flushAll`，按白名单 + `todos_*` 收集数据，生成 `{app, formatVersion, exportedAt, data}` 并下载 JSON
- [x] 4.3 实现导入校验：校验 JSON 合法、`app` 与 `formatVersion` 兼容；失败中止并提示
- [x] 4.4 实现覆盖式导入：二次确认 → 自动导出当前数据备份 → 清空白名单 key → 批量写入 → 广播 reload → 重载
- [x] 4.5 实现清空：二次确认 → 删除白名单用户数据 → 重载
- [x] 4.6 确认导出排除 `yiyan`、`bookmarks`、迁移标记与内部键

## 5. 删除脚本功能

- [x] 5.1 删除 `src/overrides/views/script/Script.vue` 与 `EditDialog.vue`
- [x] 5.2 移除 `src/overrides/index.js` 中 ScriptPage 导入与 `/script` 路由
- [x] 5.3 移除 `src/overrides/App.vue` 中“脚本”菜单项及相关图标导入
- [x] 5.4 从 `src/_stores/app.js` 移除 `scripts`、`updateScripts` 及 `useIndexedDB`/`DBNAME_SCRIPTS` 引用
- [x] 5.5 从 `src/_utils/const.js` 移除 `DBNAME_SCRIPTS`
- [x] 5.6 删除 `src/background/index.js` 与 `src/contentScript/index.js`
- [x] 5.7 删除或替换 `src/_hooks/useIndexDb.js`

## 6. 配置与依赖清理

- [x] 6.1 从 `manifest.js` 移除 `background`、`content_scripts`、`web_accessible_resources`
- [x] 6.2 全局确认 `scripting` 权限无其它用途后从 `manifest.js` 移除
- [x] 6.3 从 `package.json` 移除 `eval5`、`@babel/standalone` 并更新锁文件
- [x] 6.4 全局搜索确认无遗留 `executeScript`、`scripts`、`useStorage`、`useIndexedDB` 引用

## 7. 验证

- [x] 7.1 首次升级场景：旧 localStorage 数据成功迁移，IDB 可见，旧数据仍在
- [x] 7.2 已迁移场景：重复启动不重复迁移且不覆盖新数据
- [x] 7.3 背景图上传、持久化与刷新恢复正常，无 localStorage 配额错误
- [x] 7.4 多标签页：A 页修改实时同步到 B 页；导入/清空触发其它页重载
- [x] 7.5 导出文件包含全部用户数据与多月份 `todos_*`，排除缓存/内部键
- [x] 7.6 导入覆盖：合法文件成功覆盖并重载；非法/不兼容文件被拒绝且数据不变
- [x] 7.7 清空与取消清空行为正确
- [x] 7.8 脚本相关入口、路由、后台逻辑彻底消失，构建通过
