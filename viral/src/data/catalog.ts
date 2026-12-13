import { demoProducts, filterProducts, type Product } from '../../shared/catalog'
export type { Product }

const SAVED = 'produtos-colados:v1'
let cache: Product[] = (() => { try { return JSON.parse(localStorage.getItem(SAVED) ?? '[]') as Product[] } catch { return [] } })()

// Guarda um produto que veio de link, para a tela do produto encontrar depois.
export function remember(p: Product) {
  cache = [p, ...cache.filter(c => c.id !== p.id)]
  const pasted = cache.filter(c => c.id.startsWith('tt-')).slice(0, 50)
  localStorage.setItem(SAVED, JSON.stringify(pasted))
}

export type LinkResult = { origem: 'fornecedor' | 'pagina' | 'so_id'; produto: Product } | { error: string }
export async function productFromLink(url: string): Promise<LinkResult> {
  try {
    const r = await fetch('/api/produto-link', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) })
    if ((r.headers.get('content-type') ?? '').includes('json')) return await r.json() as LinkResult
    return { error: 'sem_servidor' }
  } catch { return { error: 'sem_conexao' } }
}
export interface Result { demo: boolean; produtos: Product[] }

// Usa a função de servidor /api/produtos; se ela não existir (ex.: rodando local), usa o catálogo de exemplo.
export async function searchProducts(q = '', categoria = '', ordem: 'vendas' | 'decolando' = 'vendas'): Promise<Result> {
  try {
    const r = await fetch(`/api/produtos?${new URLSearchParams({ q, categoria, ordem })}`)
    const ct = r.headers.get('content-type') ?? ''
    if (r.ok && ct.includes('json')) {
      const body = (await r.json()) as Result
      cache = [...body.produtos, ...cache.filter(c => !body.produtos.some(p => p.id === c.id))]
      return body
    }
  } catch { /* sem servidor */ }
  return { demo: true, produtos: filterProducts(demoProducts, q, categoria, ordem) }
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return cache.find(p => p.id === id) ?? demoProducts.find(p => p.id === id) ?? (await searchProducts(id)).produtos.find(p => p.id === id)
}

export const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + 'K' : String(n)
export const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',')
export const EMOJI: Record<string, string> = { Beleza: '💄', Casa: '🏠', Cozinha: '🍳', Moda: '👕', Eletrônicos: '📱', Saúde: '💆', Pet: '🐶', Infantil: '🧸' }
