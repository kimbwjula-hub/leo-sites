import { Header } from '../components/ui'
const items = [
  ['📚', 'Aulas e tutoriais', 'Trilhas para vender no TikTok Shop'],
  ['🗂️', 'Cofre de prompts', 'Prompts de vídeo e imagem por nicho'],
  ['📅', 'Planejador semanal', 'Ideia → Roteiro → Gravado → Publicado'],
  ['🤝', 'Indique e ganhe', 'Programa de afiliados'],
  ['👤', 'Conta e assinatura', 'Perfil, plano e cobrança'],
]
export default function More() {
  return (
    <div>
      <Header title="Mais" sub="Funções que vêm nas próximas versões." />
      <div className="space-y-2 px-4">{items.map(([i, t, d]) => (
        <div key={t} className="card flex items-center gap-3 p-3 opacity-80"><div className="text-2xl">{i}</div><div className="flex-1"><div className="text-sm font-medium">{t}</div><div className="text-xs text-zinc-400">{d}</div></div><span className="chip">em breve</span></div>))}</div>
    </div>
  )
}
