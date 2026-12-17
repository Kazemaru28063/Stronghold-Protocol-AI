# 卫戍协议 AI 插件

**Stronghold Protocol AI** 为 [sganggs/Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol) 提供两种玩法。你可以在合作房间里添加会自己运营的 AI 队友，也可以自己挑好出战阵容，让 AI 帮你调整站位和朝向。

[**下载 Windows 免配置版**](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/releases/download/v1.0.0/SP-AI-v1-win64.zip) · [全部安装包与更新说明](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/releases/latest) · [上游游戏 v0.2.4](https://github.com/sganggs/Stronghold-Protocol/releases/tag/v0.2.4) · [反馈问题](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/issues)

> **适用环境**　《卫戍协议》二期下，Stronghold Protocol **v0.2.4** 完整发布版。已在 Windows 11 x64 上验证，CPU 本地推理。插件独立发布，不含游戏本体、美术素材或真人对局记录。

## 三步开始

1. **准备游戏。** 从[上游发布页](https://github.com/sganggs/Stronghold-Protocol/releases/tag/v0.2.4)下载 `Stronghold-Protocol-v0.2.4.zip` 并完整解压。找到同时包含 `MANIFEST.json` 和 `package.json` 的目录。已有这个版本可跳过。GitHub 自动生成的 Source code 和增量更新包不能直接用作游戏本体。
2. **安装插件。** 关闭正在运行的游戏服务。解压本项目的 [`SP-AI-v1-win64.zip`](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/releases/download/v1.0.0/SP-AI-v1-win64.zip)，进入 `SP-AI` 文件夹，双击 `Install.cmd` 选择上一步的游戏目录。也可以把游戏目录拖到该脚本上。保留包内的 `solo-v1.zip`，无需再解压。
3. **启动游戏。** 双击**游戏目录里**的 `ai-v1\start.cmd`，保持窗口开启，浏览器打开窗口显示的 Local 地址，默认是 [localhost:3000](http://localhost:3000)。结束游戏后，在启动窗口按 `Ctrl+C` 停止服务。

```text
游戏目录/
├── MANIFEST.json
├── package.json
└── ai-v1/
    └── start.cmd    ← 以后从这里启动插件版
```

免配置版包含 Node.js、Python、推理依赖与模型权重，首次启动无需下载模型。已有相应环境的用户也可选[轻量版](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/releases/download/v1.0.0/SP-AI-v1-thin.zip)。两个版本的 AI 核心相同。

## 怎么玩

### 自己运营，让 AI 布阵

单人和联机都可以使用。休整期先把想用的干员放上场，选择 **2 秒**或 **10 秒**的思考预算，调整偏好后点击 **一键AI重布**。

| 偏好 | 适合的情况 |
| --- | --- |
| 向「叠层」移动 | 血量充裕，愿意承担一些扣血风险来换取成长 |
| 中间档 | 使用默认的血量与叠层权衡 |
| 向「战斗」移动 | 血量吃紧，优先减少漏怪和扣血 |

滑块共七档，影响道中取舍。首领战按首领目标评估。AI 保留你选好的名单，只调整位置和朝向。计算中可以取消，手动改动阵容或进入下一阶段后，过期方案会失效。临近休整结束时，实际思考时间会缩短。

### 添加 AI 队友

合作房间有空位时，房主在 **AI 队友** 下拉框中选玩法，再点击 **添加 AI 队友**。插件负责该席位的商店、奖励、选人和布阵。

- **看着办** 根据本局公开的禁用情况和可用干员自动选路。
- **指定玩法** 支持炎、卡西米尔、叙拉古、灵巧阿戈尔和突袭阿戈尔。遇到无法执行的路线时可能改选或使用保底策略。
- 下拉框也保留了 **原版 AI** 选项。

### 和朋友联机

房主从同一个 `ai-v1\start.cmd` 启动服务。队友用浏览器打开房主窗口显示的 LAN 地址，输入同盟密钥即可。用 Tailscale 等虚拟组网时，选择对应网卡的地址。只有房主本人能用 `localhost` 或 `127.0.0.1` 访问自己的服务。

沿用上游联机方式，默认监听所有网卡，网页和 WebSocket 共用 **TCP 3000**。请在可信网络使用。插件不会修改防火墙。仅供本机游玩时，可在 `ai-v1` 目录执行 `.\start.cmd --local`。更改端口可用 `.\start.cmd --port 3001`。也支持 `--host` 以及上游的 `HOST`、`PORT` 环境变量。

## V1 实测

运营与选人结合玩家经验、规则和模型。布阵先生成候选站位，再通过有时间限制的模拟战斗进行调整。下表区分整局流程与固定名单的布阵复测。

| 历史测试 | 条件 | 结果 |
| --- | --- | ---: |
| 单人固定路线 | 五条路线各 100 局，每局开局最多重刷 10 次 | 469 / 500 通过第 14 回合，**93.8%** |
| 首领战初阵 | 50 个留出局面，每个局面 8 组战斗随机条件，不试打 | 315 / 400，**78.75%** |
| 首领战限时调整 | 同样的名单、装备与盟约层数，布阵总预算 4 秒 | 339 / 400，**84.75%** |

两组首领战在相同随机条件下逐次配对，试打与验收使用不同的战斗种子。调整后有 27 次由败转胜，3 次由胜转败。初阵包含规则与模型。4 秒是这次复测的预算，玩家界面可选 2 秒或 10 秒。

上述数据仅描述对应条件下的历史表现。第 14 回合通过率不代表隐藏首领通关率。实际表现会随禁用组合、出牌、地图、硬件和可用时间变化。

## 常见问题

<details>
<summary>安装器提示版本或文件校验失败</summary>

请确认选中完整发布版中含原始 `MANIFEST.json` 的那一层目录。修改过游戏脚本或依赖时，请使用干净的 v0.2.4 副本。建议使用可写、路径较短的本地 NTFS 目录，避免云盘占位文件。安装器会为素材创建硬链接，请勿直接修改链接中的美术文件。

</details>

<details>
<summary>没有看到重布按钮，或 AI 没有立即响应</summary>

请确认已关闭旧服务，使用游戏目录中的 `ai-v1\start.cmd` 启动，并进入可操作的休整期。先上场干员，再点击重布。首次使用需要加载模型。内存不足、多人同时请求或剩余时间较少时，任务可能排队或降级。

默认最多同时运行两个推理进程。白天预留 6 GiB 可用内存，22 点至次日 7 点预留 2 GiB。若提示缺少 VC++ DLL，请检查 Microsoft Visual C++ x64 运行库。轻量版需要系统能运行 `node` 和 64 位 `python`，并能导入 PyTorch、NumPy、SciPy。已验证的版本见 [versions.json](versions.json)。

</details>

<details>
<summary>会保存对局吗？如何卸载或回退？</summary>

默认不安装真人开战记录器。仅显式使用 `--recorder` 才启用本地快照。记录保存在 `ai-v1/records`，需自行清理。联机采集前请征得参与者同意。运行日志在 `ai-v1/logs` 中轮换，保留当前和上一份。重装不会主动清理已有记录。

原版入口仍然保留。卸载时先关闭服务，备份需要的设置和记录，再移走游戏目录内的 `ai-v1` 文件夹。换电脑时建议在目标机器上重新安装。

</details>

<details>
<summary>命令行安装、可选修正与回退</summary>

在插件解压后的 `SP-AI` 目录内运行。把示例路径换成游戏目录。第一条命令只检查文件，第二条执行安装。

```powershell
.\Install.cmd "..\Stronghold-Protocol" --check
.\Install.cmd "..\Stronghold-Protocol"
```

| 参数 | 作用 |
| --- | --- |
| `--no-pool` | 关闭缪尔赛思生成物库存修正 |
| `--no-reflect` | 关闭碎铳之簧无来源反伤传递修正 |
| `--recorder` / `--no-recorder` | 启用或关闭本地快照，默认关闭 |
| `--disable` / `--enable` | 停用或恢复插件入口 |
| `--rollback` | 切回上次安装，首次安装则停用 |
| `--python` | 指定解释器，带目录的相对路径从 `ai-v1` 解析 |

两项机制修正默认启用，魔王结算沿用原版。切换版本前请关闭游戏服务。

</details>

## 开发与反馈

[构建和测试说明](RELEASE.md) · [版本环境](versions.json) · [提交问题](https://github.com/Kazemaru28063/Stronghold-Protocol-AI/issues/new/choose)

反馈时请附上游戏与插件版本、安装方式、回合、复现步骤、预期和实际表现。调试截图请遮住同盟密钥、地址和个人路径。请勿上传整个游戏目录、完整日志或他人的对局记录。

## 致谢与许可

感谢 [sganggs/Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol) 提供游戏与模拟环境。本项目是独立维护的非官方插件，与原作及上游作者无隶属关系。

插件代码按 [GPL-3.0-or-later](LICENSE) 发布。原作角色、名称、数据和美术素材归相应权利人所有。请遵守[原项目声明](NOTICE.md)中的素材与非商业使用约定。依赖的许可见[第三方声明](THIRD-PARTY-NOTICES.md)和安装包内的许可文件。
