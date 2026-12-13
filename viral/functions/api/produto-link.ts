import { POST } from '../../api/produto-link'
import { useEnv } from '../../shared/cf'
export const onRequestPost = async (ctx: { request: Request; env: Record<string, unknown> }) => { useEnv(ctx.env); return POST(ctx.request) }
