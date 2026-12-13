// Função de servidor (Vercel): catálogo de produtos do TikTok Shop.
// Sem credenciais da EchoTik, devolve o catálogo de EXEMPLO.
//
// Para dados reais, configure na hospedagem:
//   ECHOTIK_USERNAME, ECHOTIK_PASSWORD   (credenciais da sua conta de API EchoTik)
//   ECHOTIK_PRODUCT_LIST_URL             (opcional; endereço da lista de produtos)
// ATENÇÃO: o endereço, os parâmetros e os nomes dos campos abaixo NÃO foram verificados
// na documentação da EchoTik. Confira na documentação da sua conta e ajuste `params` e `fromEchoTik`.
import { demoProducts, filterProducts } from '../shared/catalog'
import { fromEchoTik } from '../shared/echotik'

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const q = url.searchParams.get('q') ?? ''
  const categoria = url.searchParams.get('categoria') ?? ''
  const ordem = url.searchParams.get('ordem') === 'decolando' ? 'decolando' : 'vendas'
  const pagina = Math.max(1, Number(url.searchParams.get('pagina')) || 1)

  const user = process.env.ECHOTIK_USERNAME, pass = process.env.ECHOTIK_PASSWORD
  if (!user || !pass) return Response.json({ demo: true, produtos: filterProducts(demoProducts, q, categoria, ordem) })

  const endpoint = process.env.ECHOTIK_PRODUCT_LIST_URL ?? 'https://open.echotik.live/api/v3/echotik/product/list'
  const params = new URLSearchParams({ region: 'BR', page_num: String(pagina), page_size: '30' })
  if (q) params.set('keyword', q)
  try {
    const r = await fetch(`${endpoint}?${params}`, { headers: { Authorization: 'Basic ' + btoa(`${user}:${pass}`) } })
    if (!r.ok) return Response.json({ error: 'fornecedor', status: r.status }, { status: 502 })
    const body = (await r.json()) as { data?: unknown }
    const raw = Array.isArray(body.data) ? body.data : Array.isArray((body.data as { list?: unknown })?.list) ? (body.data as { list: unknown[] }).list : []
    const produtos = filterProducts((raw as Record<string, unknown>[]).map(fromEchoTik), '', categoria, ordem)
    return Response.json({ demo: false, produtos })
  } catch {
    return Response.json({ error: 'fornecedor_indisponivel' }, { status: 502 })
  }
}
