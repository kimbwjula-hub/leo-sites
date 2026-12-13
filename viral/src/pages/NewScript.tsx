import { useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { generatePackage, toScript } from '../lib/scriptgen'
import { saveProject, uid } from '../lib/storage'
import type { Script, ScriptPackage } from '../lib/types'
import { CATEGORIES } from '../../shared/catalog'
import { Header } from '../components/ui'
import ScriptEditor from '../components/ScriptEditor'

// Para produto que não está no catálogo: a pessoa descreve e o roteiro é gerado.
export default function NewScript() {
  const nav = useNavigate()
  const st = (useLocation().state ?? {}) as { aviso?: string; url?: string }
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [price, setPrice] = useState('')
  const [cat, setCat] = useState('')
  const [pkg, setPkg] = useState<ScriptPackage>()
  const [script, setScript] = useState<Script>()
  const [busy, setBusy] = useState(false)
  const priceNum = price ? Number(price.replace(',', '.')) || undefined : undefined

  const gen = async () => {
    setBusy(true)
    const r = await generatePackage({ name, description: desc, price: priceNum, category: cat || undefined })
    setPkg(r); setScript(toScript(r)); setBusy(false)
  }
  const save = async () => {
    if (!script || !pkg) return
    const id = uid()
    await saveProject({ id, name: name || 'Meu produto', description: desc, price: priceNum, category: cat || undefined, ideas: pkg.ideias, ideaIndex: 0, tips: pkg.dicas, source: pkg.fonte, script, takes: [], createdAt: Date.now() })
    nav('/gravar/' + id)
  }
  return (
    <div className="pb-6">
      <Header title="Meu produto" sub="Descreva o produto e o roteiro sai pronto." />
      <div className="space-y-3 px-4">
        {st.aviso && <div className="card p-3 text-sm text-amber-300">{st.aviso}{st.url && <a href={st.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-violet-300 underline">Abrir o produto no TikTok</a>}</div>}
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Nome do produto" className="card w-full px-3 py-3 text-sm outline-none" />
        <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3} placeholder="O que é, pra quem serve, diferenciais… quanto mais detalhe, melhor." className="card w-full px-3 py-3 text-sm outline-none" />
        <div className="flex gap-2">
          <input value={price} onChange={e => setPrice(e.target.value)} inputMode="decimal" placeholder="Preço" className="card w-1/3 px-3 py-3 text-sm outline-none" />
          <select value={cat} onChange={e => setCat(e.target.value)} className="card flex-1 px-3 py-3 text-sm outline-none"><option value="">Categoria</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        </div>
        <button className="btn w-full" disabled={!name.trim() || busy} onClick={gen}>{busy ? 'Criando…' : script ? '🔄 Gerar de novo' : '✨ Criar roteiro'}</button>
        {script && <ScriptEditor script={script} onChange={setScript} />}
        {script && <button className="btn w-full !py-4" onClick={save}>🎥 Começar a gravar</button>}
      </div>
    </div>
  )
}
