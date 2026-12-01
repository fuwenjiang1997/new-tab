# data-storage Specification

## Purpose
TBD - created by archiving change unify-indexeddb-storage. Update Purpose after archive.
## Requirements
### Requirement: 统一 IndexedDB 持久化

系统 MUST 将新标签页的所有用户数据统一持久化到 IndexedDB 的 `newTabDb` 数据库（版本 2）中的 `kv` 对象仓库，每个逻辑 key 对应一条记录。迁移完成后，用户数据 MUST NOT 再写入 localStorage。

#### Scenario: 数据统一写入 IndexedDB

- **WHEN** 任一功能修改用户数据（菜单、图标、待办、随手记、下班配置、背景图、外观、搜索引擎等）
- **THEN** 该数据以对应的逻辑 key 写入 IndexedDB `kv` store

#### Scenario: 背景图不再受 localStorage 配额限制

- **WHEN** 用户上传一张较大的背景图
- **THEN** 背景图以 base64 形式存储于 IndexedDB，且不触发 localStorage 约 5MB 的配额错误

### Requirement: 同步读写与异步 hydrate

存储层 MUST 对外暴露同步的响应式状态，并在内部异步完成从 IndexedDB 的初次加载（hydrate）与防抖持久化。消费方 MUST 无需将现有赋值逻辑改为异步。

#### Scenario: 读取默认值后自动补齐

- **WHEN** 页面首次加载，某个 key 尚未从 IndexedDB 读取完成
- **THEN** 该状态先返回默认值，hydrate 完成后响应式更新为已持久化的值

#### Scenario: 修改后异步落盘

- **WHEN** 业务代码同步修改某个持久化状态
- **THEN** 内存中的响应式状态立即更新，并在短暂防抖后异步写入 IndexedDB

### Requirement: localStorage 一次性迁移

系统 MUST 在首次运行时将既有的 localStorage 用户数据迁移到 IndexedDB，包括固定 key 与所有 `todos_YYYY-MM` 动态 key。迁移 MUST 幂等，并在完成后写入迁移标记；旧 localStorage 数据 MUST 保留以便回滚。

#### Scenario: 首次启动迁移旧数据

- **WHEN** 用户从旧版本升级并首次打开新标签页，且迁移标记不存在
- **THEN** 系统读取已知 localStorage key（含 `todos_*`）写入 IndexedDB，并写入迁移标记

#### Scenario: 迁移不覆盖已存在的新数据

- **WHEN** 某个 key 在 IndexedDB 中已存在
- **THEN** 迁移过程跳过该 key，不覆盖 IndexedDB 中已有的值

#### Scenario: 重复启动不重复迁移

- **WHEN** 迁移标记已存在
- **THEN** 系统不再执行 localStorage 迁移

### Requirement: 多标签页同步

系统 MUST 使用 `BroadcastChannel` 在多个新标签页之间同步数据变更。本地写入落盘后 MUST 广播变更信号，其它标签页收到后 MUST 从 IndexedDB 重读对应 key 并更新内存状态，且不得触发回环广播。

#### Scenario: 一个标签页的修改同步到其它标签页

- **WHEN** 标签页 A 修改了某个 key 并完成落盘
- **THEN** 标签页 B 收到广播后重读该 key 并更新自身响应式状态

#### Scenario: 忽略自身广播

- **WHEN** 标签页收到由自己发出的变更广播
- **THEN** 该标签页忽略此消息，不重复处理

#### Scenario: 导入或清空后全量刷新

- **WHEN** 任一标签页执行导入或清空数据
- **THEN** 其余标签页收到重载信号并重新加载页面以 hydrate 最新数据

### Requirement: 待办月度 key 正确性

待办数据 MUST 以 `todos_YYYY-MM` 的形式按月份存取，切换月份时 MUST 使用带 `todos_` 前缀的 key。

#### Scenario: 跨月读取正确的待办集合

- **WHEN** 日期进入新的月份
- **THEN** 系统读取或初始化 `todos_YYYY-MM` 对应的待办集合，而不是缺少前缀的错误 key

### Requirement: 清理脚本功能遗留数据

系统 MUST 删除 IndexedDB 中已废弃的 `scripts` 键，并且 MUST NOT 再依赖 background service worker 或 contentScript 读取脚本数据。

#### Scenario: 升级后清理旧脚本键

- **WHEN** 系统在统一存储迁移过程中检测到旧的 `scripts` 键
- **THEN** 该键被删除，且不再有任何后台逻辑读取脚本

