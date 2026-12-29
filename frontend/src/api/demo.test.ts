import { beforeEach, describe, expect, it } from 'vitest'
import { apiDemo, comecarDoZero, exportarBackup, gerarDados, importarBackup, infoDados, restaurarDemo } from './demo'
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

describe('meus dados: começar do zero e backup', () => {
  beforeEach(() => restaurarDemo('2026-12-17'))

  it('começar do zero apaga as transações e mantém as categorias', async () => {
    comecarDoZero()
    expect(infoDados()).toMatchObject({ origem: 'proprio', transacoes: 0, categorias: 11 })
    expect(await apiDemo.listarTransacoes()).toEqual([])
    const d = await apiDemo.dashboard('mes', '2026-12-17')
    expect(d.totais).toEqual({ receitas: 0, despesas: 0, saldo: 0, taxa_poupanca: null })
  })

  it('exporta e importa o backup sem perder nada', async () => {
    comecarDoZero()
    await apiDemo.criarTransacao({ descricao: 'Salário', valor: 3200, data: '2026-12-05', categoria_id: 1 })
    await apiDemo.criarTransacao({ descricao: 'Feira', valor: 87.45, data: '2026-12-06', categoria_id: 4 })
    const arquivo = exportarBackup(new Date('2026-12-17T10:00:00Z'))
    expect(infoDados().ultimoBackup).toBe('2026-12-17T10:00:00.000Z')

    restaurarDemo('2026-12-17') // simula outro navegador
    expect(importarBackup(arquivo)).toEqual({ categorias: 11, transacoes: 2 })
    const lista = await apiDemo.listarTransacoes()
    expect(lista.map((t) => [t.descricao, t.valor])).toEqual([['Feira', 87.45], ['Salário', 3200]])
    // ids continuam únicos depois da importação
    const nova = await apiDemo.criarTransacao({ descricao: 'Padaria', valor: 12, data: '2026-12-07', categoria_id: 4 })
    expect(lista.map((t) => t.id)).not.toContain(nova.id)
  })

  it.each([
    ['não é JSON', 'isto não é json'],
    ['outro formato', JSON.stringify({ formato: 'outro', versao: 1, categorias: [], transacoes: [] })],
    ['transação sem categoria', JSON.stringify({ formato: 'fluxo-backup', versao: 1,
      categorias: [{ id: 1, nome: 'Mercado', tipo: 'DESPESA', orcamento_mensal: null }],
      transacoes: [{ id: 1, descricao: 'X', valor: 10, data: '2026-12-01', categoria_id: 9 }] })],
    ['valor negativo', JSON.stringify({ formato: 'fluxo-backup', versao: 1,
      categorias: [{ id: 1, nome: 'Mercado', tipo: 'DESPESA', orcamento_mensal: null }],
      transacoes: [{ id: 1, descricao: 'X', valor: -10, data: '2026-12-01', categoria_id: 1 }] })],
  ])('recusa backup inválido (%s) sem mexer nos dados', (_, conteudo) => {
    const antes = infoDados()
    expect(() => importarBackup(conteudo)).toThrow(ApiErro)
    expect(infoDados()).toEqual(antes)
  })
})
