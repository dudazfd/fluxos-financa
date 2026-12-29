import { describe, expect, it } from 'vitest'
import type { Categoria, Transacao } from '../api/tipos'
import { montarDashboard, orcamentoDoPeriodo, resumoMensal, situacaoOrcamento, variacao } from './agregacao'
import { anterior, dias, limites, mesesAte, proximo, rotuloPeriodo } from './datas'

describe('períodos (igual a backend/app/periodos.py)', () => {
  it('semana vai de segunda a domingo', () => {
    expect(limites('semana', '2026-12-17')).toEqual(['2026-12-14', '2026-12-20'])
    expect(limites('semana', '2026-12-14')).toEqual(['2026-12-14', '2026-12-20'])
    expect(limites('semana', '2026-12-20')).toEqual(['2026-12-14', '2026-12-20'])
  })

  it('mês, ano bissexto e virada de ano', () => {
    expect(limites('mes', '2028-02-10')).toEqual(['2028-02-01', '2028-02-29'])
    expect(anterior('mes', '2026-03-31')).toEqual(['2026-02-01', '2026-02-28'])
    expect(anterior('semana', '2026-01-01')).toEqual(['2025-12-22', '2025-12-28'])
    expect(proximo('mes', '2026-12-15')).toEqual(['2027-01-01', '2027-01-31'])
  })

  it('lista dias e meses', () => {
    expect(dias('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(mesesAte('2026-02-15', 3).map((m) => m[0])).toEqual(['2025-12-01', '2026-01-01', '2026-02-01'])
  })

  it('escreve o período por extenso', () => {
    expect(rotuloPeriodo('mes', '2026-12-01', '2026-12-31')).toBe('Dezembro de 2026')
    expect(rotuloPeriodo('semana', '2026-12-14', '2026-12-20')).toBe('14 – 20 dez 2026')
    expect(rotuloPeriodo('semana', '2026-12-28', '2027-01-03')).toBe('28 dez 2026 – 3 jan 2027')
  })
})

// Mesmo cenário de backend/tests/test_api.py::test_dashboard_mensal
const CATEGORIAS: Categoria[] = [
  { id: 1, nome: 'Salário', tipo: 'RECEITA', orcamento_mensal: null },
  { id: 2, nome: 'Mercado', tipo: 'DESPESA', orcamento_mensal: 520 },
  { id: 3, nome: 'Lazer', tipo: 'DESPESA', orcamento_mensal: null },
]
const t = (id: number, descricao: string, valor: number, data: string, categoria_id: number): Transacao =>
  ({ id, descricao, valor, data, categoria_id, tipo: categoria_id === 1 ? 'RECEITA' : 'DESPESA' })
const TRANSACOES = [
  t(1, 'Salário', 4000, '2026-12-05', 1),
  t(2, 'Feira', 300.1, '2026-12-06', 2),
  t(3, 'Feira', 250.2, '2026-12-20', 2),
  t(4, 'Show', 150, '2026-12-20', 3),
  t(5, 'Feira de novembro', 100, '2026-11-10', 2),
]

describe('agregação (mesmos números do back-end)', () => {
  const d = montarDashboard(TRANSACOES, CATEGORIAS, 'mes', '2026-12-15')

  it('totais e taxa de poupança', () => {
    expect(d.totais).toEqual({ receitas: 4000, despesas: 700.3, saldo: 3299.7, taxa_poupanca: 0.8249 })
    expect(d.totais_anterior.despesas).toBe(100)
  })

  it('série diária e acumulado', () => {
    expect(d.serie).toHaveLength(31)
    expect(d.serie[19]).toEqual({ data: '2026-12-20', receitas: 0, despesas: 400.2 })
    expect(d.despesas_acumuladas[5]).toBe(300.1)
    expect(d.despesas_acumuladas.at(-1)).toBe(700.3)
    expect(d.despesas_acumuladas_anterior).toHaveLength(30)
  })

  it('gastos por categoria e maiores despesas', () => {
    expect(d.por_categoria.map((c) => c.nome)).toEqual(['Mercado', 'Lazer'])
    expect(d.por_categoria[0].orcamento).toBe(520)
    expect(d.por_categoria[0].percentual_do_total).toBeCloseTo(550.3 / 700.3, 4)
    expect(d.maiores_despesas[0].valor).toBe(300.1)
  })

  it('semana converte o orçamento (520 x 12 / 52 = 120)', () => {
    const s = montarDashboard(TRANSACOES, CATEGORIAS, 'semana', '2026-12-17')
    expect(s.serie).toHaveLength(7)
    expect(orcamentoDoPeriodo(520, 'semana')).toBe(120)
    expect(s.totais.taxa_poupanca).toBeNull()
  })

  it('resumo mensal', () => {
    const r = resumoMensal(TRANSACOES, '2026-12-10', 3)
    expect(r.map((m) => m.inicio)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01'])
    expect(r[1].saldo).toBe(-100)
    expect(r[2].saldo).toBe(3299.7)
  })
})

describe('leitura dos números', () => {
  it('situação do orçamento', () => {
    expect(situacaoOrcamento(100, null)).toBe('sem-orcamento')
    expect(situacaoOrcamento(79, 100)).toBe('dentro')
    expect(situacaoOrcamento(80, 100)).toBe('atencao')
    expect(situacaoOrcamento(100, 100)).toBe('atencao')
    expect(situacaoOrcamento(100.01, 100)).toBe('estourado')
  })

  it('variação contra o período anterior', () => {
    expect(variacao(120, 100)).toBeCloseTo(0.2)
    expect(variacao(80, 100)).toBeCloseTo(-0.2)
    expect(variacao(50, 0)).toBeNull()
    expect(variacao(-50, -100)).toBeCloseTo(0.5)
  })
})
