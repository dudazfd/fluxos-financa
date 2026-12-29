import { montarDashboard, resumoMensal } from '../dominio/agregacao'
import { dias, hoje, mesesAte, paraData } from '../dominio/datas'
import { ApiErro, type Api, type Categoria, type Tipo, type Transacao } from './tipos'

/**
 * API que roda inteira no navegador, com as mesmas regras do back-end.
 * Serve para a demonstração publicada no GitHub Pages. Os dados são
 * FICTÍCIOS e ficam no localStorage de quem está testando.
 */

interface Estado {
  categorias: Categoria[]
  transacoes: Omit<Transacao, 'tipo'>[]
  proximoId: number
  /** 'ficticio' = dados de exemplo; 'proprio' = a pessoa começou do zero ou importou um backup. */
  origem?: 'ficticio' | 'proprio'
  ultimoBackup?: string | null
}

const CHAVE = 'fluxo:demo:v1'

const CATEGORIAS: [string, Tipo, number | null][] = [
  ['Salário', 'RECEITA', null],
  ['Freelas', 'RECEITA', null],
  ['Moradia', 'DESPESA', 1500],
  ['Mercado', 'DESPESA', 900],
  ['Educação', 'DESPESA', 950],
  ['Contas da casa', 'DESPESA', 380],
  ['Restaurantes', 'DESPESA', 400],
  ['Transporte', 'DESPESA', 350],
  ['Lazer', 'DESPESA', 300],
  ['Saúde', 'DESPESA', 250],
  ['Assinaturas', 'DESPESA', 120],
]

/** Gerador pseudoaleatório com semente (mulberry32): mesmos dados a cada carga. */
function aleatorio(semente: number) {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Mesmo roteiro de backend/app/exemplo.py: 6 meses de uma rotina fictícia até hoje. */
export function gerarDados(diaDeHoje: string, semente = 42): Estado {
  const rnd = aleatorio(semente)
  const valor = (min: number, max: number) => Math.round((min + rnd() * (max - min)) * 100) / 100
  const inteiro = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1))
  const categorias: Categoria[] = CATEGORIAS.map(([nome, tipo, orcamento_mensal], i) => ({
    id: i + 1, nome, tipo, orcamento_mensal,
  }))
  const idCat = (nome: string) => categorias.find((c) => c.nome === nome)!.id
  const transacoes: Estado['transacoes'] = []
  const add = (descricao: string, v: number, data: string, categoria: string) => {
    if (data <= diaDeHoje) transacoes.push({ id: 0, descricao, valor: v, data, categoria_id: idCat(categoria) })
  }

  for (const [inicio, fim] of mesesAte(diaDeHoje, 6)) {
    const ultimo = paraData(fim).getUTCDate()
    const dia = (n: number) => `${inicio.slice(0, 8)}${String(Math.min(n, ultimo)).padStart(2, '0')}`
    add('Salário', 4800, dia(5), 'Salário')
    add('Aluguel', 1350, dia(5), 'Moradia')
    add('Mensalidade da faculdade', 890, dia(8), 'Educação')
    add('Conta de luz', valor(110, 185), dia(10), 'Contas da casa')
    add('Internet', 99.9, dia(12), 'Contas da casa')
    add('Plano de celular', 59.9, dia(15), 'Contas da casa')
    add('Streaming de vídeo', 39.9, dia(3), 'Assinaturas')
    add('Streaming de música', 21.9, dia(20), 'Assinaturas')
    add('Farmácia', valor(40, 150), dia(inteiro(1, 28)), 'Saúde')
    if (rnd() < 0.5) add('Projeto freela', valor(300, 900), dia(inteiro(10, 26)), 'Freelas')
    if (inicio.slice(5, 7) === '12') add('Presentes de fim de ano', valor(250, 420), dia(18), 'Lazer')

    for (const d of dias(inicio, fim)) {
      const semana = (paraData(d).getUTCDay() + 6) % 7 // segunda = 0
      if (semana === 5) add('Mercado da semana', valor(140, 270), d, 'Mercado')
      if (semana < 5 && rnd() < 0.35) add('Corrida de aplicativo', valor(14, 42), d, 'Transporte')
      if (semana >= 4 && rnd() < 0.45) add('Restaurante', valor(28, 95), d, 'Restaurantes')
      if (semana === 6 && rnd() < 0.4) add('Cinema e passeio', valor(45, 160), d, 'Lazer')
      if (rnd() < 0.06) add('Padaria', valor(12, 35), d, 'Mercado')
    }
  }
  transacoes.sort((a, b) => a.data.localeCompare(b.data))
  transacoes.forEach((t, i) => (t.id = i + 1))
  return { categorias, transacoes, proximoId: transacoes.length + 1, origem: 'ficticio', ultimoBackup: null }
}

function carregar(): Estado {
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo) return JSON.parse(salvo) as Estado
  } catch {
    // localStorage indisponível: segue em memória.
  }
  return gerarDados(hoje())
}

let estado = carregar()

// Quem quiser ser avisado quando os dados mudarem (ex.: a barra lateral).
const ouvintes = new Set<() => void>()
export function assinarDados(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}
export const origemDados = () => estado.origem ?? 'ficticio'

function salvar() {
  ouvintes.forEach((o) => o())
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado))
  } catch {
    // Continua funcionando só em memória.
  }
}

export function restaurarDemo(diaDeHoje = hoje()) {
  estado = gerarDados(diaDeHoje)
  salvar()
}

// ---------------------------------------------------------------- meus dados

export interface InfoDados {
  origem: 'ficticio' | 'proprio'
  transacoes: number
  categorias: number
  ultimoBackup: string | null
}

export function infoDados(): InfoDados {
  return {
    origem: estado.origem ?? 'ficticio',
    transacoes: estado.transacoes.length,
    categorias: estado.categorias.length,
    ultimoBackup: estado.ultimoBackup ?? null,
  }
}

/** Apaga as transações (fictícias ou não) e mantém as categorias e os orçamentos. */
export function comecarDoZero() {
  estado = { ...estado, transacoes: [], origem: 'proprio', ultimoBackup: null }
  salvar()
}

const FORMATO_BACKUP = 'fluxo-backup'

/** Gera o conteúdo do arquivo de backup (JSON) e registra a data do backup. */
export function exportarBackup(agora = new Date()): string {
  estado.ultimoBackup = agora.toISOString()
  salvar()
  return JSON.stringify({
    formato: FORMATO_BACKUP,
    versao: 1,
    exportado_em: estado.ultimoBackup,
    categorias: estado.categorias,
    transacoes: estado.transacoes,
  }, null, 2)
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Valida o arquivo inteiro antes de trocar qualquer dado. Erro = nada muda. */
export function importarBackup(texto: string): { categorias: number; transacoes: number } {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    throw erro(422, 'O arquivo não é um JSON válido.')
  }
  if (!ehObjeto(dados) || dados.formato !== FORMATO_BACKUP || dados.versao !== 1) {
    throw erro(422, 'Este arquivo não é um backup do Fluxo.')
  }
  const { categorias, transacoes } = dados
  if (!Array.isArray(categorias) || !Array.isArray(transacoes)) {
    throw erro(422, 'O backup está incompleto: faltam categorias ou transações.')
  }
  const ids = new Set<number>()
  categorias.forEach((c, i) => {
    if (!ehObjeto(c) || typeof c.id !== 'number' || typeof c.nome !== 'string' || !c.nome.trim()
      || (c.tipo !== 'RECEITA' && c.tipo !== 'DESPESA')
      || !(c.orcamento_mensal === null || (typeof c.orcamento_mensal === 'number' && c.orcamento_mensal >= 0))) {
      throw erro(422, `Categoria ${i + 1} do backup está inválida.`)
    }
    ids.add(c.id)
  })
  transacoes.forEach((t, i) => {
    if (!ehObjeto(t) || typeof t.id !== 'number' || typeof t.descricao !== 'string'
      || typeof t.valor !== 'number' || !(t.valor > 0) || typeof t.data !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(t.data) || typeof t.categoria_id !== 'number' || !ids.has(t.categoria_id)) {
      throw erro(422, `Transação ${i + 1} do backup está inválida.`)
    }
  })
  const cats = categorias as Categoria[]
  const trans = (transacoes as Estado['transacoes']).map((t) => ({
    id: t.id, descricao: t.descricao, valor: t.valor, data: t.data, categoria_id: t.categoria_id,
  }))
  const maiorId = Math.max(0, ...cats.map((c) => c.id), ...trans.map((t) => t.id))
  estado = { categorias: cats.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, orcamento_mensal: c.orcamento_mensal })),
    transacoes: trans, proximoId: maiorId + 1, origem: 'proprio',
    ultimoBackup: typeof dados.exportado_em === 'string' ? dados.exportado_em : null }
  salvar()
  return { categorias: cats.length, transacoes: trans.length }
}

const responder = <T,>(v: T) =>
  new Promise<T>((ok) => setTimeout(() => ok(structuredClone(v)), import.meta.env.MODE === 'test' ? 0 : 120))
const erro = (status: number, detail: string) => new ApiErro({ status, title: `Erro ${status}`, detail })

const comTipo = (t: Estado['transacoes'][number]): Transacao =>
  ({ ...t, tipo: estado.categorias.find((c) => c.id === t.categoria_id)!.tipo })
const todas = () => estado.transacoes.map(comTipo)

function categoria(id: number) {
  const c = estado.categorias.find((x) => x.id === id)
  if (!c) throw erro(404, `Categoria ${id} não encontrada`)
  return c
}

function validarTransacao(dados: { descricao: string; valor: number; data: string; categoria_id: number }) {
  const campos: Record<string, string> = {}
  if (!dados.descricao.trim()) campos.descricao = 'Informe uma descrição'
  if (dados.descricao.length > 120) campos.descricao = 'No máximo 120 caracteres'
  if (!(dados.valor > 0)) campos.valor = 'O valor deve ser maior que zero'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dados.data)) campos.data = 'Data inválida'
  if (Object.keys(campos).length) {
    throw new ApiErro({ status: 422, title: 'Dados inválidos', detail: 'Um ou mais campos não passaram na validação', campos })
  }
  categoria(dados.categoria_id)
}

function nomeLivre(nome: string, ignorar?: number) {
  if (estado.categorias.some((c) => c.nome === nome && c.id !== ignorar)) {
    throw erro(409, `Já existe uma categoria chamada ${nome}`)
  }
}

export const apiDemo: Api = {
  async listarCategorias() {
    return responder([...estado.categorias].sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nome.localeCompare(b.nome)))
  },
  async criarCategoria(dados) {
    const nome = dados.nome.trim()
    if (!nome) throw erro(422, 'Informe o nome da categoria')
    nomeLivre(nome)
    if (dados.tipo === 'RECEITA' && dados.orcamento_mensal !== null) {
      throw erro(422, 'Orçamento só pode ser definido para categorias de despesa')
    }
    const nova = { ...dados, nome, id: estado.proximoId++ }
    estado.categorias.push(nova)
    salvar()
    return responder(nova)
  },
  async atualizarCategoria(id, dados) {
    const c = categoria(id)
    const nome = dados.nome.trim()
    nomeLivre(nome, id)
    if (c.tipo === 'RECEITA' && dados.orcamento_mensal !== null) {
      throw erro(422, 'Orçamento só pode ser definido para categorias de despesa')
    }
    Object.assign(c, { nome, orcamento_mensal: dados.orcamento_mensal })
    salvar()
    return responder(c)
  },
  async excluirCategoria(id) {
    categoria(id)
    if (estado.transacoes.some((t) => t.categoria_id === id)) {
      throw erro(409, 'A categoria tem transações. Mova ou exclua as transações antes.')
    }
    estado.categorias = estado.categorias.filter((c) => c.id !== id)
    salvar()
    return responder(undefined)
  },
  async listarTransacoes(filtro = {}) {
    const busca = filtro.busca?.trim().toLowerCase()
    return responder(todas()
      .filter((t) => (!filtro.inicio || t.data >= filtro.inicio) && (!filtro.fim || t.data <= filtro.fim)
        && (!filtro.tipo || t.tipo === filtro.tipo) && (!filtro.categoria_id || t.categoria_id === filtro.categoria_id)
        && (!busca || t.descricao.toLowerCase().includes(busca)))
      .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
      .slice(0, 500))
  },
  async criarTransacao(dados) {
    validarTransacao(dados)
    const nova = { ...dados, descricao: dados.descricao.trim(), id: estado.proximoId++ }
    estado.transacoes.push(nova)
    salvar()
    return responder(comTipo(nova))
  },
  async atualizarTransacao(id, dados) {
    const t = estado.transacoes.find((x) => x.id === id)
    if (!t) throw erro(404, `Transação ${id} não encontrada`)
    validarTransacao(dados)
    Object.assign(t, dados, { descricao: dados.descricao.trim() })
    salvar()
    return responder(comTipo(t))
  },
  async excluirTransacao(id) {
    if (!estado.transacoes.some((t) => t.id === id)) throw erro(404, `Transação ${id} não encontrada`)
    estado.transacoes = estado.transacoes.filter((t) => t.id !== id)
    salvar()
    return responder(undefined)
  },
  async dashboard(periodo, referencia) {
    return responder(montarDashboard(todas(), estado.categorias, periodo, referencia))
  },
  async resumoMensal(referencia, meses = 6) {
    return responder(resumoMensal(todas(), referencia, meses))
  },
}
