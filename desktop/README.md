# 群星 · 独立桌宠

**要把「月上群星」铺满 Windows 版 Codex 的聊天背景**，请先保存工作，完全退出 Microsoft Store 版 Codex。完整解压便携包，双击 `Qunxing-Codex.exe`，点「启动 Codex」。只需要壁纸时可以单独打开这个入口。想让龙娘一起陪你写代码，再双击 `Qunxing.exe`。

启动后，**一只群星会自己播放所有 54 个精绘动作**。每次随机选一个，在完整的动画周期结束后切换。每轮 54 个动作不重复，下一轮的开头也会避开刚播完的动作。每项约 6 到 9 秒。互动、点播、散步和任务联动优先，结束后继续原来的随机轮次。

想只看到这一只，若 Codex 已显示内置桌宠，请在 Codex 输入一次 `/pet` 隐藏她，无需卸载。首次启动默认精绘和随机动作。更新会保留之前选过的画风和暂停状态。如果只看到九种立绘，可右键选择「桌宠画风 → 精绘 54」。若系统开启了减少动态效果，动画可能暂停。

如果只想在 Codex 内使用原画版，解压 `Qunxing-Moe.zip`，将 `Qunxing/pet/qunxing-art` 整个文件夹复制到 `~/.codex/pets/`。自定义了 `CODEX_HOME` 时请改用它下面的 `pets/`。重启 Codex 后选择「群星 · 原画」，支持终端图形的 CLI 也可以输入 `/pets qunxing-art`。

## 打开与操作

| 系统 | 启动方式 |
| --- | --- |
| Windows 10/11 x64 | 将 `Qunxing-Windows-x64.zip` 全部解压到新目录。双击 `Qunxing.exe` 启动桌宠，双击 `Qunxing-Codex.exe` 打开壁纸面板。 |
| Windows 11 ARM64 | 将 `Qunxing-Windows-arm64.zip` 全部解压到新目录。桌宠与壁纸两个入口和 x64 版相同。 |
| Linux x64 | 在支持透明窗口的桌面环境完整解压 `Qunxing-Linux-x64.zip`，进入文件夹运行 `./Qunxing`。 |
| macOS 或其他受 Electron 支持的系统 | 解压 `Qunxing-Desktop-Source.zip`，在包含 `package.json` 的目录先运行 `npm ci`，再运行 `npm start`。首次安装需要网络和 Node.js 22.12+。 |

- **右键点角色 → 随机动作** 可以打开或关闭自动切换。「原画 9」有自己的九幅随机轮播。暂停会保留进度。
- 轻点龙角、脸、手或尾巴，看看不同的反应。拖动身体移动窗口。靠近左右边缘松手，她会探出头来。
- **右键点角色 → 桌宠画风**。首次启动为「精绘 54」，有 6 组动作、216 张关键帧。可以切到「原画 9」欣赏星瞳托腮、送来蛋糕、展翼巡星和抱星小睡。再打开「播放动作」即可点播，下次启动会记住画风。
- 右键菜单还可以调整大小、让她沿桌面散步、暂停动作、开关音效、对话气泡或置顶。点击「退出群星」或让窗口获得焦点后按 Esc 可以退出。
- 系统托盘可用时，左键点图标会把她召回主屏幕中央。再次启动程序也可以召回她。
- 透明区会根据实际像素尝试放行鼠标。窗口位置、缩放和开关保存在 Electron 的本机应用数据目录。默认静音，无开机自启和后台更新。

Windows 和 Linux 便携包使用未修改的 Electron 官方运行时，保留 `LICENSE` 与 `LICENSES.chromium.html`。应用本身没有额外的代码签名。原生 Wayland 可能限制应用移动窗口、跟踪鼠标或置顶，遇到此情况可使用支持 X11 的会话。系统若拦截程序或不支持 Chromium 沙箱，请改用浏览器互动页或 Codex 原生桌宠，保留系统安全设置。

## Windows 上的龙娘背景

### 原生聊天壁纸

1. 确认已安装 Microsoft Store 的官方 Codex 桌面版。先保存工作，等任务完成并完全退出 Codex。如果只关闭了窗口，请检查系统托盘。
2. 右键桌宠 → **用龙娘壁纸打开 Codex**，或直接双击与桌宠同目录的 `Qunxing-Codex.exe`。在「群星 · Codex 壁纸」面板点「启动 Codex」。每次需要壁纸时从这个入口打开，壁纸会显示在聊天文字和输入框下方。
3. 右键系统托盘中的 **群星 · Codex 壁纸**，选择「淡雅」「标准」「鲜明」或「关闭壁纸」。左键点图标可打开面板。退出桌宠不会关闭壁纸或 Codex。
4. 想恢复普通外观，选「关闭壁纸」即可。完全退出 Codex 后，壁纸程序会自动结束。下次使用原来的 Codex 快捷方式可正常打开无壁纸的客户端。

**运行期间请保留壁纸程序。** 它用 Electron 本机私有调试管道加载内置 CSS，不开放网络调试端口，不改写 Codex 安装文件。强制结束壁纸程序会断开管道，Codex 也可能随之退出。客户端更新、组织策略或系统限制可能导致壁纸无法加载。请按面板提示操作，并保留系统安全设置。

**找不到入口时**，请确认下载的是 Windows x64 或 ARM64 桌宠便携包，已把同一版本的文件完整解压到新目录。桌宠菜单会核对同目录 `Qunxing-Codex.exe` 的校验值。单独复制 EXE 或将新旧文件混放可能无法启动。

### 旧版右侧立绘和配色

- 右键桌宠 → **右侧悬浮立绘** 可手动显示半透明龙娘。此功能默认关闭。从 v4.1 升级时，原「标准」档会重置为关闭，其余选择保留。从桌宠右键启动聊天壁纸会自动关掉这层立绘。如果直接双击壁纸入口后看到两重龙娘，请在这个菜单选「关闭」。
- `Qunxing-Backdrop.exe` 仅负责右侧悬浮立绘，允许鼠标点击穿过。它只查询前台窗口的应用映像名称、窗口类型和几何信息，匹配 Windows 上的 `Codex.exe` 主窗口（`Chrome_WidgetWin_1`，客户区至少 520 × 410 逻辑像素）。切换应用、最小化、窗口太小时会隐藏。关闭立绘或退出桌宠后该辅助进程结束。
- 右键桌宠 → **复制 Codex 配色**，选择一套。用「打开 Codex 设置」进入外观，在对应的深色或浅色主题里选择导入，按 Ctrl+V 确认。原生配色只含颜色和字体等设置。
- 壁纸原图在 `wallpapers/moonrise.png` 和 `wallpapers/starlight.png`，透明立绘在 `wallpapers/astral.png`。

## 可选的本地 Codex 联动

**默认不改动 Codex。** 只在需要任务状态联动时启用下列步骤。需要 Node.js 22.12+，以及支持命令钩子的本地 Codex。云端编排的会话不支持这套本地命令钩子，组织策略也可能限制它。

Windows 和 Linux 便携版先在终端进入 `resources/app`，源码版进入包含 `hooks.cjs` 的目录。先看清单，再决定是否安装。

```sh
node hooks.cjs preview
node hooks.cjs install
```

Windows 若明确选择 PowerShell 作为 **Codex 执行钩子的 shell**，请使用 `node hooks.cjs install --powershell`。默认生成的是 cmd 引用方式。安装后重开 Codex，在 CLI 中输入 `/hooks`，核对每条命令及脚本后再选择信任。不要跳过信任检查。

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

## 关闭或移除

右键点角色并选「退出群星」。移走文件夹之前，若还开着壁纸程序，请先保存工作并完全退出 Codex，等壁纸程序自动结束。如果启用过联动，请在同一个 Codex 用户配置下运行下列命令。

```sh
node hooks.cjs status
node hooks.cjs remove
```

卸载只匹配本工具安装的处理程序。其他钩子有改动时保留这些改动，未改动时恢复原文件。检测到链接、无效 JSON 或已被手动修改的群星命令时，工具会停止操作。请先核对提示和备份。联动移除后重开 Codex。无需桌宠后可以移走解压文件夹，并自行清理保留的备份与仅含状态词的 `~/.qunxing-codex/phase`。

## 从项目仓库构建

在仓库根目录先运行 `npm ci` 和 `npm run build`。这会生成共享画面 `dist/site/companion.html`。然后运行 `node tools/desktop.cjs source` 打包离线页面、宿主代码和依赖锁文件。

Windows 构建还需要 Go 1.25+，可用 `QUNXING_GO` 指定 Go 编译器。打包时会编译 `wallpaper/` 的聊天壁纸程序和 `backdrop/` 的悬浮立绘程序，并按目标架构放入便携包。用 `node tests/background-host.cjs` 验证桌宠对这两个入口的管理。仅打包桌宠源码或 Linux 版时不需要 Go，这两种包均不附 Windows EXE。

构建系统便携包时，从 [Electron 45.8.3 官方发行页](https://github.com/electron/electron/releases/tag/v45.8.3) 获取 `electron-v45.8.3-win32-x64.zip`、`electron-v45.8.3-win32-arm64.zip` 或 `electron-v45.8.3-linux-x64.zip`，放在仓库的 `.cache/electron/` 或 `QUNXING_ELECTRON_CACHE` 指定的目录。按目标运行 `node tools/desktop.cjs win32-x64`、`node tools/desktop.cjs win32-arm64` 或 `node tools/desktop.cjs linux-x64`。工具会按官方摘要检查运行包。三份运行包都备好时，直接运行 `node tools/desktop.cjs` 可生成全部四份压缩包。

运行 `node tests/desktop.cjs` 检查窗口边界、隔离配置和联动。已安装支持 `hooks/list` 的本地 Codex CLI 时，追加 `--codex` 可在临时目录回读命令配置，无需登录或授予信任。构建后可用 `node tests/desktop.cjs --archives` 核对四份归档。Linux 的无界面测试可通过环境变量 `QUNXING_ELECTRON` 指定已解压的 Electron 可执行文件，再运行 `node tests/desktop.cjs --host`。

在 Linux 下安装 Python 3.11+、`pexpect` 和支持 `/pets` 的 Codex CLI 后，运行 `python3 tests/cli.py`，可从 Moe、Mix 和 CLI 三份发布包核验 8 个桌宠及 4 个终端主题。测试在 `.cache/` 下的临时受限目录运行，结束后会自动移除该目录。

详细事件语义请参阅 [Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks)。
