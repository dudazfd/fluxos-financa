import { lazy, Suspense, useSyncExternalStore } from 'react'
import { HashRouter, NavLink, Outlet, Route, Routes } from 'react-router'
import { MODO_DEMO } from './api'
import { assinarDados, origemDados } from './api/demo'
import { Categorias } from './paginas/Categorias'
import { MeusDados } from './paginas/MeusDados'
import { Transacoes } from './paginas/Transacoes'
import { Carregando } from './componentes/comuns'

// O painel (e a biblioteca de gráficos) só é baixado quando a tela abre.
const Painel = lazy(() => import('./paginas/Painel'))

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="8" fill="#8B5CF6" />
      <path d="M8 21 L13 15 L17 18 L24 10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="10" r="2" fill="#fff" />
    </svg>
  )
}

function Layout() {
  const origem = useSyncExternalStore(assinarDados, origemDados)
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca"><Logo /><span>Fluxo</span></div>
        <nav aria-label="Navegação principal">
          <NavLink to="/" end className="nav-link">Painel</NavLink>
          <NavLink to="/transacoes" className="nav-link">Transações</NavLink>
          <NavLink to="/categorias" className="nav-link">Categorias</NavLink>
          {MODO_DEMO && <NavLink to="/meus-dados" className="nav-link">Meus dados</NavLink>}
        </nav>
        {MODO_DEMO && (
          <div className="demo-aviso">
            <span className="selo">{origem === 'ficticio' ? 'Dados fictícios' : 'Salvo neste navegador'}</span>
            <p>{origem === 'ficticio'
              ? 'Explore à vontade. Para usar com as suas finanças, vá em Meus dados.'
              : 'Exporte um backup de vez em quando em Meus dados.'}</p>
          </div>
        )}
      </aside>
      <main className="conteudo"><Suspense fallback={<Carregando />}><Outlet /></Suspense></main>
    </div>
  )
}

export function Rotas() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Painel />} />
        <Route path="transacoes" element={<Transacoes />} />
        <Route path="categorias" element={<Categorias />} />
        {MODO_DEMO && <Route path="meus-dados" element={<MeusDados />} />}
        <Route path="*" element={<p>Página não encontrada.</p>} />
      </Route>
    </Routes>
  )
}

// HashRouter: funciona em hospedagem estática (GitHub Pages) sem configurar o servidor.
export default function App() {
  return <HashRouter><Rotas /></HashRouter>
}
