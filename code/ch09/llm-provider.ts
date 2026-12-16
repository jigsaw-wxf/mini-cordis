import type { Context } from 'cordis'
import { LLMService } from './llm.ts'

export const name = 'llm-provider'

export function apply(ctx: Context) {
  ctx.plugin(LLMService)
}