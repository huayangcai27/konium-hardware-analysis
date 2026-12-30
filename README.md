# Konium Hardware Analysis

用 Codex 追踪 Altium 原理图中的 MCU 引脚、网络和连接器，对比硬件版本，核对固件配置。也可以直接在终端运行查询脚本，无需启动 Codex。

A Codex skill and read-only Node.js tool for tracing schematic pins and nets through the local [Konium Designer CLI](https://konium.app/download/#cli). The skill instructions and examples are in Chinese.

## 快速开始

需要 Node.js 22 或更高版本、Git 和单独下载的 Konium CLI。按[上游下载页](https://konium.app/download/#cli)校验 `konium-cli.mjs`，把环境变量 `KONIUM_CLI` 指向该文件。下例中的路径按实际位置调整。脚本只使用 Node.js 内置模块。

**PowerShell**

```powershell
$env:KONIUM_CLI = 'C:\Tools\konium-cli.mjs'
$skill = "$HOME\.codex\skills\konium-hardware-analysis"
git clone https://github.com/huayangcai27/konium-hardware-analysis.git "$skill"
node "$skill\scripts\inspect.mjs" '.\Board.SchDoc' --part U1 --pin PA0,PA1
```

**Bash / zsh**

```bash
export KONIUM_CLI="$HOME/tools/konium-cli.mjs"
skill="$HOME/.codex/skills/konium-hardware-analysis"
git clone https://github.com/huayangcai27/konium-hardware-analysis.git "$skill"
node "$skill/scripts/inspect.mjs" ./Board.SchDoc --part U1 --pin PA0,PA1
```

如已设置 `CODEX_HOME`，相应调整技能目录。要在 Codex 中使用，请确保启动 Codex 的环境也能读取 `KONIUM_CLI`。在新会话中提供文件路径或附件，例如：

> 用 $konium-hardware-analysis 对比两版 CPU 原理图，从 U1 的 PA0 和 PA1 追到连接器，列出原网名、对端针号和仍需确认的地方。

## 独立查询

从仓库根目录运行。多个文件分别查询，跨页设计优先传入完整工程。

```sh
node scripts/inspect.mjs Board.PrjPcb
node scripts/inspect.mjs RevA.SchDoc RevB.SchDoc --part U1 --pin PA0,PA1
node scripts/inspect.mjs Board.SchDoc --net "+3V3" --json
node scripts/inspect.mjs Board.SchDoc --all --json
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
- 当前验证环境为 Windows、Node.js 22 和 Konium Designer 26.228。其他版本的命令输出或脚本接口可能不同。

## 运行测试

设置好 `KONIUM_CLI`，用 [Konium Designer 源码仓库](https://github.com/knivd/Konium-Designer) 的 `demo/Demo.SchDoc` 运行下方命令。测试检查 R1 两端、网络查询、缺失引脚和源文件完整性，不需要公司或个人项目文件。

```sh
node tests/smoke.mjs "/path/to/Konium-Designer/demo/Demo.SchDoc"
```

## 许可

本仓库的技能说明和脚本采用 [MIT](LICENSE) 许可。Konium Designer 单独获取，遵循[上游许可](https://github.com/knivd/Konium-Designer/blob/HEAD/LICENSE)。本项目独立维护，不包含 Konium 程序或设计文件。
