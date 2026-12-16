import type { Context } from 'cordis'
import { SessionService } from './session.ts'

export const name = 'session-provider'

export function apply(ctx: Context) {
  ctx.plugin(SessionService)
}