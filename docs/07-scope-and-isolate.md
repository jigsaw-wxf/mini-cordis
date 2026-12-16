# 第 7 章 · 作用域与隔离

> 📂 本章代码：[code/ch07/](../code/ch07/) · 运行：`npm run ch07`

> 目标：理解 `extend` / `isolate` / `intercept` 三种作用域原语，
> 这是 dsh 给单个 session 提供不同能力集的底层机制。

## 7.0 回顾：Context 是 Proxy

第 3 章说过，`ctx` 是一个 Proxy：普通属性读取走服务解析器。
本章深入它的作用域能力——Cordis 的核心主张「时空可组合性」里的「空间」部分。

## 7.1 ctx.extend(meta)：子上下文，继承但不修改父级

```ts
const child = ctx.extend({ sessionId: 'session-1' })
```

- 子上下文**原型式继承**父上下文的所有属性
- `meta` 里的自有属性遮蔽继承的属性
- **父级不被修改**

用途：给某个插件树附加元数据（如 session id、工作目录），
而不污染全局。

## 7.2 ctx.isolate(name, label?)：服务级隔离

```ts
const scoped = ctx.isolate('tool')
```

这是最 powerful 的原语。在返回的子上下文下：

- 读写服务 `tool` 解析到**新作用域**，而不是父级的
- 父级的 `tool` 实现完全不受影响
- **关键**：新作用域里，在提供者出现之前，读取 `tool` 会抛错/返回 undefined，
  **不会回退到父级的 `tool`**——即使 label 相同

```ts
const scoped = ctx.isolate('tool')
scoped.get('tool')        // undefined（不回退！）
scoped.plugin(ToolService, { id: 'scoped' })
scoped.get('tool')        // tool@scoped
ctx.get('tool')           // tool@root（父级不变）
```

传同一个 `label` 给两次 `isolate()` 会合并它们的作用域。

## 7.3 为什么这很重要：per-agent 能力集

dsh 里「给一个 session 不同的能力集」就是这么实现的：

1. 为每个 agent/session 创建一个 isolate 作用域
2. 在这个作用域里提供该 session 专属的工具/文件实现
3. 其他 session 的作用域互不干扰
4. 根级的默认实现保持不变

`code/ch07/run.ts` 演示了这个模式：根级 `tool@root`，
隔离作用域里 `tool@scoped`，两者共存互不影响。

```mermaid
flowchart TB
    ROOT["根 Context<br/>tool = tool@root"]
    ROOT -->|"extend({ sessionId })"| CHILD["子上下文<br/>继承根级一切属性<br/>（可读到 tool@root）"]
    ROOT -->|"isolate('tool')"| SCOPED["隔离作用域<br/>tool 解析到自己作用域"]
    SCOPED --> S0["提供者出现前：<br/>undefined（不回退父级！）"]
    SCOPED --> S1["scoped.plugin(ToolService)<br/>→ tool@scoped"]
    ROOT -.->|"父级完全不受影响"| KEEP["tool@root 保持不变"]
```

`extend` 和 `isolate` 的本质区别：
**extend 是「继承链」（能读到父级），isolate 是「墙」（读不到父级，必须自己提供）**。

## 7.4 ctx.intercept(name, config)：服务拦截元数据

```ts
const intercepted = ctx.intercept('std:fs', { baseUrl: someUrl })
```

为某个服务添加拦截元数据，在该上下文下启动的插件会看到
合并后的元数据（注入元数据优先，然后祖先拦截）。
父级不受影响。

第 1 章里 Include 就用了这个机制：它 intercept `std:fs`，
把自己的 `baseUrl` 合并进去，让相对路径基于配置文件目录解析。

## 7.5 三者对比

| 原语 | 作用 | 典型用途 |
|---|---|---|
| `extend(meta)` | 加元数据，继承父级 | session id、上下文标记 |
| `isolate(name)` | 服务级独立作用域，不回退 | per-agent 能力集、测试沙箱 |
| `intercept(name, cfg)` | 服务拦截元数据 | Include 的 baseUrl、插件配置覆盖 |

## 7.6 运行

```sh
cd code
node --import tsx ch07/run.ts
```

预期输出：

```
root tool: tool@root
scoped before provider (no fallback): undefined
scoped tool: tool@scoped
root tool unchanged: tool@root
child sees root tool: tool@root
child meta: session-1
```

## 7.7 动手练习

1. **两个隔离作用域**：创建两个 isolate('tool') 作用域，各提供不同实现，验证互不影响
2. **label 合并**：用相同的 label 调两次 isolate，观察它们共享作用域
3. **嵌套隔离**：在 isolate 作用域里再 extend，观察继承链

## 下一章

第 8 章是转折——从「Cordis 本身」进入「对接 dsh 的真实服务」。
我们会注册一个模型可调用的工具，走真实的执行管线。