// Função de servidor (Vercel): recebe o link de um produto do TikTok e devolve as informações dele.
// Ordem: 1) fornecedor de dados (EchoTik), se configurado; 2) dados públicos de compartilhamento da página;
// 3) só o ID, para a pessoa completar.
// Só acessa endereços *.tiktok.com (e o fornecedor configurado).
import { parseTikTokUrl, extractProductId, productFromPage, completeProduct } from '../shared/tiktok'
import { fromEchoTik } from '../shared/echotik'

const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'

async function resolveShortLink(u: URL): Promise<URL> {
  let cur = u
  for (let i = 0; i < 4; i++) {
    const r = await fetch(cur, { redirect: 'manual', headers: { 'user-agent': UA } })
    const loc = r.headers.get('location')
    if (!loc || r.status < 300 || r.status >= 400) return cur
    const next = parseTikTokUrl(new URL(loc, cur).toString())
    if (!next) return cur // redirecionou para fora do TikTok: para aqui
    cur = next
  }
  return cur
}

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { url?: string } | null
  const start = body?.url ? parseTikTokUrl(body.url) : null
  if (!start) return Response.json({ error: 'link_invalido' }, { status: 400 })

  let url = start, id = extractProductId(start)
  if (!id) { try { url = await resolveShortLink(start); id = extractProductId(url) } catch { /* rede */ } }
  if (!id) return Response.json({ error: 'sem_id_de_produto' }, { status: 422 })

  // 1) Fornecedor (endereço NÃO verificado; confira na documentação da sua conta EchoTik).
  const user = process.env.ECHOTIK_USERNAME, pass = process.env.ECHOTIK_PASSWORD
  if (user && pass) {
    try {
      const endpoint = process.env.ECHOTIK_PRODUCT_DETAIL_URL ?? 'https://open.echotik.live/api/v3/echotik/product/detail'
      const r = await fetch(`${endpoint}?${new URLSearchParams({ product_id: id, region: 'BR' })}`, { headers: { Authorization: 'Basic ' + btoa(`${user}:${pass}`) } })
      if (r.ok) {
        const j = (await r.json()) as { data?: unknown }
        const d = (Array.isArray(j.data) ? j.data[0] : j.data) as Record<string, unknown> | undefined
        if (d && Object.keys(d).length) return Response.json({ origem: 'fornecedor', produto: { ...fromEchoTik(d), id: 'tt-' + id, url: url.toString() } })
      }
    } catch { /* tenta a página */ }
  }

  // 2) Dados públicos de compartilhamento da página do produto.
  try {
    const r = await fetch(`https://www.tiktok.com/view/product/${id}`, { headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9' } })
    if (r.ok) {
      const p = productFromPage(await r.text(), id, url.toString())
      if (p) return Response.json({ origem: 'pagina', produto: completeProduct(p) })
    }
  } catch { /* sem acesso */ }

  // 3) Só o ID.
  return Response.json({ origem: 'so_id', produto: completeProduct({ id: 'tt-' + id, url: url.toString() }) })
}
