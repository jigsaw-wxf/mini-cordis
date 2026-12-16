# 第 10 章 · 毕业：从 mini-cordis 到真实 dsh

> 📂 练习基于 [code/ch09/](../code/ch09/)（纯文档章，无独立代码目录）

> 目标：把前十章的认知拉高到工程视角——dsh 的分发体系（Profile/Bundle）、
> 插件市场思路、二开路线，以及一份可执行的「读源码地图」。

## 10.1 你手里已经有什么

先盘点。走完前九章，你已经亲手实现了 dsh 的全部核心骨架：

| 能力 | 你的实现 | dsh 对应 |
|---|---|---|
| 插件生命周期 | 第 1-2 章 | Fiber 状态机 |
| 服务与依赖注入 | 第 3 章 | inject 声明 |
| 类型化事件 | 第 4 章 | emit/parallel/serial/bail/waterfall |
| 配置校验 | 第 5 章 | Standard Schema |
| 热重载 | 第 6 章 | watch + fiber 重建 |
| 作用域隔离 | 第 7 章 | extend/isolate/intercept |
| 工具管线 | 第 8 章 | dsh-tools |
| Agent 循环 | 第 9 章 | Turn/Step + Session Log |

**dsh 没有你看不懂的魔法**。它只是把这套骨架做得更厚：
流式、审批、多 Agent、MCP、前端。骨架你已经跑通了。

## 10.2 dsh 的分发体系：Profile + Bundle

学完插件框架，一个自然的问题是：**插件怎么分发、怎么让普通用户安装？**
dsh 给出的答案不是 npm registry，而是两层结构：

**Bundle（配置行）**：一个插件 + 它的配置，写成 cordis.yml 里的一行：

```yaml
- id: my-tool
  name: 'git+https://github.com/you/my-tool.git'   # 或 tarball URL / 本地路径
  config: { ... }
```

`@cordisjs/include` 加载时解析每一行，`id` 唯一标识，`name` 是来源
（路径、git URL、tarball URL 都支持）。

**Profile（命名组合）**：一个目录，包含：

```
my-profile/
├── package.json        # dsh.profile.bundles: ["./bundles/*.yml"]
└── cordis.patch.yml    # 对基础 profile 的增量补丁
```

Profile 是「产品形态」的封装。dsh 官方用多个 profile 分发不同产品
（CLI 版、桌面版、无头版），每个 profile 就是一组 bundle 的命名组合。

```mermaid
flowchart TB
    subgraph 中台["你的插件中台"]
        UP["上传插件<br/>（tarball + 下载 URL）"]
    end
    subgraph 客户端["客户端插件市场"]
        MKT["插件市场界面"]
        PROF["本地 Profile<br/>bundle 列表"]
    end
    UP -->|"下载 URL"| MKT
    MKT -->|"写入 bundle 列表"| PROF
    PROF -->|"Include 加载"| RT["运行时<br/>（热插拔，第 6 章）"]
    subgraph Bundle["一个 Bundle = 一行声明"]
        B1["id: my-tool<br/>name: tarball URL<br/>config: {...}"]
    end
    Bundle --> PROF
```

**用这套机制，插件市场可以这样搭**：

1. 你的中台上传插件 → 存 tarball，生成下载 URL
2. 客户端插件市场 → 拉 URL，写进本地 profile 的 bundle 列表
3. 用户点安装 → `@cordisjs/include` 重新加载，热插拔生效（第 6 章已验证）
4. 卸载 → 从 bundle 列表移除，fiber dispose，效果全部回滚（第 2 章）

dsh 的 Plugin Manager 还加了三层保险，二开时值得抄：

- `inspect()` 预检：安装前先解析包，看入口是否合法
- `engines.dsh` 兼容性检查 + `compatibility.json` 版本豁免
- `allowBuilds`：postinstall 等构建脚本必须用户显式批准

## 10.3 二开路线：三个层次

按侵入性从低到高：

**层次一：纯插件（零源码改动）**
- 用槽位机制（`ctx.slots.inject()`）改 UI：logo、名称、侧边栏
- 注册新工具、新命令、新事件监听器
- 适合：90% 的定制需求（品牌、内部工具集成）

**层次二：Profile 级组合（改组合不改代码）**
- 写自己的 profile，增删 bundle，调整配置
- 适合：裁剪产品形态（去掉不需要的模块、换默认 Provider）

**层次三：源码二开（fork 或 vendor）**
- dsh 是 MIT 许可，可自由 fork
- Cordis 本身 vendored 在 `vendor/cordis/`，可单独升级
- 适合：改核心循环逻辑、加自己的调度策略

建议路径：先做层次一到熟练，再考虑层次二/三。
层次一能覆盖的需求比想象的多——dsh 的槽位设计就是为这个留的。

```mermaid
flowchart TB
    L1["层次一：纯插件<br/>槽位注入改 UI / 加工具<br/>✅ 零源码改动，覆盖 90% 需求"]
    L2["层次二：Profile 组合<br/>增删 bundle / 换 Provider<br/>✅ 改组合不改代码"]
    L3["层次三：源码二开<br/>fork / vendor cordis<br/>⚠️ 改核心循环与调度"]
    L1 -->|"不够用再升级"| L2
    L2 -->|"还不够再升级"| L3
```

## 10.4 读 dsh 源码地图

带着这张地图去读 deepseek-harness 仓库，不会迷路：

```
deepseek-harness/
├── vendor/cordis/          ← 先读这里！你已会 80%（第 1-7 章）
│   └── src/                ← Fiber、Context、事件系统的真身
├── packages/
│   ├── dsh-agent/          ← 对照第 9 章 agent.ts：Turn/Step 循环
│   ├── dsh-llm/            ← 对照第 9 章 llm.ts：Capability Seam
│   ├── dsh-session/        ← 对照第 9 章 session.ts：JSONL + 迁移链
│   ├── dsh-tools/          ← 对照第 8 章 tools.ts：执行管线
│   └── dsh-client/         ← React 前端 + Electron（本章未涉及）
├── profiles/               ← Profile/Bundle 实例（10.2 节）
└── docs/                   ← 官方文档，重点看 extension cookbook
```

读源码的顺序建议：

1. `vendor/cordis/src/` 的 Fiber 状态机（对照第 2 章，看真实实现）
2. `dsh-tools` 的注册表 + 执行管线（对照第 8 章）
3. `dsh-agent` 的循环（对照第 9 章 `runTurn`，找它多出的审批/流式）
4. `dsh-session` 的迁移链（对照第 9 章，看版本升级怎么处理旧日志）
5. 最后看 `dsh-client` 的槽位系统（想改 UI 再读）

## 10.5 毕业设计：自己搭一个产品级骨架

最后的练习，把十章所学串成一个完整项目：

**题目**：做一个「内部知识问答 Agent」，要求：

1. 三个工具插件：`search-docs`（搜本地 markdown）、`calc`（计算器）、
   `web-fetch`（抓网页，mock 即可）
2. 一个审批插件：`web-fetch` 调用前弹确认（waterfall 短路）
3. 一个审计插件：所有工具调用写 JSONL 日志
4. 一个 profile：`knowledge-profile/`，包含上述全部 bundle
5. 验收标准：
   - `node run.ts` 能跑通一轮完整问答（含工具调用）
   - 删掉审计插件，系统照常运行（效果可逆验证）
   - 修改任一工具的配置，热重载生效（第 6 章验证）

做完了这个，你就拥有了 dsh 二开的完整心智模型——
剩下的只是体力活（流式、UI、打包）。

## 10.6 延伸资源

- Cordis 论文：*A Programming Paradigm for Spatiotemporal Composability*（arXiv:2608.25512）——第 7 章的作用域原语在论文里有形式化定义
- Cordis 上游：github.com/cordiverse/cordis
- dsh 上游：github.com/deepseek-ai/deepseek-harness（MIT）
- Standard Schema 规范：standard-schema.js.org（第 5 章的校验接口标准）

---

恭喜毕业。Cordis 的「时空可组合性」听起来玄，
拆开就是一句话：**注册即效果，卸载即回滚，组合即产品**。
你已经用十章把它跑通了。