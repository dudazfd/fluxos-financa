import type { Categoria, Dashboard, Periodo, ResumoMes, Totais, Transacao } from '../api/tipos'
import { anterior, dias, limites, mesesAte } from './datas'

/**
 * Mesmas agregações de backend/app/dashboard.py, usadas no modo demonstração.
 * Contas em CENTAVOS inteiros para não acumular erro de ponto flutuante.
 */

const centavos = (reais: number) => Math.round(reais * 100)
const reais = (c: number) => c / 100

function arredondarMeioPar(valor: number): number {
  const inteiro = Math.floor(valor)
  const fracao = valor - inteiro
  if (Math.abs(fracao - 0.5) < 1e-7) return inteiro % 2 === 0 ? inteiro : inteiro + 1
  return Math.round(valor)
}

function somasPorDia(transacoes: Transacao[], inicio: string, fim: string) {
  const somas = new Map<string, { receitas: number; despesas: number }>()
  for (const t of transacoes) {
    if (t.data < inicio || t.data > fim) continue
    const atual = somas.get(t.data) ?? { receitas: 0, despesas: 0 }
    if (t.tipo === 'RECEITA') atual.receitas += centavos(t.valor)
    else atual.despesas += centavos(t.valor)
    somas.set(t.data, atual)
  }
  return somas
}

function totais(somas: ReturnType<typeof somasPorDia>): Totais {
  let receitas = 0
  let despesas = 0
  for (const v of somas.values()) {
    receitas += v.receitas
    despesas += v.despesas
  }
  const saldo = receitas - despesas
  return {
    receitas: reais(receitas),
    despesas: reais(despesas),
    saldo: reais(saldo),
    taxa_poupanca: receitas > 0 ? Math.round((saldo / receitas) * 10_000) / 10_000 : null,
  }
}

function acumulado(somas: ReturnType<typeof somasPorDia>, inicio: string, fim: string): number[] {
  let total = 0
  return dias(inicio, fim).map((d) => {
    total += somas.get(d)?.despesas ?? 0
    return reais(total)
  })
}

/** Orçamento mensal convertido para o período (semana = mensal x 12 / 52). */
export function orcamentoDoPeriodo(mensal: number | null, periodo: Periodo): number | null {
  if (mensal === null) return null
  return periodo === 'semana' ? reais(arredondarMeioPar((centavos(mensal) * 12) / 52)) : mensal
}

export function montarDashboard(transacoes: Transacao[], categorias: Categoria[], periodo: Periodo,
  referencia: string): Dashboard {
  const [inicio, fim] = limites(periodo, referencia)
  const [inicioAnt, fimAnt] = anterior(periodo, referencia)
  const somas = somasPorDia(transacoes, inicio, fim)
  const somasAnt = somasPorDia(transacoes, inicioAnt, fimAnt)

  const despesasDoPeriodo = transacoes.filter((t) => t.tipo === 'DESPESA' && t.data >= inicio && t.data <= fim)
  const porCategoria = new Map<number, number>()
  for (const t of despesasDoPeriodo) {
    porCategoria.set(t.categoria_id, (porCategoria.get(t.categoria_id) ?? 0) + centavos(t.valor))
  }
  const totalDespesas = [...porCategoria.values()].reduce((a, b) => a + b, 0)

  return {
    periodo, inicio, fim, inicio_anterior: inicioAnt, fim_anterior: fimAnt,
    totais: totais(somas),
    totais_anterior: totais(somasAnt),
    serie: dias(inicio, fim).map((d) => ({
      data: d,
      receitas: reais(somas.get(d)?.receitas ?? 0),
      despesas: reais(somas.get(d)?.despesas ?? 0),
    })),
    despesas_acumuladas: acumulado(somas, inicio, fim),
    despesas_acumuladas_anterior: acumulado(somasAnt, inicioAnt, fimAnt),
    por_categoria: [...porCategoria.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, total]) => {
        const cat = categorias.find((c) => c.id === id)!
        return {
          categoria_id: id, nome: cat.nome, total: reais(total),
          orcamento: orcamentoDoPeriodo(cat.orcamento_mensal, periodo),
          percentual_do_total: totalDespesas ? Math.round((total / totalDespesas) * 10_000) / 10_000 : 0,
        }
      }),
    maiores_despesas: [...despesasDoPeriodo]
      .sort((a, b) => b.valor - a.valor || b.data.localeCompare(a.data))
      .slice(0, 5),
  }
}

export function resumoMensal(transacoes: Transacao[], referencia: string, quantidade: number): ResumoMes[] {
  return mesesAte(referencia, quantidade).map(([inicio, fim]) => {
    const t = totais(somasPorDia(transacoes, inicio, fim))
    return { inicio, receitas: t.receitas, despesas: t.despesas, saldo: t.saldo }
  })
}

// ---------------------------------------------------------------- leitura dos números

export type SituacaoOrcamento = 'sem-orcamento' | 'dentro' | 'atencao' | 'estourado'

/** Até 80% do orçamento: dentro. De 80% a 100%: atenção. Acima: estourado. */
export function situacaoOrcamento(total: number, orcamento: number | null): SituacaoOrcamento {
  if (orcamento === null || orcamento === 0) return 'sem-orcamento'
  const uso = total / orcamento
  if (uso > 1) return 'estourado'
  if (uso >= 0.8) return 'atencao'
  return 'dentro'
}

/** Variação percentual em relação ao período anterior (null se não há base para comparar). */
export function variacao(atual: number, anteriorValor: number): number | null {
  if (anteriorValor === 0) return null
  return (atual - anteriorValor) / Math.abs(anteriorValor)
}
