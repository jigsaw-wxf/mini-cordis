# 第 9 章 · 完整的 mini-dsh

> 📂 本章代码：[code/ch09/](../code/ch09/) · 运行：`npm run ch09`

> 目标：把前 8 章的零件组装成一个能跑的最小 Agent 运行时——
> LLM 适配器、Turn/Step 循环、会话持久化、工具管线，
> 并理解 dsh 真实的 Capability Seam 架构如何映射到这些零件上。

## 9.1 本章产物

`code/ch09/` 下的 8 个插件组成一个完整可运行的 mini-dsh：

```
cordis.yml
├── llm-provider      → LLMService（服务定义）
├── tools-provider    → ToolsService（第 8 章原样）
├── session-provider  → SessionService（会话日志）
├── provider-mock     → 注册 mock LLM Provider
├── agent-provider    → AgentService（Turn/Step 循环）
├── greet-tool        → 注册 greet 工具
├── session-logger    → 观察会话日志（解耦的审计插件）
└── driver            → 启动两个 Turn
```

运行：

```bash
node --import tsx ch09/run.ts
```

预期输出（无需任何 API key）：

```
--- mini-dsh 启动，跑两个 Turn ---
[session-log] user: tool:greet Cordis
[session-log] tool:greet: "Hello, Cordis!"
[session-log] assistant: echo: "Hello, Cordis!"
Turn 1 回复: echo: "Hello, Cordis!"
[session-log] user: 你好，Cordis 教程
[session-log] assistant: echo: 你好，Cordis 教程
Turn 2 回复: echo: 你好，Cordis 教程
--- 会话共 5 条记录 ---
```

注意 Turn 1 的三步：用户消息 `tool:greet Cordis` → 模型要求调 greet 工具 →
工具结果 `"Hello, Cordis!"` 喂回模型 → 模型直接回复。**一次 Turn 内两个 Step**，
这就是 dsh 的核心循环模型。

> mock Provider 用「显式工具名」约定：消息以 `tool:<工具名>` 开头就调用对应工具
> （见 `code/ch09/llm.ts` 的 `mockProvider`）。不靠正则猜测，工具改名也不会坏。

```mermaid
flowchart TB
    subgraph 服务定义["服务定义（契约）"]
        LLM["LLMService<br/>ctx.llm"]
        TOOLS["ToolsService<br/>ctx.tools"]
        SESS["SessionService<br/>ctx.session"]
    end
    subgraph Provider["Provider（可替换实现）"]
        MOCK["provider-mock<br/>（可换 DeepSeek API）"]
    end
    subgraph 核心["Agent 内核"]
        AGENT["AgentService<br/>Turn/Step 循环"]
    end
    subgraph 插件["功能插件"]
        GT["greet-tool"]
        SL["session-logger"]
        DRV["driver"]
    end
    MOCK -->|"registerProvider"| LLM
    LLM --> AGENT
    TOOLS --> AGENT
    SESS --> AGENT
    GT -->|"register"| TOOLS
    SESS -->|"session/message 事件"| SL
    DRV -->|"runTurn()"| AGENT
```

## 9.2 Turn/Step 循环：agent.ts 逐段讲

dsh 的 Agent Loop 定义：

- **Step** = 一次模型请求 + 它触发的工具调用
- **Turn** = 零或多个 Step，直到模型不再调用工具为止

`AgentService.runTurn()` 的实现（`code/ch09/agent.ts`）：

```ts
async runTurn(userInput: string): Promise<string> {
  this.ctx.session.append({ role: 'user', content: userInput })

  for (let step = 0; step < this.maxSteps; step++) {
    this.ctx.emit('agent/step', step)

    // 1. 组装请求：会话历史 + 工具清单（模型据此决定调什么工具）
    const messages = this.ctx.session.history().map(...)
    const tools = this.ctx.tools.list().map(...)

    const response = await this.ctx.llm.complete({ messages, tools })

    // 2. 模型直接回复文本 → Turn 结束
    if (response.content !== null) {
      this.ctx.session.append({ role: 'assistant', content: response.content })
      return response.content
    }

    // 3. 模型要调工具 → 执行，结果作为 tool 消息回到历史
    if (response.toolCall) {
      const result = await this.ctx.tools.execute(name, args)
      this.ctx.session.append({ role: 'tool', content: JSON.stringify(result), toolName: name })
      // 继续下一个 Step：工具结果喂回模型
    }
  }
  return '(max steps reached)'
}
```

三个要点：

1. **会话历史是唯一状态源**。循环本身不存任何东西，所有中间状态都在
   `session` 里。这对应 dsh 的 "Session Log 单一事实源" 原则——
   崩溃后可以重放日志恢复，审计可以直接读日志。
2. **工具结果回喂**。工具执行的产物以 `role: 'tool'` 追加进历史，
   下一轮循环模型就能看到它。多轮工具调用天然支持。
3. **maxSteps 保险丝**。防止模型陷入「永远在调工具」的死循环，
   dsh 里同样有这个概念（步数上限 + 超时）。

```mermaid
flowchart TD
    START["runTurn(userInput)"] --> APPEND1["session.append(user 消息)"]
    APPEND1 --> STEP["Step 开始"]
    STEP --> REQ["llm.complete(历史 + 工具清单)"]
    REQ --> Q{"模型返回什么？"}
    Q -->|"纯文本"| ASSIST["session.append(assistant)"]
    ASSIST --> END["Turn 结束，返回回复"]
    Q -->|"toolCall"| EXEC["tools.execute(name, args)"]
    EXEC --> APPEND2["session.append(tool 结果)"]
    APPEND2 --> LIMIT{"step < maxSteps?"}
    LIMIT -->|"是"| STEP
    LIMIT -->|"否"| MAX["返回 (max steps reached)"]
```

每个 Step 都是「请求 → 分支」：文本分支直接收尾，工具分支把结果
追加进会话历史后进入下一个 Step。会话历史是唯一状态源，循环本身无状态。

## 9.3 Capability Seam：一个 Provider 替换，产品就变了

dsh 架构的灵魂是 **Capability Seams（能力接缝）**，三角色设计：

| 角色 | 职责 | 本章对应 |
|---|---|---|
| Service Definition | 定义服务契约（接口 + 事件） | `llm.ts` 的 `LLMService` |
| Service Provider | 提供具体实现 | `provider-mock.ts`（可换真实 API） |
| Consumer | 依赖服务干活 | `agent.ts` 的 `AgentService` |

关键认知：**Consumer 只依赖 Definition，不知道 Provider 是谁**。

看 `agent.ts` 里这一行：

```ts
const response = await this.ctx.llm.complete({ messages, tools })
```

它不关心 `complete` 背后是 mock 规则、DeepSeek API 还是本地小模型。

```mermaid
flowchart LR
    subgraph Seam["Capability Seam（能力接缝）"]
        DEF["Service Definition<br/>LLMService（契约）"]
    end
    MOCK["MockLLM<br/>（教程用，无需 API key）"] -.->|"实现"| DEF
    DS["DeepSeek API Provider"] -.->|"实现"| DEF
    LOCAL["本地小模型 Provider"] -.->|"实现"| DEF
    DEF --> CONSUMER["Consumer：AgentService<br/>只依赖契约，不知道背后是谁"]
```

所以你可以做这些事而**不改任何业务代码**：

```yaml
# 换 Provider 只需要改 cordis.yml 的组合：
- id: provider-deepseek     # 删掉 provider-mock，加上这个
  name: './provider-deepseek.ts'
```

dsh 的真实产品就是靠这个机制分化的：同一个 `agent` 内核，
配不同的 Provider 组合，就是「命令行助手」「IDE 内嵌助手」「CI 机器人」
等不同产品形态。这就是为什么 dsh 说 "Everything is a Plugin"。
替换 Provider = 换产品形态，**业务代码零改动**。

## 9.4 Session Log：单一事实源

`SessionService`（`code/ch09/session.ts`）模仿 dsh 的会话日志：

```ts
append(message: SessionRecord): void {
  const finalMsg = this.ctx.waterfall('session/message', message, () => message)
  this.log.push(finalMsg)
}
```

- 每条消息（user/assistant/tool）都走 `append`，落盘前过一次 waterfall——
  脱敏插件、计费插件、审计插件都可以在这层拦截或修改（第 4 章的中间件语义）。
- `session-logger.ts` 是个典型观察型插件：它和 session 服务互不认识，
  删掉它系统照样跑（第 2 章的效果可逆）。

dsh 的真实实现比这重得多：JSONL 文件 + 版本化迁移链
（schema 版本升级时旧日志要能迁移），但**「一切模型可见内容必须落日志」**
这个原则是一样的。

## 9.5 接真实 LLM：把 mock 换成 DeepSeek API

mock provider 的规则是「消息含 greet 就调工具」。接真实 API 只需
新写一个 provider 插件，替换 `cordis.yml` 里的一行：

```ts
// provider-deepseek.ts
import type { Context } from 'cordis'
import type {} from './llm.ts'

export const name = 'provider-deepseek'
export const inject = ['llm']

export function apply(ctx: Context) {
  ctx.llm.registerProvider(async (req) => {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.DSH_API_KEY}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: req.messages,
        tools: req.tools.map(t => ({
          type: 'function',
          function: { name: t.name, description: t.description },
        })),
      }),
    })
    const data = await res.json()
    const msg = data.choices[0].message
    // 把 OpenAI 风格的 tool_calls 转成本服务的 LLMResponse 形态
    if (msg.tool_calls?.length) {
      const tc = msg.tool_calls[0]
      return { content: null, toolCall: { name: tc.function.name, args: JSON.parse(tc.function.arguments) } }
    }
    return { content: msg.content }
  })
}
```

真实项目里还要处理：流式输出（SSE）、重试与退避、token 计数、
多 tool_call 并行、错误分类。dsh 仓库里 `dsh-llm` 包就是干这个的，
它的接口设计和本章的 `LLMService` 同构——学会本章，读它的源码就有地图了。

## 9.6 对照 dsh 源码：本章零件在真实仓库里的位置

| mini-dsh 零件 | dsh 真实对应 | 说明 |
|---|---|---|
| `agent.ts` | `dsh-agent`（Turn/Step 循环） | 核心循环逻辑同构 |
| `llm.ts` | `dsh-llm` | Capability Seam 的 Definition 层 |
| `session.ts` | `dsh-session` + JSONL 存储 | 单一事实源 + 版本迁移 |
| `tools.ts` | `dsh-tools` | 注册表 + 执行管线 |
| `cordis.yml` 组合 | Profile + Bundle | 命名组合分发（第 10 章） |
| `provider-mock.ts` | 各模型适配器插件 | 换 Provider = 换产品形态 |
| `session-logger.ts` | 审计/持久化插件 | 观察型插件，效果可逆 |

dsh 仓库比本章大的地方主要在：流式处理、多 Agent 协作、
权限审批系统（工具调用前的人工确认）、MCP 协议接入、
以及前端（React 客户端 + Electron）。**但骨架就是本章这 8 个插件。**

## 9.7 动手练习

1. **加一个计算器工具**：写 `calc-tool.ts` 注册 `calc` 工具
   （接收 `expression` 字符串，用 `Function` 或简单解析求值），
   修改 mock provider 让它能识别「calc」意图。验证多工具共存。
2. **加一个审批插件**：写 `approval.ts`，监听工具执行前的时机
   （提示：可以给 `ToolsService.execute` 加一个 waterfall 事件），
   当工具名是 `rm` 之类危险工具时抛错拒绝。体会「安全策略也是插件」。
3. **把会话写成文件**：改造 `SessionService`，`append` 时同步写
   JSONL 文件，进程退出后重放日志恢复历史。体会「单一事实源」的价值。
4. **读 dsh 源码**：打开 deepseek-harness 仓库，找到 agent loop 的实现，
   对照本章 `runTurn()`，找出它多出来的东西（流式、审批、子 Agent）。

---

下一章（毕业章）：把视角拉高——dsh 的 Profile/Bundle 分发体系、
插件市场思路、以及从本章到真实 dsh 二开的完整路线。