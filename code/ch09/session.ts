import { Service, type Context } from 'cordis'
import type { LLMMessage } from './llm.ts'

declare module 'cordis' {
  interface Context {
    session: SessionService
  }
  interface Events {
    /** 每条消息落盘前触发（可脱敏、可过滤） */
    'session/message'(message: LLMMessage): LLMMessage
  }
}

export interface SessionRecord {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolName?: string
}

/**
 * 会话服务——对应 dsh 的 Session Log（单一事实源）。
 * dsh 的原则是 "Model-visible means logged"：模型看到什么，日志里就有什么。
 * 这里用一个内存数组模拟 JSONL 持久化，append() 时发事件，
 * 观察型插件可以据此做持久化/审计。
 */
export class SessionService extends Service {
  private log: SessionRecord[] = []

  constructor(ctx: Context) {
    super(ctx, 'session')
  }

  append(message: SessionRecord): void {
    // waterfall：落盘前给中间件一次修改机会（脱敏插件在这里过滤敏感词）
    // 注意 cordis 4.x 签名：最后一个参数是 next()，监听器必须调 next() 才继续
    const finalMsg = this.ctx.waterfall('session/message', message, () => message)
    this.log.push(finalMsg)
  }

  history(): SessionRecord[] {
    return this.log
  }

  clear(): void {
    this.log = []
  }
}