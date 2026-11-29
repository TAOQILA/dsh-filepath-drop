# Changelog

## 2.2.2

- 优化：把 drop 里替换 `dataTransfer` 的三层嵌套兜底收拢为一个 `replaceTransfer` helper；`readSettings` 以 `DEFAULT_SETTINGS` 为基准；合并 `insertFiles` 中重复的图片分支判断。
- 修复：排除格式去重表与过期时长表改用无原型对象取值，避免 `.toString` 之类的扩展名、或非法的 expiry 值命中原型链而误判。
- 清理：移除未使用的 `exports.__internals`；源码头部注释不再写死版本号（版本号只保留在 package.json / README 徽标 / CHANGELOG 与各自代码常量中）。

## 2.2.1

- 修复：粘贴图片不出现路径的问题。根因是 `dsh-files-native` 也在 document 捕获阶段拦截 paste 并调用 `stopImmediatePropagation()`，抢先吞掉事件；本插件改为在 window 捕获阶段监听 paste，抢先接管。
- 文档：README 重写「快速开始」及以下章节，修正损坏的代码围栏；新增「支持的系统」表格（Windows 已实测，macOS/Linux 未实测），明确只支持 DSH 桌面版。

## 2.2.0

- 新增：设置面板「排除接管的格式」输入框。以 `.` 开头、英文逗号分隔多个扩展名；只保留英文字母和数字，`.` 与字母数字以外的符号自动忽略、大小写不敏感、自动补全 `.` 并去重。命中的文件不接管（不插路径），交回 DSH 默认处理。

## 2.1.0

- 新增：设置面板「粘贴的位图 文件过期清理」下拉框，可选 永不过期 / 2年 / 1年 / 6个月 / 4个月 / 3个月 / 2个月 / 1个月 / 20天 / 15天 / 10天 / 7天 / 5天 / 3天 / 2天 / 1天 / 12小时，默认永不过期；按文件 mtime 自动清理 `output/pasted-images/` 中过期位图。
- 修复：「打开 粘贴的位图 文件夹」在 `dsh-app://` 来源下 Host 头不是 loopback 而被 403 拒绝的问题（isLoopback 兼容 dsh-app/空 Host）；改用 explorer.exe 直接打开目录。
- 修复：去掉 host 端点的 HTTP 方法限制（renderer fetch 触发 405）与 client 对空响应的盲目 JSON 解析，解决「打开文件夹一直显示打开失败」。
- 优化：清理只在成功插入路径后顺便按当前设置执行；修改设置或启动 DSH 不单独触发清理。

## 2.0.0

- 新增：粘贴的位图（截图）先保存到插件目录 `output/pasted-images/`，再在光标处插入其路径；文件本身不上传。
- 新增：设置面板（DSH「设置 → 附件引用」），三个开关分别控制「接管粘贴的位图 / 接管拖入的图片 / 接管其他文件」，默认全开；设置通过 localStorage 持久化。
- 新增：「打开 粘贴的位图 文件夹」按钮，在系统资源管理器中打开保存目录。
- 新增：清除输入框内已有的图片附件（当对应接管开关开启时），避免出现「又插路径又上传图片」。
- 新增：版本号系统 — 统一维护 package.json / client / host / README / CHANGELOG 版本，并提供 host 端点 `GET /plugins/filepath-drop/version`。
- 优化：粘贴文件（非位图）也可按开关插入路径；拖入图片按开关走图片分支。


## 1.2.0

- 版本号定为 1.2.0。
- 功能与 1.0.1 一致：替换 DSH 文件插入为路径文本插入、修复 UIPI 权限问题、Lexical 输入框插入与拖放遮罩清理。

## 1.0.1

- 修复：DSH 以管理员身份运行时，Windows UIPI 会拦截文件拖放导致完全失效；需在普通权限下运行 DSH（见 README）。
- 修复：输入框选择器改为 DSH 实际使用的 Lexical 编辑器 `[data-composer-input]`（原来误用 `textarea`，导致路径无法插入）。
- 修复：不再 `stopPropagation` 拖放事件，改为替换为空的 `dataTransfer`，让官方附件模块的拖放遮罩正常关闭，同时阻止上传。

## 1.0.0

- 初始版本：拖入任意文件，在当前会话输入框光标处插入该文件的本地绝对路径文本。
- 在 document 捕获阶段拦截拖放，阻止 DSH 默认上传。
- 支持一次拖入多个文件（每个路径一行）。
- 支持通过启用/禁用插件来开关功能。