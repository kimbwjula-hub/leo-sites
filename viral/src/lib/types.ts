import type { Idea } from '../../shared/catalog'
export type { Idea, Product, ScriptPackage, Line } from '../../shared/catalog'

export type BlockType = 'hook' | 'body' | 'cta'
export const BLOCKS: { type: BlockType; label: string; short: string; hint: string }[] = [
  { type: 'hook', label: 'Gancho', short: 'G', hint: 'Os 3 primeiros segundos. Prende a atenção.' },
  { type: 'body', label: 'Corpo', short: 'C', hint: 'Mostra o produto e a prova.' },
  { type: 'cta', label: 'Chamada', short: 'F', hint: 'Fecha e manda a pessoa comprar.' },
]

export interface Variant { id: string; style: string; text: string }
export interface Script { hook: Variant[]; body: Variant[]; cta: Variant[] }
export interface Take { id: string; block: BlockType; variantId: string; mime: string; seconds: number; createdAt: number }
export interface Project {
  id: string
  name: string
  description: string
  price?: number
  category?: string
  productId?: string
  ideas?: Idea[]
  ideaIndex?: number
  tips?: string[]
  source?: 'ia' | 'modelo'
  script: Script
  takes: Take[]
  createdAt: number
}
