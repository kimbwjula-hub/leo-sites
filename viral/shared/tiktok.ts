// Utilidades para links de produto do TikTok Shop (usadas no servidor e testadas isoladamente).
import type { Product } from './catalog'

const ALLOWED = /(^|\.)tiktok\.com$/i

export function parseTikTokUrl(raw: string): URL | null {
  const m = raw.trim().match(/https?:\/\/[^\s]+/i)
  if (!m) return null
  try {
    const u = new URL(m[0])
    if (!ALLOWED.test(u.hostname) || !['https:', 'http:'].includes(u.protocol)) return null
    u.protocol = 'https:'
    return u
  } catch { return null }
}

// IDs de produto do TikTok Shop são números longos (cerca de 19 dígitos).
export function extractProductId(u: URL): string | null {
  const s = decodeURIComponent(u.pathname + '?' + u.search)
  const m = s.match(/product\/(\d{15,22})/) ?? s.match(/product_id=(\d{15,22})/)
  if (m) return m[1]
  if (/\/(video|photo|live)\//.test(u.pathname)) return null // link de vídeo, não de produto
  return s.match(/(?:^|[^\d])(\d{17,22})(?:[^\d]|$)/)?.[1] ?? null
}

const NAMED: Record<string, string> = { aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', ccedil: 'ç', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', nbsp: ' ' }
const decode = (t: string) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()

function meta(html: string, key: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i')
  const tag = html.match(re)?.[0]
  const c = tag?.match(/content=["']([^"']*)["']/i)?.[1]
  return c ? decode(c) : undefined
}

// Lê os dados públicos de compartilhamento (Open Graph / JSON-LD) da página do produto.
export function productFromPage(html: string, id: string, url: string): Partial<Product> | null {
  const out: Partial<Product> = { id: 'tt-' + id, url }
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]
  for (const m of ld) {
    try {
      const j = JSON.parse(m[1])
      const items = Array.isArray(j) ? j : [j]
      const prod = items.find((x: Record<string, unknown>) => x && x['@type'] === 'Product') as Record<string, any> | undefined
      if (prod) {
        out.name = prod.name; out.description = prod.description
        out.image = Array.isArray(prod.image) ? prod.image[0] : prod.image
        const offer = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers
        if (offer?.price) out.price = Number(offer.price)
        if (prod.aggregateRating?.ratingValue) out.rating = Number(prod.aggregateRating.ratingValue)
        if (prod.brand?.name) out.shop = prod.brand.name
      }
    } catch { /* JSON inválido: ignora */ }
  }
  out.name ??= meta(html, 'og:title') ?? html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim()
  out.description ??= meta(html, 'og:description') ?? meta(html, 'description')
  out.image ??= meta(html, 'og:image')
  const price = meta(html, 'product:price:amount') ?? meta(html, 'og:price:amount')
  if (out.price === undefined && price) out.price = Number(price.replace(',', '.'))
  if (out.name) out.name = out.name.replace(/\s*[-|]\s*TikTok( Shop)?\s*$/i, '')
  return out.name ? out : null
}

export function completeProduct(p: Partial<Product>): Product {
  return {
    id: p.id ?? 'tt-' + Date.now(), name: p.name ?? 'Produto do TikTok', category: p.category ?? '', shop: p.shop ?? '',
    price: p.price ?? 0, rating: p.rating ?? 0, sales: p.sales ?? 0, revenue: p.revenue ?? 0, weekVsMonth: p.weekVsMonth ?? 0,
    description: p.description ?? '', highlights: p.highlights ?? [], image: p.image, url: p.url,
  }
}
