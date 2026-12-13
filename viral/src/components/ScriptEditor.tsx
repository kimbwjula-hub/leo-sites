import { BLOCKS, type BlockType, type Script } from '../lib/types'
import { uid } from '../lib/storage'

export default function ScriptEditor({ script, onChange }: { script: Script; onChange: (s: Script) => void }) {
  const edit = (b: BlockType, id: string, text: string) => onChange({ ...script, [b]: script[b].map(v => v.id === id ? { ...v, text } : v) })
  const del = (b: BlockType, id: string) => onChange({ ...script, [b]: script[b].filter(v => v.id !== id) })
  const add = (b: BlockType) => onChange({ ...script, [b]: [...script[b], { id: uid(), style: 'Meu texto', text: '' }] })
  return (
    <div className="space-y-4">
      {BLOCKS.map(b => (
        <section key={b.type} className="space-y-2">
          <div><h3 className="font-semibold">{b.label} <span className="text-xs font-normal text-zinc-400">({script[b.type].length} opções)</span></h3><p className="text-xs text-zinc-400">{b.hint}</p></div>
          {script[b.type].map((v, i) => (
            <div key={v.id} className="card p-3">
              <div className="mb-1 flex items-center justify-between"><span className="chip">{b.short}{i + 1} · {v.style}</span>{script[b.type].length > 1 && <button onClick={() => del(b.type, v.id)} className="text-xs text-rose-400">remover</button>}</div>
              <textarea value={v.text} onChange={e => edit(b.type, v.id, e.target.value)} rows={3} className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none" />
            </div>))}
          <button className="btn ghost w-full !py-2 text-sm" onClick={() => add(b.type)}>+ Adicionar {b.label.toLowerCase()}</button>
        </section>))}
    </div>
  )
}
