# 第 8 章 · 对接 harness 服务

> 📂 本章代码：[code/ch08/](../code/ch08/) · 运行：`npm run ch08`

> 目标：从「Cordis 本身」进入「真实 Agent 服务」。
> 注册一个模型可调用的工具，走执行管线，用事件解耦地观察结果。

## 8.1 为什么自建 mini-tools

dsh 的 `@deepseek-ai/dsh-tools` 依赖 9 个 peer 包，直接接入会让教程变得很重。
本章用前面 7 章学的 Cordis 机制，**自建一个等价的迷你工具服务**——
既巩固所学，又保持轻量。第 9 章会把它组装进完整 mini-dsh。

真实 dsh 的 `ctx.tools` 形态和本章的 `ToolsService` 是一致的：
`register()` 注册、`execute()` 走管线、执行完发事件。

## 8.2 工具服务（tools.ts）

核心三个能力：

```ts
export class ToolsService extends Service {
  register(tool) {
    // 注册是效果：卸载时自动注销（第 2 章）
    return ctx.effect(() => () => this.registry.delete(tool.name))
  }

  async execute(name, args) {
    const result = await tool.execute(args)
    // 执行完成发事件：观察型插件解耦地收到结果（第 4 章）
    this.ctx.emit('tools/result', name, result)
    return result
  }
}
```

注意 `register` 返回 disposer——这是「注册即可逆效果」原则的应用。
插件卸载时，它注册的工具自动从注册表消失。

```mermaid
flowchart LR
    subgraph 注册侧
        GT["greet-tool 插件"] -->|"ctx.tools.register()| REG["ToolsService 注册表"]
    end
    subgraph 执行侧
        DRV["driver（模拟模型调用）"] -->|"execute('greet', args)"| PIPE["执行管线"]
        PIPE --> REG
        PIPE -->|"emit('tools/result')"| EVT["事件广播"]
    end
    subgraph 观察侧
        EVT -->|"解耦，互不认识"| LOG["tool-logger 插件"]
    end
```

三方角色：注册侧贡献能力，执行侧走管线，观察侧通过事件收结果——
新增任何观察者都不需要改动现有插件。

## 8.3 注册工具（greet-tool.ts）

```ts
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register({
    name: 'greet',
    description: 'Greet the named person.',
    async execute(args: { name: string }) {
      return `Hello, ${args.name}!`
    },
  })
}
```

`inject: ['tools']` 声明依赖（第 3 章）——工具服务就绪后才执行。

## 8.4 观察工具（tool-logger.ts）

```ts
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.on('tools/result', (name, result) => {
    console.log(`[tool-logger] ${name} -> ${JSON.stringify(result)}`)
  })
}
```

**关键点**：logger 和 greet-tool 互不认识，靠事件连接。
这就是事件系统的价值——新增一个观察者不需要改任何现有插件。

## 8.5 驱动执行（driver.ts）

模拟一次模型调用，走真实执行管线：

```ts
export const inject = ['tools']

export function apply(ctx: Context) {
  void (async () => {
    const result = await ctx.tools.execute('greet', { name: 'Cordis' })
    console.log('tool replied:', JSON.stringify(result))
  })()
}
```

**踩坑记录**（教程的价值就在这些坑里）：
最初我把执行放在 greet-tool 的 apply 里用 IIFE 跑，结果进程提前退出、没有输出。
原因是异步 IIFE 在 Include 还没完全 settle 时就启动了。
修正：把执行放到**单独的驱动插件**里，确保 tools 服务和工具都已就绪。
这对应 dsh 的一条经验——「驱动逻辑和注册逻辑分离」。

## 8.6 组装（cordis.yml）

```yaml
- id: tools
  name: './tools-provider.ts'    # 提供 ctx.tools 服务
- id: tool-logger
  name: './tool-logger.ts'       # 观察 tools/result 事件
- id: greet-tool
  name: './greet-tool.ts'        # 注册 greet 工具
- id: driver
  name: './driver.ts'            # 驱动一次执行
```

注意 yml 里的**位置不影响加载顺序**——依赖（inject）决定顺序（第 3 章）。

## 8.7 运行

```sh
cd code
node --import tsx ch08/run.ts
```

预期输出：

```
[tool-logger] greet -> "Hello, Cordis!"
tool replied: "Hello, Cordis!"
```

logger 先触发：`tools/result` 是在结果物化时 emit 的，
先于 `execute` 的 promise resolve 给调用方。

## 8.8 动手练习

1. **加第二个工具**：注册一个 `add` 工具（两数相加），driver 里调用它
2. **卸载观察**：用 fiber.dispose() 卸载 greet-tool，观察工具从注册表消失、execute 报错
3. **对照 dsh 源码**：读 `packages/core/tools/` 的真实实现，对比本章的 mini 版

## 下一章

第 9 章是毕业章——把前面所有概念组装成一个完整的 mini-dsh：
LLM 适配器 + agent loop + 会话持久化 + 工具，跑通一次真实的对话循环。