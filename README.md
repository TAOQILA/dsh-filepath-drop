# dsh-filepath-drop

> 用「插入路径文本」替换掉 DSH 的「拖入/粘贴即上传文件」。

一个 [DeepSeek Harness](https://github.com/deepseek-ai/DeepSeek-Harness) 插件：开启后，会**接管并替换 DSH 自带的文件/图片插入操作**——原本「拖入文件 = 作为附件上传」「粘贴截图 = 上传图片附件」，启用后统一变成「在当前会话输入框的**光标位置**插入该文件的**本地路径文本**」。文件本身不上传、不嵌入，只被引用。

![Social Preview](./social-preview.png)

![MIT](https://img.shields.io/badge/license-MIT-blue.svg) ![version](https://img.shields.io/badge/version-2.2.1-green.svg)

## 支持的系统

| 系统 | 支持情况 | 说明 |
| --- | --- | --- |
| Windows 10 / 11 | ✅ 已开发并实测 | 唯一经过完整验证的平台；拖放需 DSH 以普通权限运行（见下方 UIPI 说明） |
| macOS | ⚠️ 未实测 | 代码包含兼容分支，但不保证可用；如遇问题请反馈 |
| Linux | ⚠️ 未实测 | 代码包含兼容分支，但不保证可用；如遇问题请反馈 |

**结论：本插件面向 Windows 开发并在 Windows 上验证；macOS / Linux 仅做了代码层兼容，未经测试。** 插件依赖 DSH 桌面版（Electron）提供的内部接口，不支持纯网页版 DSH。

## 功能

- **替换 DSH 默认行为**：拖入文件、拖入图片、粘贴截图、粘贴文件，均改为在光标处插入路径文本，而不是上传附件。
- **粘贴截图 → 保存为文件 → 插路径**：系统剪贴板中的位图没有本地路径，插件会把它保存到插件目录下的 `output/pasted-images/`，再插入该文件的绝对路径。设置面板提供「打开 粘贴的位图 文件夹」按钮。
- **清除已有图片附件**：启用相关开关时，会点击输入框里已附上的图片的移除按钮，把它们从输入框里删掉，避免出现「又插路径又上传图片」。
- **三个独立开关 + 过期清理 + 排除格式**（设置面板 →「附件引用」），默认全开/永不过期/不排除：
  - 接管粘贴的位图
  - 接管拖入的图片
  - 接管其他文件
  - **粘贴的位图 文件过期清理**：下拉框可选 永不过期 / 2年 / 1年 / 6个月 / 4个月 / 3个月 / 2个月 / 1个月 / 20天 / 15天 / 10天 / 7天 / 5天 / 3天 / 2天 / 1天 / 12小时，默认永不过期；超时的位图文件会自动删除。
  - **排除接管的格式**：文本框填写不想被接管的扩展名，用英文逗号分隔（如 `.pdf,.docx`）。每个格式以 `.` 开头，只保留英文字母和数字，`.` 与字母数字以外的符号会被自动忽略、大小写不敏感；命中的文件**不接管**，交回 DSH 默认处理（正常上传）。
- 多文件每行一个路径；纯文本拖放不受影响；设置通过 localStorage 持久化，并通过版本号端点与设置项版本绑定。

## ⚠️ 重要前提（Windows）：DSH 不能以管理员身份运行

Windows 的 **UIPI（用户界面特权隔离）**：当 DSH 以管理员身份（提权）运行，而资源管理器是普通权限时，系统会**直接拦截从资源管理器拖入 DSH 的文件**——表现为鼠标显示“禁止”图标，网页收不到任何拖放事件。这是系统级限制，**任何插件代码都无法绕过**。

因此使用拖放功能前，请确认 DSH **不是**以管理员身份运行的：

- 检查方法：任务管理器 → 详细信息 → 找到 `DeepSeek Harness.exe`，查看它的“提升”状态。
- 如果不小心以管理员身份打开了：**完全退出 DSH（包括托盘图标），然后从资源管理器里正常双击启动**（不要右键“以管理员身份运行”）。
- DSH 程序本身并不要求管理员权限（manifest 是 `asInvoker`），普通权限启动完全可行。

> 注意：**粘贴截图**走剪贴板而非拖放，不受 UIPI 限制，即使 DSH 提权也能工作。

## 快速开始

最简单的方式：把下面这句话发给您的 DSH 助手，它会自动完成安装：

> 请帮我安装这个插件：https://github.com/TAOQILA/dsh-filepath-drop

安装完成后重启 DSH 即可生效。若想手动安装，可按下方步骤操作。

### 方式一：作为本地插件安装（开发 / 自用）

1. 把本仓库克隆到本地，记下目录绝对路径。
2. 在 `~/.dsh/profiles/desktop/package.json` 中：
   - `dependencies` 增加：`"dsh-filepath-drop": "link:<你的目录>/dsh-filepath-drop"`
   - `dsh.profile.bundles` 数组增加：`"dsh-filepath-drop"`
3. 重启 DSH。

### 方式二：发布到 npm 后安装

```bash
# 在 DSH profile 目录下
npm install dsh-filepath-drop
```

然后按方式一的第 2 步把插件名加入 `dsh.profile.bundles`，重启 DSH。

> 若通过 DSH 的插件管理器安装，通常会自动写入 bundle，无需手动改 `package.json`。

## 使用

1. 确认插件已启用（DSH「设置 → 插件」中 `dsh-filepath-drop` 为开启状态）。
2. （仅 Windows 拖放需要）确认 DSH 不是以管理员身份运行，见上方“重要前提”。
3. 在会话输入框中把光标放到想插入的位置。
4. 从资源管理器拖入一个或多个文件/图片（或文件夹），或粘贴截图/文件。
5. 输入框光标处出现本地绝对路径，且没有产生任何附件；粘贴的截图路径位于 `output/pasted-images/`。

### 设置

打开 DSH「设置」，在侧栏找到「附件引用」（页内标题显示版本号）：

- 三个开关分别控制是否接管「粘贴的位图 / 拖入的图片 / 其他文件」，默认全开；关闭某项后该类操作恢复 DSH 默认上传行为。
- 点击「打开 粘贴的位图 文件夹」可在系统资源管理器中打开 `output/pasted-images/`。
- 「粘贴的位图 文件过期清理」选中「永不过期」则不删除任何文件；选定其它时限后，会在每次成功插入路径后顺便清理过期文件。
- 「排除接管的格式」输入框：只保留英文字母和数字，`.` 与字母数字以外的符号（中文、空格、`-`、`$` 等）会被忽略，结果自动补全前导 `.` 并去重、转小写。例如输入 `PDF 文件!.docx#` 等价于 `.pdf,.docx`；`.7z`、`.mp4` 等带数字的扩展名同样可用。留空表示不排除任何格式（全部接管）。

### 关闭插件

在「设置 → 插件」中禁用 `dsh-filepath-drop` 即可，所有行为恢复 DSH 默认。

## 工作原理

- 渲染进程 client 在捕获阶段监听 `dragenter` / `dragover` / `drop` 和 `paste`：先读取文件并插入路径文本，再把 `drop` 的 `dataTransfer` 替换为空文件版本。官方附件模块拿不到文件（不上传），但其 `reset()` 仍能正常执行以清除拖放遮罩。
- `paste` 监听挂在 `window` 捕获阶段，以抢在 `dsh-files-native` 的 `document` 捕获拦截之前（否则粘贴的位图会被它当附件上传）。
- 拖入文件通过 `window.__DSH_HOST_PATHS__.pathFor(file)`（Electron `webUtils.getPathForFile`）取得真实本地路径，不可用时回退 `file.path`。
- 粘贴的位图经 `POST /plugins/filepath-drop/save-image` 保存到插件目录，再插入该路径；host 端另有 `POST /plugins/filepath-drop/open-folder`、`GET /plugins/filepath-drop/version`、`POST /plugins/filepath-drop/cleanup` 三个端点。
- 用 `document.execCommand("insertText")` 在光标处插入文本，以保留撤销栈并触发框架的 `input` 事件；失败时改用原型 `value` setter + `input` 事件兜底。
- 设置存于 `localStorage`（键 `dsh-filepath-drop:settings:v2`），设置面板通过 `settings.section` 插槽注册，版本号由 host 的 `/version` 端点提供。

## 权限与隐私说明

- **运行权限**：插件本身不申请任何额外的系统权限，也不需要管理员权限。Windows 上 DSH 必须以普通（非管理员）权限运行，否则受 UIPI 限制文件拖放会被系统拦截。
- **文件访问**：拖入文件只读其路径；粘贴位图会写入插件目录 `output/pasted-images/`（这是唯一会落盘的数据）。插件不读取文件内容、不上传、不存储到别处、不发送遥测。
- **网络**：仅使用 DSH 本机 webServer 的环回（loopback）端点，不访问外网。
- **图片附件清除**：仅点击输入框内图片的移除按钮，不改动会话历史或其他内容。

## 兼容性

- 需 DSH 桌面版（Electron）提供 `settings.section` 插槽、`ctx.webServer.register` 与 preload 的 `__DSH_HOST_PATHS__`；若宿主缺少其中某项，对应功能会安全降级（例如仍可用 `file.path` 回退，设置面板注册失败不影响主功能）。不支持纯网页版 DSH。
- 输入框为 Lexical 编辑器（`[data-composer-input]`）或传统 textarea 均可插入。
- 系统支持见本文开头「支持的系统」一节。

## 排除格式说明

- 排除判断依据文件的**扩展名**（取文件名最后一个 `.` 后的字母/数字部分）；没有扩展名的文件不会被排除。
- 被排除的文件不会插入路径：拖入时原样交回 DSH 默认上传流程；粘贴时被排除的位图/文件也不接管。
- 若一次拖入/粘贴中既有接管格式又有排除格式，接管的插入路径、排除的走默认上传，互不干扰。

## 过期清理说明

- 过期判断依据文件的**最后修改时间**（mtime），按上表时长计算；清理只会在成功插入路径后顺便执行，不会因修改设置或启动 DSH 单独触发。
- 仅清理 `output/pasted-images/` 目录中的文件，不影响其它任何位置；「永不过期」时完全不删除。
- 选择较短时限（如 1天、12小时）前请确认不再需要对应的截图路径引用。

## 故障排查

- **拖入文件显示禁止光标、鼠标无反应**（Windows）：DSH 以管理员身份运行导致 UIPI 拦截，请按“重要前提”用普通权限重启 DSH。
- **粘贴截图没变路径**：确认「接管粘贴的位图」开关已开；剪贴板里需确实是位图而非文件；该截图未被「排除接管的格式」命中。
- **已有图片附件没被删除**：图片移除按钮的 aria-label/结构依赖 DSH 内部实现，若 DSH 更新导致结构变化，清理可能失效——欢迎反馈具体版本。
- **设置面板不显示**：确认宿主支持 `settings.section` 插槽；旧版 DSH 可能没有该插槽。

## 开发

```bash
npm run check     # node --check lib/client.js && lib/index.js
```

版本号统一维护在 `package.json`、`lib/client.js` 的 `VERSION`、`lib/index.js` 的 `VERSION`、README 徽标与 `CHANGELOG.md`。

## 发布前检查清单

- [ ] `package.json` 版本号与 client/host 内 `VERSION` 一致
- [ ] README 徽标版本一致
- [ ] CHANGELOG 记录新版本
- [ ] `npm run check` 通过
- [ ] 实测：拖文件、拖图片、粘贴截图、三个开关、打开文件夹按钮

## 免责声明

本软件按「原样」提供，不提供任何明示或暗示担保。它依赖 DSH 的内部实现（插槽、preload 接口、DOM 结构），DSH 升级可能导致功能变化。使用风险自负，详见 [MIT License](./LICENSE)。

## License

[MIT](./LICENSE) © TAOQILA
