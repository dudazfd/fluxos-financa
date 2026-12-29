import { beforeEach, describe, expect, it } from 'vitest'
import { apiDemo, gerarDados, restaurarDemo } from './demo'
import { ApiErro } from './tipos'

async function erroDe(p: Promise<unknown>): Promise<ApiErro> {
  try {
    await p
  } catch (e) {
    return e as ApiErro
  }
  throw new Error('Era esperado um erro')
}

describe('dados fictícios', () => {
  it('são determinísticos, cobrem 6 meses e não passam de hoje', () => {
    const a = gerarDados('2026-12-17')
    const b = gerarDados('2026-12-17')
    expect(a).toEqual(b)
    expect(a.transacoes.length).toBeGreaterThan(150)
    expect(a.transacoes.at(-1)!.data <= '2026-12-17').toBe(true)
    expect(a.transacoes[0].data >= '2026-07-01').toBe(true)
    expect(a.categorias).toHaveLength(11)
  })
})

describe('API de demonstração (mesmas regras do back-end)', () => {
  beforeEach(() => restaurarDemo('2026-12-17'))

  it('cria, edita, filtra e exclui transação', async () => {
    const nova = await apiDemo.criarTransacao({ descricao: '  Livro técnico ', valor: 89.9, data: '2026-12-16', categoria_id: 5 })
    expect(nova).toMatchObject({ descricao: 'Livro técnico', tipo: 'DESPESA' })
    await apiDemo.atualizarTransacao(nova.id, { descricao: 'Curso online', valor: 120, data: '2026-12-16', categoria_id: 5 })
    const busca = await apiDemo.listarTransacoes({ busca: 'curso' })
    expect(busca.map((t) => t.valor)).toEqual([120])
    await apiDemo.excluirTransacao(nova.id)
    expect(await apiDemo.listarTransacoes({ busca: 'curso' })).toEqual([])
  })

  it('valida a transação como o FastAPI (422 com campos)', async () => {
    const e = await erroDe(apiDemo.criarTransacao({ descricao: '', valor: 0, data: '2026-12-16', categoria_id: 3 }))
    expect(e.status).toBe(422)
    expect(Object.keys(e.campos!)).toEqual(['descricao', 'valor'])
    expect((await erroDe(apiDemo.criarTransacao({ descricao: 'X', valor: 1, data: '2026-12-16', categoria_id: 99 }))).status).toBe(404)
  })

  it('regras de categoria', async () => {
    expect((await erroDe(apiDemo.criarCategoria({ nome: 'Mercado', tipo: 'DESPESA', orcamento_mensal: null }))).status).toBe(409)
    expect((await erroDe(apiDemo.criarCategoria({ nome: 'Bônus', tipo: 'RECEITA', orcamento_mensal: 10 }))).status).toBe(422)
    expect((await erroDe(apiDemo.excluirCategoria(4))).status).toBe(409)
    const vazia = await apiDemo.criarCategoria({ nome: 'Pets', tipo: 'DESPESA', orcamento_mensal: 150 })
    await apiDemo.excluirCategoria(vazia.id)
    expect((await apiDemo.listarCategorias()).some((c) => c.nome === 'Pets')).toBe(false)
  })

  it('dashboard e resumo com os dados fictícios', async () => {
    const d = await apiDemo.dashboard('mes', '2026-12-17')
    expect(d.totais.receitas).toBeGreaterThanOrEqual(4800)
    expect(d.por_categoria[0].total).toBeGreaterThan(0)
    const r = await apiDemo.resumoMensal('2026-12-17', 6)
    expect(r).toHaveLength(6)
    expect(r.every((m) => m.receitas >= 4800)).toBe(true)
  })
})
