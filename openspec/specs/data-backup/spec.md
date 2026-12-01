# data-backup Specification

## Purpose
TBD - created by archiving change unify-indexeddb-storage. Update Purpose after archive.
## Requirements
### Requirement: 数据导出

系统 MUST 在设置页“数据”面板提供导出功能。导出前 MUST 先完成所有待写入数据的落盘（flush）；导出内容 MUST 使用带版本号的信封结构，并按白名单收集用户数据（固定 key 加上所有 `todos_YYYY-MM`）。

#### Scenario: 成功导出全部用户数据

- **WHEN** 用户点击“导出数据”
- **THEN** 系统刷新待写队列后生成包含所有白名单 key 的 JSON 文件并触发下载

#### Scenario: 导出排除缓存与内部数据

- **WHEN** 执行导出
- **THEN** `yiyan` 缓存、`bookmarks`、迁移标记及内部键不出现在导出文件中

#### Scenario: 导出包含动态待办 key

- **WHEN** 用户存在多个月份的待办数据
- **THEN** 导出文件包含全部 `todos_YYYY-MM` 键的数据

#### Scenario: 导出包含背景图

- **WHEN** 用户设置了自定义背景图
- **THEN** 导出文件中的背景图数据被完整包含，导入后可恢复

### Requirement: 覆盖式导入

系统 MUST 在设置页提供导入功能，导入语义为**覆盖**：校验文件后清空现有用户数据，再批量写入导入数据，最后重新加载页面。

#### Scenario: 成功导入并覆盖

- **WHEN** 用户选择一个合法的导出文件并确认覆盖
- **THEN** 系统清空现有用户数据，写入文件中的数据，并重新加载页面以呈现导入结果

#### Scenario: 导入前二次确认

- **WHEN** 用户选择待导入文件
- **THEN** 系统提示将覆盖全部现有数据，用户确认后才执行导入

#### Scenario: 导入前自动备份当前数据

- **WHEN** 用户确认覆盖导入
- **THEN** 系统先导出一份当前数据作为备份文件，再执行覆盖

### Requirement: 导入数据校验

系统 MUST 在写入前校验导入文件的格式。校验失败时 MUST 中止导入、保持现有数据不变，并向用户提示错误。

#### Scenario: 拒绝非法文件

- **WHEN** 用户选择的文件不是合法 JSON 或缺少必要的信封字段
- **THEN** 系统提示格式错误并终止导入，现有数据不受影响

#### Scenario: 拒绝不兼容版本

- **WHEN** 导入文件的 `app` 标识或 `formatVersion` 不受支持
- **THEN** 系统提示版本不兼容并终止导入

### Requirement: 清空数据

系统 MUST 在设置页提供清空功能，清空全部用户数据前 MUST 要求用户二次确认，清空后 MUST 重新加载页面。

#### Scenario: 二次确认后清空

- **WHEN** 用户点击“清空数据”并确认
- **THEN** 系统删除全部白名单用户数据并重新加载页面

#### Scenario: 取消清空

- **WHEN** 用户在确认弹窗中取消
- **THEN** 现有数据保持不变

