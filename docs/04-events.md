# 第 4 章 · 事件系统

> 📂 本章代码：[code/ch04/](../code/ch04/) · 运行：`npm run ch04`

> 目标：理解类型化事件的声明、五种派发模式、waterfall 中间件语义。

## 4.1 为什么用事件

服务支持直接调用；**事件让插件在不知道谁在听的情况下宣布某事**。
dsh 用事件处理工具结果、模型请求、审批决策等交互——
插件之间通过事件解耦，而不是互相 import。

## 4.2 声明、发射、监听

事件名通过 TypeScript **声明合并**扩展。见 `code/ch04/run.ts`：

```ts
declare module 'cordis' {
  interface Events {
    'stats/report'(name: string, count: number): void
  }
}
```

`interface Events` 合并是第 3 章 `interface Context` 合并的孪生兄弟：
它声明事件名和监听器签名，让 `ctx.emit` 和 `ctx.on` 完全类型化。

命名约定用 `namespace/action`（如 `stats/report`），保持扁平事件命名空间可读。

发射和监听：

```ts
// 发射（同步广播）
ctx.emit('stats/report', 'tool_call', 1)

// 监听（自动是效果，插件卸载时移除）
ctx.on('stats/report', (name, count) => {
  console.log(`${name} -> ${count}`)
})
```

## 4.3 五种派发模式

| 模式 | 调用 | 是否 await | 语义 |
|---|---|---|---|
| `emit` | `ctx.emit(name, ...args)` | 否 | 同步广播；不收集返回值 |
| `parallel` | `await ctx.parallel(name, ...args)` | 是 | 所有监听器并发执行 |
| `serial` | `await ctx.serial(name, ...args)` | 是 | 按序执行；第一个非空返回 wins 并停止 |
| `bail` | `ctx.bail(name, ...args)` | 否 | serial 的同步版本 |
| `waterfall` | `ctx.waterfall(name, ...args, next)` | 否 | around-middleware，可包装或短路 |

**派发模式是事件公共契约的一部分**。dsh 用 `@mode` JSDoc 标签标注每个事件的模式，
生成的目录会校验声明与派发点一致。

```mermaid
flowchart TB
    subgraph Fire["触发一次事件"]
        EM["ctx.emit（同步广播，不看返回值）"]
        PA["ctx.parallel（并发，全部 await）"]
        SE["ctx.serial（按序，第一个非空返回即停）"]
        BA["ctx.bail（serial 的同步版）"]
        WF["ctx.waterfall（洋葱中间件，可包装可短路）"]
    end
    EM --> L1["监听器们"]
    PA --> L2["监听器们并发"]
    SE --> L3["监听器按序，命中即停"]
    BA --> L3
    WF --> L4["next() 层层包裹"]
```

选模式的口诀：**只通知不关心结果用 emit；都要做用 parallel；
要一个答案用 serial/bail；要拦截或改写用 waterfall**。

## 4.4 Waterfall：变换或短路

Waterfall 是支撑「拦截」的模式。每个监听器收到参数加一个 `next()` 延续：

```ts
ctx.on('demo/transform', async (input, next) => {
  // 调用 next() 委派给链上下一个监听器
  const downstream = await next()
  return downstream.toUpperCase()   // 包装下游结果
})

ctx.on('demo/transform', async (input, next) => {
  // 拥有决策权时，不调 next() 直接返回 = 短路（veto）
  if (input.includes('blocked')) {
    return '** blocked **'
  }
  return next()
})
```

`code/ch04/run.ts` 的输出：

```
[waterfall] result 1: HELLO          ← 监听器1包装了监听器2放行的结果
[waterfall] result 2: ** BLOCKED **  ← 监听器2短路，监听器1在返回路上大写它
```

第二行的过程：监听器 1 先跑，调 `next()` 触发监听器 2；
监听器 2 看到 `blocked` 直接返回（最内层默认值从不执行）；
监听器 1 在返回路上把替换消息大写。

```mermaid
flowchart LR
    REQ["输入 input"] --> M1["监听器 1<br/>（可包装结果）"]
    M1 -->|"next()"| M2["监听器 2<br/>（可短路 veto）"]
    M2 -->|"next()"| INNER["最内层默认值<br/>（不调 next 则不执行）"]
    INNER -.->|"结果沿原路返回"| M2
    M2 -.->|"包装 / 替换"| M1
    M1 -.-> RES["最终结果"]
```

去程（实线）：请求依次穿过每层监听器；
回程（虚线）：结果逐层被包装、替换或短路。
任何一层不调 `next()`，它后面的所有层和最内层默认值都不执行。

## 4.5 铁律：观察型监听器必须调 next()

**只观察或只标注的 waterfall 监听器必须调用 `next()`**；
不调就是故意的短路。在日志监听器里忘记 `next()` 会静默吞掉下游的默认行为。
这是 dsh 仓库的一条常设规则。

dsh 用 waterfall 做「协作插件可包装或应答的决策」：
- `agent/pre-step`：让插件拒绝一个拟议的步骤或替换它的输入
- `approval/request`：让策略插件应答，而不是等用户

## 4.6 运行

```sh
cd code
node --import tsx ch04/run.ts
```

预期输出：

```
[reporter] tool_call -> 1
[reporter] tool_call -> 2
[reporter] prompt -> 1
[waterfall] result 1: HELLO
[waterfall] result 2: ** BLOCKED **
```

## 4.7 动手练习

1. **加一个监听器**：在 waterfall 链里再加一个监听器，观察执行顺序
2. **prepend**：用 `ctx.on('demo/transform', handler, { prepend: true })` 让某监听器先跑
3. **去掉 next()**：故意在监听器 1 里不调 `next()`，观察 result 1 变成什么

## 下一章

第 5 章讲「配置与校验」——如何从 `cordis.yml` 给插件传配置，
以及 Schema 校验如何让坏输入大声失败。