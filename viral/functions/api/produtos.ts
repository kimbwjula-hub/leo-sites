import { GET } from '../../api/produtos'
import { useEnv } from '../../shared/cf'
export const onRequestGet = async (ctx: { request: Request; env: Record<string, unknown> }) => { useEnv(ctx.env); return GET(ctx.request) }
