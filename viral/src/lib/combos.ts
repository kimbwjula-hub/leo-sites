import type { Project, Take, BlockType } from './types'

export interface Combo { key: string; hook: Take; body: Take; cta: Take; label: string }

export function takesByBlock(p: Project, b: BlockType) { return p.takes.filter(t => t.block === b) }

const idx = (p: Project, t: Take) => {
  const list = p.script[t.block]
  return Math.max(0, list.findIndex(v => v.id === t.variantId)) + 1
}

// Todas as combinações de gancho × corpo × chamada gravados.
export function buildCombos(p: Project): Combo[] {
  const H = takesByBlock(p, 'hook'), B = takesByBlock(p, 'body'), C = takesByBlock(p, 'cta')
  const out: Combo[] = []
  for (const h of H) for (const b of B) for (const c of C)
    out.push({ key: `${h.id}-${b.id}-${c.id}`, hook: h, body: b, cta: c, label: `G${idx(p, h)} · C${idx(p, b)} · F${idx(p, c)}` })
  return out
}
