// Tipos espelhando os esquemas Pydantic da API (backend/app/esquemas.py).

export type Tipo = 'RECEITA' | 'DESPESA'
export type Periodo = 'semana' | 'mes'

export interface Categoria {
  id: number
  nome: string
  tipo: Tipo
  orcamento_mensal: number | null
}

export interface CategoriaEntrada {
  nome: string
  tipo: Tipo
  orcamento_mensal: number | null
}

export interface Transacao {
  id: number
  descricao: string
  valor: number
  data: string // AAAA-MM-DD
  categoria_id: number
  tipo: Tipo
}

export interface TransacaoEntrada {
  descricao: string
  valor: number
  data: string
  categoria_id: number
}

export interface FiltroTransacoes {
  inicio?: string
  fim?: string
  tipo?: Tipo
  categoria_id?: number
  busca?: string
}

export interface Totais {
  receitas: number
  despesas: number
  saldo: number
  taxa_poupanca: number | null
}

export interface PontoDiario {
  data: string
  receitas: number
  despesas: number
}

export interface GastoCategoria {
  categoria_id: number
  nome: string
  total: number
  orcamento: number | null
  percentual_do_total: number
}

export interface Dashboard {
  periodo: Periodo
  inicio: string
  fim: string
  inicio_anterior: string
  fim_anterior: string
  totais: Totais
  totais_anterior: Totais
  serie: PontoDiario[]
  despesas_acumuladas: number[]
  despesas_acumuladas_anterior: number[]
  por_categoria: GastoCategoria[]
  maiores_despesas: Transacao[]
}

export interface ResumoMes {
  inicio: string
  receitas: number
  despesas: number
  saldo: number
}

export class ApiErro extends Error {
  readonly status: number
  readonly titulo: string
  readonly campos?: Record<string, string>

  constructor(dados: { status: number; title?: string; detail?: string; campos?: Record<string, string> }) {
    super(dados.detail ?? dados.title ?? 'Erro inesperado')
    this.name = 'ApiErro'
    this.status = dados.status
    this.titulo = dados.title ?? 'Erro'
    this.campos = dados.campos
  }
}

/** Contrato usado pelas telas. Implementações: HTTP (FastAPI) e demonstração. */
export interface Api {
  listarCategorias(): Promise<Categoria[]>
  criarCategoria(dados: CategoriaEntrada): Promise<Categoria>
  atualizarCategoria(id: number, dados: { nome: string; orcamento_mensal: number | null }): Promise<Categoria>
  excluirCategoria(id: number): Promise<void>
  listarTransacoes(filtro?: FiltroTransacoes): Promise<Transacao[]>
  criarTransacao(dados: TransacaoEntrada): Promise<Transacao>
  atualizarTransacao(id: number, dados: TransacaoEntrada): Promise<Transacao>
  excluirTransacao(id: number): Promise<void>
  dashboard(periodo: Periodo, referencia: string): Promise<Dashboard>
  resumoMensal(referencia: string, meses?: number): Promise<ResumoMes[]>
}
