// Conversão dos dados da EchoTik para o formato do app.
// ATENÇÃO: nomes de campos NÃO verificados na documentação oficial; ajuste conforme a sua conta.
import type { Product } from './catalog'

const pick = (o: Record<string, unknown>, ...keys: string[]) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k]; return undefined }
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0)

export function fromEchoTik(o: Record<string, unknown>): Product {
  const price = num(pick(o, 'avg_price', 'price', 'min_price'))
  const sales = num(pick(o, 'total_sale_cnt', 'sale_cnt', 'sales'))
  return {
    id: String(pick(o, 'product_id', 'id') ?? ''),
    name: String(pick(o, 'product_name', 'title', 'name') ?? 'Produto'),
    category: String(pick(o, 'category_name', 'category') ?? ''),
    shop: String(pick(o, 'seller_name', 'shop_name') ?? ''),
    price,
    rating: num(pick(o, 'product_rating', 'rating')),
    sales,
    revenue: num(pick(o, 'total_sale_gmv_amt', 'gmv')) || Math.round(sales * price),
    weekVsMonth: 0,
    description: String(pick(o, 'description', 'product_desc') ?? ''),
    highlights: [],
  }
}

