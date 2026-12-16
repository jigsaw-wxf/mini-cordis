import { Service, type Context } from 'cordis'
import type { LLMMessage } from './llm.ts'
import type { SessionRecord } from './session.ts'
import type {} from './llm.ts'
import type {} from './session.ts'
import type {} from './tools.ts'

declare module 'cordis' {
  interface Context {
    agent: AgentService
  }
  interface Events {
    /** 每个 Step 开始时触发 */
    'agent/step'(index: number): void
    /** 每个 Step 结束时触发 */
    'agent/step-done'(index: number, response: string | null): void
    /** 整个 Turn 结束时触发 */
    'agent/turn-done'(turn: number): void
  }
}

/**
 * Agent 循环服务——mini-dsh 的心脏。
 *
 * Turn/Step 模型（dsh 的核心概念）：
 *  - Step = 一次模型请求 + 它触发的工具调用
 *  - Turn = 零或多个 Step，直到模型不再调用工具为止
 *
 * 依赖注入顺序：agent 依赖 llm、tools、session 三个服务，
 * 任何一个 Provider 被替换，agent 行为随之改变（Capability Seam）。
 */
export class AgentService extends Service {
  private maxSteps = 10 // 防止死循环

  // 关键：服务内部访问的其他服务必须声明在 inject 里，
  // 否则运行时报 "cannot get property without inject"
  static inject = ['llm', 'tools', 'session']

  constructor(ctx: Context) {
    super(ctx, 'agent')
  }

  /**
   * 执行一个 Turn：反复「请求模型 → 执行工具 → 把结果喂回模型」，
   * 直到模型返回纯文本（不再调工具）或达到 maxSteps。
   */
  async runTurn(userInput: string, turnNumber = 1): Promise<string> {
    this.ctx.session.append({ role: 'user', content: userInput })

    for (let step = 0; step < this.maxSteps; step++) {
      this.ctx.emit('agent/step', step)

      // 组装请求：历史消息 + 工具清单
      const messages: LLMMessage[] = this.ctx.session.history().map((r) => ({
        role: r.role,
        content: r.content,
        toolName: r.toolName,
      }))
      const tools = this.ctx.tools.list().map((t) => ({
        name: t.name,
        description: t.description,
      }))

      const response = await this.ctx.llm.complete({ messages, tools })

      // 情况 A：模型直接回复文本 → Turn 结束
      if (response.content !== null) {
        this.ctx.session.append({ role: 'assistant', content: response.content })
        this.ctx.emit('agent/step-done', step, response.content)
        this.ctx.emit('agent/turn-done', turnNumber)
        return response.content
      }

      // 情况 B：模型要调工具 → 执行工具，结果作为 tool 消息回到历史
      if (response.toolCall) {
        const { name, args } = response.toolCall
        this.ctx.emit('agent/step-done', step, null)
        const result = await this.ctx.tools.execute(name, args)
        this.ctx.session.append({
          role: 'tool',
          content: JSON.stringify(result),
          toolName: name,
        })
        // 继续下一个 Step：把工具结果喂回模型
      }
    }

    this.ctx.emit('agent/turn-done', turnNumber)
    return '(max steps reached)'
  }
}