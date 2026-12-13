import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { deleteProject, listProjects } from '../lib/storage'
import { buildCombos } from '../lib/combos'
import type { Project } from '../lib/types'
import { Header } from '../components/ui'

export default function Projects() {
  const [list, setList] = useState<Project[]>([])
  const load = () => listProjects().then(setList)
  useEffect(() => { load() }, [])
  return (
    <div>
      <Header title="Meus roteiros" sub="Roteiros e vídeos gravados ficam salvos neste aparelho." />
      <div className="space-y-3 px-4">
        {list.length === 0 && <div className="card p-4 text-sm text-zinc-400">Nada aqui ainda. Escolha um <Link to="/" className="text-violet-400">produto</Link> para criar o primeiro.</div>}
        {list.map(p => {
          const c = (b: 'hook' | 'body' | 'cta') => p.takes.filter(t => t.block === b).length
          return (
            <div key={p.id} className="card space-y-2 p-3">
              <div className="font-medium">{p.name}</div>
              <div className="flex gap-2 text-xs text-zinc-400"><span className="chip">Ganchos {c('hook')}</span><span className="chip">Corpos {c('body')}</span><span className="chip">Chamadas {c('cta')}</span></div>
              <div className="text-xs text-zinc-400">{buildCombos(p).length} vídeos possíveis</div>
              <div className="flex gap-2">
                <Link to={'/gravar/' + p.id} className="btn ghost flex-1">🎥 Gravar</Link>
                <Link to={'/multiplicar/' + p.id} className="btn flex-1">✨ Multiplicar</Link>
                <button className="btn ghost" onClick={async () => { if (confirm('Apagar este projeto e os vídeos gravados?')) { await deleteProject(p.id); load() } }}>🗑</button>
              </div>
            </div>)
        })}
      </div>
    </div>
  )
}
