import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Catalog from './pages/Catalog'
import ProductScript from './pages/ProductScript'
import NewScript from './pages/NewScript'
import Projects from './pages/Projects'
import Record from './pages/Record'
import Multiply from './pages/Multiply'
import More from './pages/More'

const tabs = [
  { to: '/', label: 'Produtos', icon: '🛍️' },
  { to: '/projetos', label: 'Meus roteiros', icon: '🎬' },
  { to: '/mais', label: 'Mais', icon: '☰' },
]

export default function App() {
  const fullscreen = useLocation().pathname.startsWith('/gravar/')
  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <main className={`${fullscreen ? '' : 'pb'} flex-1 overflow-y-auto`}>
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/produto/:id" element={<ProductScript />} />
          <Route path="/roteiro" element={<NewScript />} />
          <Route path="/projetos" element={<Projects />} />
          <Route path="/gravar/:id" element={<Record />} />
          <Route path="/multiplicar/:id" element={<Multiply />} />
          <Route path="/mais" element={<More />} />
        </Routes>
      </main>
      {!fullscreen && <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-md border-t border-[#23232f] bg-[#0f0f16]/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {tabs.map(t => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-violet-400' : 'text-zinc-400'}`}>
            <span className="text-lg leading-none">{t.icon}</span>{t.label}
          </NavLink>
        ))}
      </nav>}
    </div>
  )
}
