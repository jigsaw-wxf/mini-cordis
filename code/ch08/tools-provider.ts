import type { Context } from 'cordis'
import { ToolsService } from './tools.ts'

export const name = 'tools-provider'

export function apply(ctx: Context) {
  ctx.plugin(ToolsService)
}