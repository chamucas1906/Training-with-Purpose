import { useEffect, useState } from 'react'
import { useStore, type Page } from './store'
import StudentApp from './student/StudentApp'
import { Logo, Toasts } from './components/ui'
import Dashboard from './pages/Dashboard'
import Clientes from './pages/Clientes'
import ClientePerfil from './pages/ClientePerfil'
import Avaliacoes from './pages/Avaliacoes'
import AvaliacaoFlow from './pages/AvaliacaoFlow'
import Motor from './pages/Motor'
import Execucao from './pages/Execucao'
import Evolucao from './pages/Evolucao'
import Relatorios from './pages/Relatorios'
import Definicoes from './pages/Definicoes'
import Exercicios from './pages/Exercicios'
import { initials } from './lib/utils'

const NAV: { n: string; label: string; page: Page; match: Page[] }[] = [
  { n: '01', label: 'Dashboard', page: 'dashboard', match: ['dashboard'] },
  { n: '02', label: 'Clientes', page: 'clientes', match: ['clientes', 'cliente'] },
  { n: '03', label: 'Avaliações', page: 'avaliacoes', match: ['avaliacoes', 'avaliacao', 'execucao'] },
  { n: '04', label: 'Motor de Testes', page: 'motor', match: ['motor'] },
  { n: '05', label: 'Evolução', page: 'evolucao', match: ['evolucao'] },
  { n: '06', label: 'Relatórios', page: 'relatorios', match: ['relatorios'] },
  { n: '07', label: 'Exercícios', page: 'exercicios', match: ['exercicios'] },
]

function Sidebar({ open, close }: { open: boolean; close: () => void }) {
  const { route, nav: go, settings, assessments } = useStore()
  const nav = (...a: Parameters<typeof go>) => { go(...a); close() }
  const pend = assessments.filter((a) => a.status !== 'concluida').length
  return (
    <aside className={`theme-dark w-[240px] shrink-0 h-screen overflow-y-auto fixed lg:sticky top-0 left-0 z-40 border-r hair flex flex-col ${open ? '' : 'max-lg:-translate-x-full max-lg:invisible'}`}>
      <div className="px-6 pt-7 pb-8"><button onClick={() => nav({ page: 'dashboard' })}><Logo size={30} /></button></div>
      <nav aria-label="Principal" className="flex-1 px-3">
        {NAV.map((i) => {
          const on = i.match.includes(route.page)
          return (
            <button key={i.page} aria-current={on ? 'page' : undefined} onClick={() => nav({ page: i.page })}
              className={`w-full flex items-center gap-4 px-3 py-2.5 text-left transition-colors relative group ${on ? 'text-off' : 'text-slate hover:text-off'}`}>
              {on && <span className="absolute left-0 top-2 bottom-2 w-px bg-gold" />}
              <span className={`font-mono text-[12px] ${on ? 'text-goldink' : ''}`}>{i.n}</span>
              <span className="font-display uppercase tracking-[0.06em] text-[14px]">{i.label}</span>
              {i.page === 'avaliacoes' && pend > 0 && <span className="ml-auto font-mono text-[12px] text-goldink">{pend}</span>}
            </button>
          )
        })}
      </nav>
      <div className="px-3 pb-5">
        <div className="mx-3 h-px bg-gold/50 mb-4" />
        <button onClick={() => nav({ page: 'perfil' })} className={`w-full flex items-center gap-3 px-3 py-2 text-left ${route.page === 'perfil' ? 'text-off' : 'text-slate hover:text-off'}`}>
          <span className="w-8 h-8 border border-gold/70 flex items-center justify-center font-display text-[13px] text-goldink">{initials(settings.nome)}</span>
          <span className="leading-tight">
            <span className="block text-[13px] text-off">{settings.nome}</span>
            <span className="block font-mono text-[12px] tracking-[0.1em] text-slate">{settings.handle}</span>
          </span>
        </button>
        <button onClick={() => nav({ page: 'definicoes' })} className={`w-full flex items-center gap-4 px-3 py-2 text-left ${route.page === 'definicoes' ? 'text-off' : 'text-slate hover:text-off'}`}>
          <span className="font-mono text-[12px]">[ ]</span>
          <span className="font-display uppercase tracking-[0.06em] text-[13px]">Definições</span>
        </button>
      </div>
    </aside>
  )
}

export default function App() {
  const { route, studentPreview, setStudentPreview } = useStore()
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!menu) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [menu])
  const P = {
    dashboard: Dashboard, clientes: Clientes, cliente: ClientePerfil, avaliacoes: Avaliacoes, avaliacao: AvaliacaoFlow,
    motor: Motor, execucao: Execucao, evolucao: Evolucao, relatorios: Relatorios, definicoes: Definicoes, perfil: Definicoes, exercicios: Exercicios,
  }[route.page]
  if (studentPreview) {
    const exit = () => {
      setStudentPreview(null)
      const u = new URL(window.location.href)
      u.searchParams.delete('aluno')
      window.history.replaceState(null, '', u)
    }
    return <><StudentApp clientId={studentPreview} onExit={exit} /><Toasts /></>
  }
  return (
    <div className="flex min-h-screen grain">
      <Sidebar open={menu} close={() => setMenu(false)} />
      {menu && <div className="fixed inset-0 z-30 bg-ink/50 lg:hidden" onClick={() => setMenu(false)} />}
      <div className="flex-1 min-w-0 h-screen flex flex-col">
        <header className="lg:hidden shrink-0 flex items-center gap-4 px-4 py-3 border-b hair bg-white">
          <button aria-label="Abrir menu" aria-expanded={menu} onClick={() => setMenu(true)} className="btn-line !px-3">≡</button>
          <Logo size={24} descriptor={false} />
        </header>
        <main id="main" className="flex-1 min-h-0 overflow-auto">
          <div key={route.page + (route.id ?? '')} className="fade-in px-4 md:px-10 py-6 md:py-9 max-w-[1240px]">
            <P />
          </div>
        </main>
      </div>
      <Toasts />
    </div>
  )
}
