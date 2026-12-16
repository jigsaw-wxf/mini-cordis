import type { Context } from 'cordis'
import { mockProvider } from './llm.ts'
import type {} from './llm.ts'

export const name = 'provider-mock'
export const inject = ['llm']

export function apply(ctx: Context) {
  // 注册 mock provider：无需 API key 即可跑通整个 agent loop
  ctx.llm.registerProvider(mockProvider())
}