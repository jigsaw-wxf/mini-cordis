import { Service, type Context } from 'cordis'

declare module 'cordis' {
  interface Context {
    llm: LLMService
  }
  interface Events {
    /** 每次模型响应回来后触发（观察型） */
    'llm/response'(response: LLMResponse): void
  }
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  /** tool 消息对应的工具名（简化版，真实 dsh 用 tool_call_id） */
  toolName?: string
}

export interface LLMRequest {
  messages: LLMMessage[]
  /** 可用工具清单（模型据此决定调用哪个工具） */
  tools: Array<{ name: string; description: string }>
}

export interface LLMResponse {
  /** 纯文本回复；若模型要调工具则为 null */
  content: string | null
  /** 模型发起的工具调用 */
  toolCall?: { name: string; args: Record<string, unknown> }
}

/**
 * LLM 适配器服务——dsh 的 Capability Seam 设计：
 * Service Definition（本文件）只定义契约；
 * MockLLM / 真实 DeepSeek API 都是可替换的 Provider（第 9 章文档详述）。
 *
 * 响应通过事件广播（llm/response），方便插入「日志、计费」等观察型插件。
 * 若要做「重试、改写请求」这类中间件，参考第 4 章 waterfall 模式自行扩展。
 */
export class LLMService extends Service {
  /** 当前激活的 provider，由插件通过 registerProvider() 注册 */
  private provider: ((req: LLMRequest) => Promise<LLMResponse>) | null = null

  constructor(ctx: Context) {
    super(ctx, 'llm')
  }

  registerProvider(provider: (req: LLMRequest) => Promise<LLMResponse>): () => void {
    if (this.provider) throw new Error('provider already registered')
    this.provider = provider
    // 效果可逆：provider 插件卸载后，llm 服务回到「无 provider」状态
    return ctx.effect(() => () => {
      if (this.provider === provider) this.provider = null
    })
  }

  async complete(req: LLMRequest): Promise<LLMResponse> {
    if (!this.provider) throw new Error('no LLM provider registered')
    // 注意：cordis 4.x 的 emit 是同步广播（第 4 章），
    // 中间件插件若需要「修改请求」，应使用可修改引用的模式；
    // 这里直接传原始请求给 provider，响应通过事件广播。
    const res = await this.provider(req)
    this.ctx.emit('llm/response', res)
    return res
  }
}

/**
 * Mock Provider：不调真实 API，用「显式工具名」约定模拟一个会调工具的模型。
 *
 * 约定（不靠正则猜测，工具改名也不会坏）：
 *  - 消息以 `tool:<工具名>` 开头 → 调用该工具，其余文本作为参数
 *    例：`tool:greet Cordis` → 调 greet，参数 name = "Cordis"
 *  - 其他消息 → 直接回复文本（echo）
 *
 * 真实模型靠工具清单（req.tools）和 function calling 决定调什么，
 * 这里只是用最小规则复现这个决策过程，无需 API key 即可跑通 agent loop。
 */
export function mockProvider(): (req: LLMRequest) => Promise<LLMResponse> {
  return async (req: LLMRequest) => {
    const last = req.messages.at(-1)
    const text = last?.content ?? ''

    // 显式约定：以 tool:<name> 开头就调用对应工具
    const call = text.match(/^tool:(\w+)\s*(.*)$/)
    if (call) {
      const [, toolName, rest] = call
      // 只有当模型请求的工具真的存在时才调用，否则回退为文本
      const known = req.tools.some((t) => t.name === toolName)
      if (known) {
        return {
          content: null,
          toolCall: { name: toolName, args: { name: rest || 'Cordis' } },
        }
      }
    }

    return { content: `echo: ${text}` }
  }
}