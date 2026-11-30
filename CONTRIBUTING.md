# 参与共建

这个仓库是广东海洋大学《计算机组成与结构》课程实训任务二的成果，已验收通过。内容会继续维护：补文档、修错误、加说明都欢迎。

## 三种参与方式，按你熟悉程度挑

### ① 只想改几个字 —— 网页直接编辑

打开要改的文件，点右上角铅笔图标（Edit this file），改完在页面底部填一行说明，选 **Create a new branch for this commit and start a pull request**，提交即可。

适合：改错别字、补一句话、更新联系方式。不需要装任何东西。

### ② 要改多处、传图 —— 本地克隆

```bash
git clone https://github.com/awaHuangDele/cpu-model-machine.git
cd cpu-model-machine
# 改文件
node tools/verify.mjs          # 提交前跑一遍
git add -A
git commit -m "文档：补充 xxx 说明"
git push
```

有 Write 权限的成员可以直接推到 `main`；不确定的改动建议开分支再发 PR。

> 如果你的网络连不上 `github.com`（`git clone` 卡住或报 `Connection reset`），见文末「网络不通怎么办」。

### ③ 只是发现问题 —— 提 Issue

仓库页 → Issues → New issue，写清楚：哪个文件、哪一行、期望什么、实际什么。仿真相关的问题附上**拍到的波形或截图**比文字描述有用得多。

## 文件放哪里

| 要加的东西 | 放哪 |
|---|---|
| 新的接线说明、调试记录、手册 | `docs/`，文件名带序号前缀，如 `06_xxx.md` |
| 原理图截图、波形图 | `proteus/screenshots/` 或 `docs/figures/`，用 PNG，别用 BMP |
| 新的校验脚本 | `tools/`，同时更新 `tools/verify.mjs` 的 `required` 列表 |
| Proteus 工程的新版本 | `proteus/`，**先读下一节** |

## 改 Proteus 工程文件的规矩

`.pdsprj` 是二进制打包文件（内部是 zip），Git 看不出差异，**改坏了没法回滚到"改之前那根线"**。所以要守三条：

1. **别直接覆盖** `proteus/模型机_最终.pdsprj`。先另存一个带日期和说明的新文件，例如 `模型机_20261205_修正高位M.md` 同名的 `.pdsprj`，确认没问题后再决定是否替换主文件。
2. **每次只改一个假设**，改完立刻跑一遍六指令示例程序，通过再改下一个。
3. **知道自己在改什么就写下来**：改了什么网、哪根线、为什么。只交一个 `.pdsprj` 而不写说明，下一个打开的人等于重新踩一遍坑。

工程文件对应的图纸（`.pdf`）要同步导出，否则图和工程对不上。

## 提交信息怎么写

一行说清做了什么，中文，动词开头：

```
文档：补充 299 位序的对照表
图纸：导出 12-05 修正版 PDF
修正：LDAR 方程的第二项写错
工具：自检脚本加入文件完整性检查
```

不要写「update」「修改一下」「123」这种。半年后回来看，只有你自己知道当时改了什么。

## 提交前必做

```bash
node tools/verify.mjs
```

它会跑完整控制表自检（163582 条断言）、比对存档结果、检查关键文件是否齐全。CI 也会跑同一个脚本，本地过了 CI 基本就过。

如果这次改动**本来就该改变自检结果**（比如改了控制方程），要同时更新 `tools/控制表自检结果.json`，并在 commit 里说明为什么数字变了。数字对不上却硬改存档，等于把唯一的自动校验废掉。

## 不要提交这些

- Proteus 安装包、破解文件、教程视频
- 学校下发的任务书、指导书、报告模板（版权在学校）
- `.workspace`、`Project Backups/`、`*.BMP`（`.gitignore` 已挡，别强行 `-f` 加）
- 任何人的学号、手机号、身份证号
- 个人机器路径（`C:\Users\...`、`E:\...`）

## 网络不通怎么办

本机（Windows）出现过 `github.com` 的 443 完全不可达、只有 `api.github.com` 放行的情况，`git clone/push` 会报：

```
schannel: server closed abruptly (missing close_notify)
CONNECT tunnel failed, response 502
```

三条出路，按成本从低到高：

1. 换网络（手机热点通常就行），或者给 git 配代理：`git config --global http.proxy http://127.0.0.1:端口`
2. 用 GitHub 网页版直接编辑（方式 ①），完全不碰 git 协议
3. 走 REST API 推送，参考本仓库维护者保留的 `github_api_push.py`（不在仓库内）

## 有问题找谁

仓库 Issues，或者直接找组长黄德乐。
