import type { Context } from 'cordis'
import { AgentService } from './agent.ts'

export const name = 'agent-provider'

export function apply(ctx: Context) {
  ctx.plugin(AgentService)
}