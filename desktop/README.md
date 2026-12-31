# 群星 · 龙娘桌宠

一只群星会随机播完 54 个精绘动作，每轮打乱顺序，下一轮的第一个动作会避开刚播完的动作。临时点播结束后会回到原来的轮次。也可以换成 9 幅原画。

## Windows 自动陪伴

v4.4.0 内置「月上群星」壁纸、星轨界面、龙娘桌宠和 8 段短音效。根据系统架构下载一份即可。

- [Windows x64 · Intel 或 AMD](https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Windows-x64.zip)
- [Windows ARM64](https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.4.0/Qunxing-Windows-arm64.zip)

1. 升级前先退出旧版群星。正在用内嵌模式时，请先保存工作并正常退出 Codex。将压缩包完整解压到固定的新文件夹。首次双击 `Qunxing.exe` → **鲜明** → **开启自动陪伴**。想先试用可选「仅本次」。
2. 照常点原来的 Codex 图标。已打开时切回主窗口，无需重启。Codex 在前台时，透明随窗图层会铺满窗口，点击可穿透壁纸，桌宠默认随机播放 54 个精绘动作。
3. 切到其他应用或最小化 Codex，两者默认收起。想一直看到桌宠，可右键群星托盘图标，勾选「切到其他应用时也保留桌宠」。

「开启自动陪伴」会在当前用户的「启动」文件夹添加可见的 `群星 · Codex 自动陪伴.lnk` 快捷方式。下次登录 Windows 后群星在托盘等待，不会代开 Codex。请保留解压目录。「仅本次」不会添加快捷方式。

### 星轨与互动音效

「星轨界面」默认开启。随窗模式会在窗口上下沿绘制星轨，宽窗口的左侧还有星盘。窄窗口会收起星盘，为文字留出空间。关闭星轨会保留原壁纸。

轻点龙娘的头，会轮流听到三种小回应。拖起时扑翅，放下时弹一下。点播、召回和切换画风也有声音。八段音效都在本机播放，启动、打字和自动轮播时保持安静。 单击面板上的「互动音效」可以切换音量并试听，右键托盘也可以直接选「静音、轻柔、标准、响亮」。默认轻柔，不改变系统音量。音量和星轨开关都会记住上次的选择。

### 看不到壁纸或桌宠时

- 先放大原版 Codex 主窗口并切到前台，再左键点托盘里的群星图标。面板会显示最近一次识别和绘制状态。检查「已识别 Codex」「随窗壁纸已绘制」「桌宠已显示」及时间。浏览器标签页和终端不会触发随窗显示。
- 若只看到桌宠，右键托盘 → **壁纸浓度 → 鲜明**。壁纸右侧的龙娘最明显，聊天和输入区会淡化。若只看到壁纸，选「召回桌宠」，再切回 Codex。
- 若登录后没有群星图标，检查系统托盘折叠区。按 Win + R 输入 `shell:startup` 查看快捷方式。移动过文件夹时，在新位置打开群星并重新开启自动陪伴。
- 若看到两只桌宠，可以在 Codex 中输入 `/pet` 隐藏原来的内置桌宠。

拖动龙娘可以挪位置。右键桌宠或群星托盘图标，可以点播、暂停、调节大小，或在「桌宠画风」中选择「精绘 · 54 个随机动作」或「原画 · 9 幅立绘」。想搭配深色主题，可复制包内 `星夜紫-可选配色.txt` 中的主题码，在 Codex 设置 → 外观 → 深色主题中导入。

### 手动试用内嵌壁纸

默认随窗模式把半透明画面叠在窗口表面，不需要调试权限。它只根据前台窗口的程序、包标识、窗口属性和尺寸判断是否显示，无需读取聊天内容或截屏。

若要在聊天文字下方显示图片，同时装饰消息、代码块、侧栏选中行、输入框和发送按钮，保持「星轨界面」开启，先保存工作，等待任务完成并完全退出 Microsoft Store 版 Codex。右键群星托盘图标 → **试用内嵌壁纸（需重开 Codex）**。确认后，群星仅本次通过高权限的本机 Electron 私有调试管道启动 Codex，添加内置 CSS 并核对聊天容器的样式。不会开放网络调试端口。兼容性取决于客户端版本和系统策略，无法确认样式时会回到随窗模式。

使用内嵌模式时，**请先正常退出 Codex 再退出群星**。强制结束群星可能导致 Codex 一起退出。菜单可切换到随窗壁纸，调试连接会保留至此次 Codex 退出。

### 关闭或移除 Windows 版

右键群星托盘图标选「关闭自动陪伴」，移除登录启动快捷方式。随窗模式下可直接关闭群星面板，原版 Codex 可继续使用。仅选择「退出群星」会保留已开启的登录启动设置。退出后可移走解压目录，显示偏好保存在 `%APPDATA%\Qunxing-Codex\appearance.json`。

## Linux 与 Electron 源码版

| 版本 | 启动方式 |
| --- | --- |
| Linux x64 | 在支持透明窗口的桌面环境完整解压 `Qunxing-Linux-x64.zip`，进入文件夹运行 `./Qunxing`。 |
| macOS 或其他受 Electron 支持的系统 | [构建源码包](#从项目仓库构建) 后解压 `Qunxing-Desktop-Source.zip`，在包含 `package.json` 的目录先运行 `npm ci`，再运行 `npm start`。首次安装需要网络和 Node.js 22.12+。 |

以下是 Electron 独立桌宠的操作。Windows 自动陪伴包的操作见上方。

- **右键点角色 → 随机动作** 可以打开或关闭自动切换。「原画 9」有自己的九幅随机轮播。暂停会保留进度。
- 轻点龙角、脸、手或尾巴，看看不同的反应。拖动身体移动窗口。靠近左右边缘松手，她会探出头来。
- **右键点角色 → 桌宠画风**。首次启动为「精绘 54」，有 6 组动作、216 张关键帧。可以切到「原画 9」欣赏星瞳托腮、送来蛋糕、展翼巡星和抱星小睡。再打开「播放动作」即可点播，下次启动会记住画风。
- 右键菜单还可以调整大小、让她沿桌面散步、暂停动作、开关音效、对话气泡或置顶。点击「退出群星」或让窗口获得焦点后按 Esc 可以退出。
- 系统托盘可用时，左键点图标会把她召回主屏幕中央。再次启动程序也可以召回她。
- 透明区会根据实际像素尝试放行鼠标。窗口位置、缩放和开关保存在 Electron 的本机应用数据目录。默认静音，无开机自启和后台更新。
- 在 Windows 上运行 Electron 源码版时，右键桌宠 → **复制 Codex 配色**，选择一套。用「打开 Codex 设置」进入外观，在对应的深色或浅色主题里导入。

Linux 便携包的 `wallpapers` 目录包含 `moonrise.png`、`starlight.png` 和透明立绘 `astral.png`。便携包使用未修改的 Electron 官方运行时，保留 `LICENSE` 与 `LICENSES.chromium.html`。应用本身没有额外的代码签名。原生 Wayland 可能限制应用移动窗口、跟踪鼠标或置顶，遇到此情况可使用支持 X11 的会话。系统若拦截程序或不支持 Chromium 沙箱，请改用浏览器互动页或 Codex 原生桌宠，保留系统安全设置。

### 可选的本地 Codex 联动

**默认不改动 Codex。** 只在需要任务状态联动时启用下列步骤。需要 Node.js 22.12+，以及支持命令钩子的本地 Codex。云端编排的会话不支持这套本地命令钩子，组织策略也可能限制它。

Linux 便携版先在终端进入 `resources/app`，源码版进入包含 `hooks.cjs` 的目录。先看清单，再决定是否安装。

```sh
node hooks.cjs preview
node hooks.cjs install
```

在 Windows 上运行 Electron 源码版时，若明确选择 PowerShell 作为 **Codex 执行钩子的 shell**，请使用 `node hooks.cjs install --powershell`。默认生成的是 cmd 引用方式。安装后重开 Codex，在 CLI 中输入 `/hooks`，核对每条命令及脚本后再选择信任。不要跳过信任检查。

| Codex 事件 | 桌宠反馈 |
| --- | --- |
| `SessionStart` | 待机 |
| `UserPromptSubmit`、`PostToolUse` | 思考 |
| `PreToolUse` | 工作 |
| `PermissionRequest` | 等待你确认 |
| `Stop` | 本轮结束 |
| `Interrupt` | 暂停一下 |
| `SessionEnd` | 小憩 |

程序只显示这台电脑上最近接收到的一个状态。并发会话可能互相切换，后台钩子偶尔可能乱序。结束动作表示收到 `Stop`，不代表测试通过。审批和中断仍由 Codex 处理。

- `install` 将专属处理程序合并进 `$CODEX_HOME/hooks.json`，已有文件会先备份到 `$CODEX_HOME/qunxing-v3/`。未指定 `CODEX_HOME` 时使用 `~/.codex`。备份可能含原有配置，请留在本机。
- 钩子只使用固定的动作参数。它丢弃标准输入，不解析提示词、不访问会话记录或工程，也不会返回许可、拦截操作。`~/.qunxing-codex/phase` 仅保留最近的一个英文状态词，供同一用户的桌宠读取。没有网络端口。
- 便携版不会自动安装命令钩子。处理程序用安装时的 Node 绝对路径，若更换了 Node 位置，请先移除再重新安装。

### 关闭或移除 Electron 桌宠

右键点角色并选「退出群星」。移走文件夹之前，如果启用过联动，请在同一个 Codex 用户配置下运行下列命令。

```sh
node hooks.cjs status
node hooks.cjs remove
```

卸载只匹配本工具安装的处理程序。其他钩子有改动时保留这些改动，未改动时恢复原文件。检测到链接、无效 JSON 或已被手动修改的群星命令时，工具会停止操作。请先核对提示和备份。联动移除后重开 Codex。无需桌宠后可以移走解压文件夹，并自行清理保留的备份与仅含状态词的 `~/.qunxing-codex/phase`。

## Codex 原生九状态桌宠

如果只想在 Codex 内使用原画版，解压 `Qunxing-Codex.zip`，将 `Qunxing/pet/qunxing-art` 整个文件夹复制到 `~/.codex/pets/`。自定义了 `CODEX_HOME` 时请改用它下面的 `pets/`。在 Codex 设置 → 桌宠中刷新并选择「群星 · 原画」，支持终端图形的 CLI 也可以输入 `/pets qunxing-art`。

## 从项目仓库构建

在仓库根目录先运行 `npm ci`。

- **Windows** 需要 Go 1.26+，可用 `QUNXING_GO` 指定编译器。运行 `node tools/desktop.cjs win32-x64` 或 `node tools/desktop.cjs win32-arm64` 构建对应架构，打包脚本会调用 `tools/wallpaper.cjs`，无需下载 Windows Electron 运行时。两个架构都构建后，运行 `node tests/wallpaper.cjs` 核对程序与归档。
- **Electron 源码** 先运行 `npm run build` 生成宿主页面 `dist/site/companion.html`，再运行 `node tools/desktop.cjs source` 打包离线页面、宿主代码和依赖锁文件。
- **Linux x64** 同样需要 `npm run build`。从 [Electron 45.8.3 官方发行页](https://github.com/electron/electron/releases/tag/v45.8.3) 获取 `electron-v45.8.3-linux-x64.zip`，放在仓库的 `.cache/electron/` 或 `QUNXING_ELECTRON_CACHE` 指定的目录，再运行 `node tools/desktop.cjs linux-x64`。工具会按官方摘要检查运行包。
- 备好上述依赖后，运行 `node tools/desktop.cjs` 一次生成全部四份归档。

运行 `node tests/desktop.cjs` 检查 Electron 窗口边界、隔离配置和联动。已安装支持 `hooks/list` 的本地 Codex CLI 时，追加 `--codex` 可在临时目录回读命令配置，无需登录或授予信任。构建后可用 `node tests/desktop.cjs --archives` 核对 Linux 与源码两份归档。Linux 的无界面测试可通过环境变量 `QUNXING_ELECTRON` 指定已解压的 Electron 可执行文件，再运行 `node tests/desktop.cjs --host`。

在 Linux 下安装 Python 3.11+、`pexpect` 和支持 `/pets` 的 Codex CLI 后，运行 `python3 tests/cli.py`，可从 Moe、Mix 和 CLI 三份发布包核验 8 个桌宠及 4 个终端主题。测试在 `.cache/` 下的临时受限目录运行，结束后会自动移除该目录。

详细事件语义请参阅 [Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks)。
