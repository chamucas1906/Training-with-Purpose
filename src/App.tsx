import { useStore, type Page } from './store'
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

function Sidebar() {
  const { route, nav, settings, assessments } = useStore()
  const pend = assessments.filter((a) => a.status !== 'concluida').length
  return (
    <aside className="theme-dark w-[240px] shrink-0 h-screen sticky top-0 border-r hair flex flex-col">
      <div className="px-6 pt-7 pb-8"><button onClick={() => nav({ page: 'dashboard' })}><Logo size={30} /></button></div>
      <nav className="flex-1 px-3">
        {NAV.map((i) => {
          const on = i.match.includes(route.page)
          return (
            <button key={i.page} onClick={() => nav({ page: i.page })}
              className={`w-full flex items-center gap-4 px-3 py-2.5 text-left transition-colors relative group ${on ? 'text-off' : 'text-slate hover:text-off'}`}>
              {on && <span className="absolute left-0 top-2 bottom-2 w-px bg-gold" />}
              <span className={`font-mono text-[11.5px] ${on ? 'text-goldink' : ''}`}>{i.n}</span>
              <span className="font-display uppercase tracking-[0.06em] text-[14px]">{i.label}</span>
              {i.page === 'avaliacoes' && pend > 0 && <span className="ml-auto font-mono text-[11px] text-goldink">{pend}</span>}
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
            <span className="block font-mono text-[11px] tracking-[0.1em] text-slate">{settings.handle}</span>
          </span>
        </button>
        <button onClick={() => nav({ page: 'definicoes' })} className={`w-full flex items-center gap-4 px-3 py-2 text-left ${route.page === 'definicoes' ? 'text-off' : 'text-slate hover:text-off'}`}>
          <span className="font-mono text-[11.5px]">[ ]</span>
          <span className="font-display uppercase tracking-[0.06em] text-[13px]">Definições</span>
        </button>
      </div>
    </aside>
  )
}

export default function App() {
  const { route } = useStore()
  const P = {
    dashboard: Dashboard, clientes: Clientes, cliente: ClientePerfil, avaliacoes: Avaliacoes, avaliacao: AvaliacaoFlow,
    motor: Motor, execucao: Execucao, evolucao: Evolucao, relatorios: Relatorios, definicoes: Definicoes, perfil: Definicoes, exercicios: Exercicios,
  }[route.page]
  return (
    <div className="flex min-h-screen grain">
      <Sidebar />
      <main id="main" className="flex-1 min-w-0 h-screen overflow-y-auto">
        <div key={route.page + (route.id ?? '')} className="fade-in px-10 py-9 max-w-[1240px]">
          <P />
        </div>
      </main>
      <Toasts />
    </div>
  )
}
