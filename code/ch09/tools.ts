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
  /** 暴露给模型的参数 JSON Schema（简化为对象，只用于 mock 演示） */
  parameters?: Record<string, unknown>
}

/**
 * 与第 8 章相同的工具注册表，增加 list() 供 LLM 适配器读取
 * （模型需要知道有哪些工具可调用——这是 agent loop 的「工具清单」环节）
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
    return ctx.effect(() => () => {
      this.registry.delete(tool.name)
    })
  }

  async execute(name: string, args: unknown): Promise<unknown> {
    const tool = this.registry.get(name)
    if (!tool) throw new Error(`unknown tool: ${name}`)
    const result = await tool.execute(args)
    this.ctx.emit('tools/result', name, result)
    return result
  }

  list(): ToolDefinition[] {
    return [...this.registry.values()]
  }
}