import type { ReactNode } from 'react'
import type { ApiErro } from '../api/tipos'

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div className="carregando" role="status">
      <span className="spinner" aria-hidden="true" /> {texto}
    </div>
  )
}

export function Alerta({ erro, aoFechar }: { erro: ApiErro; aoFechar?: () => void }) {
  return (
    <div className="alerta" role="alert">
      <div>
        <strong>{erro.titulo}</strong>
        <p>{erro.message}</p>
        {erro.campos && (
          <ul>
            {Object.entries(erro.campos).map(([campo, msg]) => <li key={campo}><code>{campo}</code>: {msg}</li>)}
          </ul>
        )}
      </div>
      {aoFechar && <button type="button" className="alerta-fechar" onClick={aoFechar} aria-label="Fechar aviso">×</button>}
    </div>
  )
}

export function Cabecalho({ titulo, subtitulo, acoes }: { titulo: string; subtitulo?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="cabecalho">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p className="subtitulo">{subtitulo}</p>}
      </div>
      {acoes && <div className="cabecalho-acoes">{acoes}</div>}
    </header>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>
}

/** Cartão de gráfico com título, legenda opcional e tabela de dados para acessibilidade. */
export function CartaoGrafico({ titulo, descricao, legenda, tabela, children }: {
  titulo: string
  descricao?: string
  legenda?: ReactNode
  tabela?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="cartao cartao-grafico" aria-label={titulo}>
      <div className="cartao-grafico-topo">
        <div>
          <h2>{titulo}</h2>
          {descricao && <p className="ajuda">{descricao}</p>}
        </div>
        {legenda}
      </div>
      {children}
      {tabela && (
        <details className="tabela-dados">
          <summary>Ver dados em tabela</summary>
          {tabela}
        </details>
      )}
    </section>
  )
}
