# Konium Hardware Analysis

用 Codex 追踪 Altium 原理图中的 MCU 引脚、网络和连接器，对比硬件版本，核对固件配置。也可以直接在终端运行查询脚本，无需启动 Codex。

A Codex skill and read-only Node.js tool for tracing schematic pins and nets through the local [Konium Designer CLI](https://konium.app/download/#cli). The skill instructions and examples are in Chinese.

## 快速开始

安装 Skill 后即可提供图纸。**第一次查询会自动下载并配置缺少的依赖**，无需单独安装 Konium 图形界面。安装前可以先查看下方的下载来源和存放位置。

**Windows PowerShell**

```powershell
$skill = "$HOME\.codex\skills\konium-hardware-analysis"
git clone https://github.com/huayangcai27/konium-hardware-analysis.git "$skill"
& "$skill\scripts\inspect.ps1" '.\Board.SchDoc' --part U1 --pin PA0,PA1
```

**macOS / Linux**

```sh
skill="$HOME/.codex/skills/konium-hardware-analysis"
git clone https://github.com/huayangcai27/konium-hardware-analysis.git "$skill"
sh "$skill/scripts/inspect.sh" ./Board.SchDoc --part U1 --pin PA0,PA1
```

如已设置 `CODEX_HOME`，相应调整技能目录。已安装的用户无需重复克隆。在新会话中提供文件路径或附件即可。

> 用 $konium-hardware-analysis 对比两版 CPU 原理图，从 U1 的 PA0 和 PA1 追到连接器，列出原网名、对端针号和仍需确认的地方。

## 自动配置

- 启动脚本优先使用 PATH 中的 Node.js 22+。若版本太旧或未安装，会从 [Node.js 官方发行目录](https://nodejs.org/dist/v24.24.0/) 下载 24.24.0，按脚本内固定的官方摘要校验。只安装运行所需的 Node 可执行文件，无需 npm。
- 已有可信的 Konium CLI 时可设置 `KONIUM_CLI`，或把绝对路径写入本地 `scripts/konium-path.txt`。环境变量优先。路径指向的文件由用户管理，工具不会覆盖它。未配置或文件不存在时，优先复用已校验的私有缓存，缺失或损坏时按 [Konium 官方下载页](https://konium.app/download/#cli) 公布的 CLI 校验值下载并验证。
- 默认存放于 `~/.konium-hardware-analysis`，可用绝对路径环境变量 `KONIUM_SKILL_HOME` 切换到其他专用目录。不需要管理员权限，不改系统 PATH。后续使用可离线，已有有效缓存不会随上游自动升级。
- 首次下载需要 HTTPS 和 curl。Windows 使用系统自带的 curl.exe。macOS 和 Linux 需 sh、tar、gzip 和 sha256sum 或 shasum。自动获取 Node 支持 x64 和 ARM64，Linux 使用 glibc 版本。其他平台可提供自己的 Node 22+。
- 如果下载或校验失败，检查网络和官方文件后重试原命令。下载只请求依赖，不传图纸。需要禁止下载的环境，请提前准备完整依赖并按所在环境的网络策略运行。

可先在仓库根目录执行 `./scripts/inspect.ps1 --runtime`（Windows）或 `sh scripts/inspect.sh --runtime`（macOS / Linux），直接完成配置并查看实际路径和版本。

## 独立查询

从仓库根目录运行下列示例，替换文件名和筛选条件。Windows 将 `sh scripts/inspect.sh` 换为 `./scripts/inspect.ps1`。已有 Node.js 22+ 也可用 `node scripts/inspect.mjs`，它会自动配置 Konium CLI。多个文件分别查询，跨页设计优先传入完整工程。

```sh
sh scripts/inspect.sh Board.PrjPcb
sh scripts/inspect.sh RevA.SchDoc RevB.SchDoc --part U1 --pin PA0,PA1
sh scripts/inspect.sh Board.SchDoc --net "+3V3" --json
sh scripts/inspect.sh Board.SchDoc --all --json
```

筛选条件取交集，同一选项内用逗号表示多个候选值。引脚可按物理脚号或名称查询。文本最多展示十个同网对端，JSON 保留完整列表。每份结果包含文件路径、编译摘要、各页数据和未命中项。默认只列出概况和位号，`--all` 展开所有记录。

| 状态 | 解释 |
| --- | --- |
| `linked` | 当前页可见多个端点 |
| `single-pin` | 当前页仅看到一个端点 |
| `no-net` | 未返回网名 |
| `unresolved` | 引脚与网络端点不一致 |

退出码 0 表示查询完成，1 表示执行失败，2 表示缺少输入或查询有未命中项。请另看 ERC 摘要。单页查不到对端时，需检查层次连接、重复位号和装配情况，不能直接认定实板悬空。

## 功能边界与数据

- `inspect.mjs` 读取 SchDoc 和 PrjPcb 的原理图。PCB 概况和 DRC 由技能直接调用上游 CLI。板间对应关系、固件行为和电路风险需结合图纸及源码判断。
- 查询工具在本地运行，未使用保存参数。输出可能包含内部路径、元件参数和完整网络。使用 AI 助手前请确认哪些内容可提供给模型。提交问题时使用可公开的最小样例。
- 已在 Windows x64 上验证 Node.js 22 / Konium 26.228 和私有 Node.js 24.24.0 / Konium 26.280。其他版本的命令输出或脚本接口可能不同。

## 运行测试

使用 Node.js 22+ 执行。若使用私有运行时，将下方 node 换成 --runtime 返回的完整路径。第一项离线测试下载与复用逻辑。第二项用 [Konium Designer 源码仓库](https://github.com/knivd/Konium-Designer) 的 `demo/Demo.SchDoc` 运行下方命令。测试检查 R1 两端、网络查询、缺失引脚和源文件完整性，不需要公司或个人项目文件。

```sh
node --test tests/runtime.mjs
node tests/smoke.mjs "/path/to/Konium-Designer/demo/Demo.SchDoc"
```

在 Windows 下可运行 `./tests/launcher.ps1 -Demo 'C:\path\to\Demo.SchDoc'`，检查 PowerShell 启动、逗号分隔的多引脚查询和退出码。

## 许可

本仓库的技能说明和脚本采用 [MIT](LICENSE) 许可。Konium Designer 单独获取，遵循[上游许可](https://github.com/knivd/Konium-Designer/blob/HEAD/LICENSE)。本项目独立维护，不包含 Konium 程序或设计文件。
