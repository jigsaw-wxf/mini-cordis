# 第 6 章 · 组合与热重载

> 📂 本章代码：[code/ch06/](../code/ch06/) · 运行：`npm run ch06`（watch 模式，Ctrl+C 退出）

> 目标：把 `cordis.yml` 当成插件树，理解 watch 模式的热重载，学会诊断不加载的插件。

## 6.1 配置文件即插件树

`cordis.yml` 不是「配置文件」，它就是应用本身——一棵插件树。
每个条目是一个声明（spec），Include 把它 realize 成运行时的 Group/Fiber。

```yaml
- id: counter          # 条目唯一标识（必填）
  name: './counter.ts' # 模块说明符（相对路径或包名）
  config: { ... }      # 可选：传给插件的配置（第 5 章）
  disabled: false      # 可选：是否禁用
  inject: [...]        # 可选：覆盖默认依赖
```

dsh 的 profile 就是这个文件的分层叠加：bundle 层 → profile 层 → 用户 patch 层。

```mermaid
flowchart TB
    YML["cordis.yml<br/>声明式插件树"] -->|"Include realize"| ROOT["根 Context"]
    ROOT --> G1["Group / Fiber: counter"]
    ROOT --> G2["Group / Fiber: 其他插件"]
    G1 --> C1["config: { interval }"]
    G1 --> I1["inject: [...]"]
    subgraph Profile["dsh 的 profile 分层叠加"]
        direction LR
        B["bundle 层"] --> P["profile 层"] --> U["用户 patch 层"]
    end
```

## 6.2 watch 模式：配置变更即时生效

Include 的 `watch: true` 让配置文件变化自动触发卸载/挂载。
见 `code/ch06/`：

```ts
ctx.plugin(Include, {
  path: path.join(dir, 'cordis.yml'),
  watch: true,   // 监听文件变化
})
```

运行后，修改 `cordis.yml` 加一行 `disabled: true`：

```yaml
- id: counter
  name: './counter.ts'
  disabled: true    # ← 加上这行
```

观察输出：

```
[counter] mounted
[counter] tick 1
[counter] tick 2
[counter] tick 3
[counter] tick 4
--- modifying cordis.yml: disable counter ---
[counter] unmounting, final count = 4    ← disposer 执行了！
--- modifying cordis.yml: re-enable counter ---
[counter] mounted                        ← 重新挂载，计数从 0 开始
[counter] tick 1
...
```

**这就是第 2 章「注册即可逆效果」的实战价值**：
配置变更 → 旧 Fiber 卸载（所有效果回滚）→ 新 Fiber 挂载。不留残迹。

```mermaid
sequenceDiagram
    participant U as 你（编辑 cordis.yml）
    participant W as Include（watch）
    participant F as 旧 Fiber
    participant N as 新 Fiber
    U->>W: 保存文件
    W->>W: 对比新旧声明树
    W->>F: 差异部分：dispose()
    F->>F: 逆序回滚所有效果<br/>（disposer 执行，打印 final count）
    F-->>W: DISPOSED（零残迹）
    W->>N: 挂载新声明
    N->>N: apply(ctx, 新 config)
    Note over N: 全新状态，计数从 0 开始
```

## 6.3 为什么热重载能工作

回顾一下链条：

1. 每个插件 = 一个 Fiber
2. Fiber 的所有注册（effect、监听器、服务）都归属于它
3. 卸载 Fiber = 逆序执行所有 disposer = 回到挂载前
4. Include watch 到文件变化 → 对比新旧声明树 → 差异部分卸载/挂载

dsh 的 Plugin Manager 安装/卸载/更新插件能做到失败自动恢复，
靠的是同一套机制 + profile 文件的原子写入。

## 6.4 诊断不加载的插件

如果某个插件「好像没加载」，按这个顺序排查：

1. **拼写**：`cordis.yml` 里的 `name` 路径写错（`./helo.ts`）
   ——模块解析失败通过 logger 报告，不崩溃，容易被忽略
2. **fiber 状态**：`ctx.plugin()` 返回的 fiber，检查 `state` 和 `_failure`
   ```ts
   const f = ctx.plugin(MyPlugin)
   console.log(f.state, f._failure?.error)
   // 0=PENDING 1=LOADING 2=ACTIVE 3=FAILED 4=DISPOSED
   ```
3. **PENDING 卡住**：`inject` 声明的服务永远没就绪
   ——检查提供者是否真的挂载了（第 3 章）
4. **配置校验失败**：fiber FAILED + `invalid config` 错误（第 5 章）

## 6.5 运行

```sh
cd code
node --import tsx ch06/run.ts
```

保持运行，手动编辑 `ch06/cordis.yml` 体验热重载。

## 6.6 动手练习

1. **加第二个插件**：在 yml 里加一个插件条目，观察两个插件独立挂载/卸载
2. **改配置触发更新**：给 counter 加一个 `config: { interval: 500 }`，
   改它，观察插件是否 reload（提示：config 变化可能触发 reload 而非纯卸载挂载）
3. **制造 PENDING**：写一个 `inject: ['never-exists']` 的插件，观察它永远不执行

## 下一章

第 7 章讲「作用域与隔离」——`extend` / `isolate` 如何创建子作用域，
这是 dsh 给单个 session 提供不同能力集的底层机制。