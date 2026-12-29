import { ApiErro, type Api, type FiltroTransacoes } from './tipos'

/**
 * Cliente da API FastAPI. Em desenvolvimento, o Vite encaminha /api para
 * http://localhost:8000; no Docker, o nginx. Mesma origem, sem CORS.
 */
const BASE = import.meta.env.VITE_API_URL ?? ''

interface ErroFastApi {
  detail?: string | { loc?: (string | number)[]; msg: string }[]
}

async function requisitar<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiErro({ status: 0, title: 'Sem conexão com a API',
      detail: 'Verifique se o back-end está rodando em http://localhost:8000.' })
  }
  if (!resposta.ok) {
    let corpo: ErroFastApi = {}
    try {
      corpo = await resposta.json()
    } catch {
      // Sem corpo JSON.
    }
    // O FastAPI devolve "detail" como texto (HTTPException) ou como lista (erro de validação 422).
    if (Array.isArray(corpo.detail)) {
      const campos = Object.fromEntries(corpo.detail.map((e) => [String(e.loc?.at(-1) ?? 'campo'), e.msg]))
      throw new ApiErro({ status: resposta.status, title: 'Dados inválidos',
        detail: 'Um ou mais campos não passaram na validação', campos })
    }
    throw new ApiErro({ status: resposta.status, title: `Erro ${resposta.status}`, detail: corpo.detail })
  }
  return resposta.status === 204 ? (undefined as T) : ((await resposta.json()) as T)
}

const corpo = (dados: unknown, method: string): RequestInit => ({ method, body: JSON.stringify(dados) })

function consulta(params: object) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v))
  return p.size ? `?${p}` : ''
}

export const apiHttp: Api = {
  listarCategorias: () => requisitar('/api/categorias'),
  criarCategoria: (dados) => requisitar('/api/categorias', corpo(dados, 'POST')),
  atualizarCategoria: (id, dados) => requisitar(`/api/categorias/${id}`, corpo(dados, 'PUT')),
  excluirCategoria: (id) => requisitar(`/api/categorias/${id}`, { method: 'DELETE' }),
  listarTransacoes: (filtro: FiltroTransacoes = {}) => requisitar(`/api/transacoes${consulta(filtro)}`),
  criarTransacao: (dados) => requisitar('/api/transacoes', corpo(dados, 'POST')),
  atualizarTransacao: (id, dados) => requisitar(`/api/transacoes/${id}`, corpo(dados, 'PUT')),
  excluirTransacao: (id) => requisitar(`/api/transacoes/${id}`, { method: 'DELETE' }),
  dashboard: (periodo, referencia) => requisitar(`/api/dashboard${consulta({ periodo, referencia })}`),
  resumoMensal: (referencia, meses = 6) => requisitar(`/api/resumo-mensal${consulta({ referencia, meses })}`),
}
