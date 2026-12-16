import { Service, type Context } from 'cordis'

declare module 'cordis' {
  interface Context {
    tools: ToolsService
  }
  interface Events {
    'tools/result'(name: string, result: unknown): void
  }
}

export interface ToolDefinition {
  name: string
  description: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  execute: (args: any) => Promise<unknown> | unknown
}

/**
 * 一个迷你的工具注册表服务，模仿 dsh ctx.tools 的核心形态：
 * - register() 注册工具，返回 disposer（效果可逆，第 2 章）
 * - execute() 走执行管线，执行完发 tools/result 事件（第 4 章）
 */
export class ToolsService extends Service {
  private registry = new Map<string, ToolDefinition>()

  constructor(ctx: Context) {
    super(ctx, 'tools')
  }

  register(tool: ToolDefinition): () => void {
    if (this.registry.has(tool.name)) {
      throw new Error(`tool already registered: ${tool.name}`)
    }
    this.registry.set(tool.name, tool)
    // 注册是效果：卸载时自动注销
    return ctx.effect(() => () => {
      this.registry.delete(tool.name)
    })
  }

  async execute(name: string, args: unknown): Promise<unknown> {
    const tool = this.registry.get(name)
    if (!tool) {
      throw new Error(`unknown tool: ${name}`)
    }
    const result = await tool.execute(args)
    // 执行完成发事件：观察型插件（如 logger）通过它解耦地收到结果
    this.ctx.emit('tools/result', name, result)
    return result
  }

  list(): ToolDefinition[] {
    return [...this.registry.values()]
  }
}