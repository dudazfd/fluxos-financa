import { useState } from 'react'
import { Link } from 'react-router'
import { api, type Dashboard, type Periodo, type ResumoMes } from '../api'
import { Alerta, CartaoGrafico, Carregando, Cabecalho, Vazio } from '../componentes/comuns'
import { GastosPorCategoria, GraficoReceitasDespesas, GraficoRitmo, Legenda } from '../componentes/graficos'
import { CORES } from '../dominio/cores'
import { variacao } from '../dominio/agregacao'
import { dataCurta, dias, hoje, limites, proximo, anterior as periodoAnterior, rotuloDiaSemana, rotuloMesCurto, rotuloPeriodo } from '../dominio/datas'
import { percentual, reais } from '../dominio/formato'
import { useCarregar } from '../hooks/useCarregar'

// Com o artigo certo: "na semana anterior", "no mês anterior".
const NA_ANTERIOR: Record<Periodo, string> = { semana: 'na semana anterior', mes: 'no mês anterior' }
const COM_ANTERIOR: Record<Periodo, string> = { semana: 'com a semana anterior', mes: 'com o mês anterior' }
const DA_ANTERIOR: Record<Periodo, string> = { semana: 'da semana anterior', mes: 'do mês anterior' }

function Variacao({ atual, anterior, menorEhMelhor = false, periodo }: {
  atual: number; anterior: number; menorEhMelhor?: boolean; periodo: Periodo
}) {
  const v = variacao(atual, anterior)
  if (v === null || Math.abs(v) < 0.0005) {
    return <span className="variacao neutra">— sem comparação {COM_ANTERIOR[periodo]}</span>
  }
  const subiu = v > 0
  const bom = menorEhMelhor ? !subiu : subiu
  return (
    <span className={`variacao ${bom ? 'boa' : 'ruim'}`}>
      <b aria-hidden="true">{subiu ? '▲' : '▼'}</b> {percentual(Math.abs(v))} {subiu ? 'a mais' : 'a menos'} que {NA_ANTERIOR[periodo]}
    </span>
  )
}

function Indicadores({ d }: { d: Dashboard }) {
  const { totais: t, totais_anterior: a, periodo } = d
  return (
    <section className="indicadores" aria-label="Indicadores do período">
      <div className="cartao indicador">
        <span>Receitas</span><strong>{reais(t.receitas)}</strong>
        <Variacao atual={t.receitas} anterior={a.receitas} periodo={periodo} />
      </div>
      <div className="cartao indicador">
        <span>Despesas</span><strong>{reais(t.despesas)}</strong>
        <Variacao atual={t.despesas} anterior={a.despesas} menorEhMelhor periodo={periodo} />
      </div>
      <div className="cartao indicador">
        <span>Saldo</span><strong className={t.saldo < 0 ? 'negativo' : ''}>{reais(t.saldo)}</strong>
        <Variacao atual={t.saldo} anterior={a.saldo} periodo={periodo} />
      </div>
      <div className="cartao indicador">
        <span>Taxa de poupança</span>
        <strong>{t.taxa_poupanca === null ? '—' : percentual(t.taxa_poupanca)}</strong>
        <span className="variacao neutra">
          {t.taxa_poupanca === null ? 'sem receitas no período' : 'da receita que sobrou'}
        </span>
      </div>
    </section>
  )
}

/** Frase-resumo do ritmo: compara o gasto acumulado até hoje com o mesmo ponto do período anterior. */
const semGastos = (d: Dashboard) =>
  (d.despesas_acumuladas.at(-1) ?? 0) === 0 && (d.despesas_acumuladas_anterior.at(-1) ?? 0) === 0

function resumoRitmo(d: Dashboard, diasPassados: number): string | null {
  if (diasPassados === 0 || semGastos(d)) return null
  const i = diasPassados - 1
  const atual = d.despesas_acumuladas[i]
  const ant = d.despesas_acumuladas_anterior[Math.min(i, d.despesas_acumuladas_anterior.length - 1)]
  const diferenca = atual - ant
  const ate = diasPassados === d.serie.length ? 'No período inteiro' : `Até o dia ${diasPassados}`
  if (Math.abs(diferenca) < 1) return `${ate}, você gastou praticamente o mesmo que ${NA_ANTERIOR[d.periodo]}.`
  return `${ate}, você gastou ${reais(atual)}: ${reais(Math.abs(diferenca))} ${diferenca > 0 ? 'a mais' : 'a menos'} que no mesmo ponto ${DA_ANTERIOR[d.periodo]}.`
}

export default function Painel() {
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [referencia, setReferencia] = useState(hoje())
  const { dados, erro, carregando } = useCarregar(
    () => Promise.all([
      api.dashboard(periodo, referencia),
      periodo === 'mes' ? api.resumoMensal(referencia, 6) : Promise.resolve(null as ResumoMes[] | null),
    ]),
    `${periodo}:${referencia}`,
  )

  const [inicio, fim] = limites(periodo, referencia)
  const diaHoje = hoje()
  const temProximo = proximo(periodo, referencia)[0] <= diaHoje
  const [d, resumo] = dados ?? []
  const atualizado = d && d.inicio === inicio && d.periodo === periodo
  const diasPassados = d ? dias(d.inicio, d.fim).filter((x) => x <= diaHoje).length : 0

  return (
    <>
      <Cabecalho
        titulo="Painel"
        subtitulo={<span className="rotulo-periodo">{rotuloPeriodo(periodo, inicio, fim)}</span>}
        acoes={
          <>
            <div className="segmentado" role="group" aria-label="Período">
              {(['semana', 'mes'] as Periodo[]).map((p) => (
                <button key={p} type="button" aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>
                  {p === 'semana' ? 'Semana' : 'Mês'}
                </button>
              ))}
            </div>
            <div className="navegacao" role="group" aria-label="Navegar entre períodos">
              <button type="button" className="botao botao-fantasma botao-icone-texto"
                aria-label={periodo === 'semana' ? 'Semana anterior' : 'Mês anterior'}
                onClick={() => setReferencia(periodoAnterior(periodo, referencia)[0])}>‹</button>
              <button type="button" className="botao botao-fantasma" disabled={diaHoje >= inicio && diaHoje <= fim}
                onClick={() => setReferencia(diaHoje)}>Hoje</button>
              <button type="button" className="botao botao-fantasma botao-icone-texto" disabled={!temProximo}
                aria-label={periodo === 'semana' ? 'Próxima semana' : 'Próximo mês'}
                onClick={() => setReferencia(proximo(periodo, referencia)[0])}>›</button>
            </div>
          </>
        }
      />

      {erro && <Alerta erro={erro} />}
      {carregando && !d && <Carregando />}

      {d && (
        <div className={atualizado ? '' : 'recarregando'} aria-busy={carregando}>
          {d.totais.receitas === 0 && d.totais.despesas === 0 && (
            <div className="aviso" role="note">
              Nenhum lançamento neste período. <Link to="/transacoes">Lançar uma transação</Link>
            </div>
          )}
          <Indicadores d={d} />

          <div className="grade-painel">
            {d.periodo === 'semana' ? (
              <CartaoGrafico
                titulo="Receitas e despesas por dia"
                legenda={<Legenda itens={[{ nome: 'Receitas', cor: CORES.serie1 }, { nome: 'Despesas', cor: CORES.serie2 }]} />}
                tabela={<TabelaDias d={d} />}
              >
                {d.totais.receitas === 0 && d.totais.despesas === 0 ? <Vazio>Nenhum lançamento nesta semana.</Vazio> : (
                  <GraficoReceitasDespesas dados={d.serie.map((p) => ({ rotulo: rotuloDiaSemana(p.data), receitas: p.receitas, despesas: p.despesas }))} />
                )}
              </CartaoGrafico>
            ) : (
              <CartaoGrafico
                titulo="Ritmo de gastos"
                descricao={resumoRitmo(d, diasPassados) ?? 'Despesas acumuladas dia a dia, comparadas com o mês anterior.'}
                legenda={<Legenda itens={[{ nome: 'Este mês', cor: CORES.serie1 }, { nome: 'Mês anterior', cor: CORES.anterior, tracejado: true }]} />}
                tabela={<TabelaRitmo d={d} />}
              >
                {semGastos(d) ? <Vazio>Sem despesas neste mês nem no anterior.</Vazio> : (
                  <GraficoRitmo atual={d.despesas_acumuladas} anterior={d.despesas_acumuladas_anterior} diasPassados={diasPassados} />
                )}
              </CartaoGrafico>
            )}

            <CartaoGrafico titulo="Para onde foi o dinheiro"
              descricao={d.periodo === 'semana' ? 'Orçamento semanal = mensal × 12 ÷ 52.' : 'A linha vertical marca o orçamento de cada categoria.'}>
              {d.por_categoria.length ? <GastosPorCategoria itens={d.por_categoria} /> : <Vazio>Nenhuma despesa no período.</Vazio>}
            </CartaoGrafico>

            {resumo && (
              <CartaoGrafico
                titulo="Últimos 6 meses"
                legenda={<Legenda itens={[{ nome: 'Receitas', cor: CORES.serie1 }, { nome: 'Despesas', cor: CORES.serie2 }]} />}
                tabela={<TabelaMeses resumo={resumo} />}
              >
                {resumo.every((m) => m.receitas === 0 && m.despesas === 0) ? <Vazio>Ainda não há lançamentos nos últimos 6 meses.</Vazio> : (
                  <GraficoReceitasDespesas dados={resumo.map((m) => ({ rotulo: rotuloMesCurto(m.inicio), receitas: m.receitas, despesas: m.despesas }))} />
                )}
              </CartaoGrafico>
            )}

            <section className="cartao" aria-label="Maiores despesas">
              <h2>Maiores despesas</h2>
              {d.maiores_despesas.length ? (
                <table className="tabela tabela-compacta">
                  <tbody>
                    {d.maiores_despesas.map((t) => (
                      <tr key={t.id}><td>{t.descricao}<small>{dataCurta(t.data)}</small></td><td className="num">{reais(t.valor)}</td></tr>
                    ))}
                  </tbody>
                </table>
              ) : <Vazio>Nenhuma despesa no período.</Vazio>}
            </section>
          </div>
        </div>
      )}
    </>
  )
}

function TabelaDias({ d }: { d: Dashboard }) {
  return (
    <table className="tabela tabela-compacta">
      <thead><tr><th>Dia</th><th className="num">Receitas</th><th className="num">Despesas</th></tr></thead>
      <tbody>{d.serie.map((p) => (
        <tr key={p.data}><td>{rotuloDiaSemana(p.data)}</td><td className="num">{reais(p.receitas)}</td><td className="num">{reais(p.despesas)}</td></tr>
      ))}</tbody>
    </table>
  )
}

function TabelaRitmo({ d }: { d: Dashboard }) {
  const total = Math.max(d.despesas_acumuladas.length, d.despesas_acumuladas_anterior.length)
  return (
    <table className="tabela tabela-compacta">
      <thead><tr><th>Dia</th><th className="num">Este mês (acumulado)</th><th className="num">Mês anterior (acumulado)</th></tr></thead>
      <tbody>{Array.from({ length: total }, (_, i) => (
        <tr key={i}><td>{i + 1}</td>
          <td className="num">{d.despesas_acumuladas[i] !== undefined ? reais(d.despesas_acumuladas[i]) : '—'}</td>
          <td className="num">{d.despesas_acumuladas_anterior[i] !== undefined ? reais(d.despesas_acumuladas_anterior[i]) : '—'}</td></tr>
      ))}</tbody>
    </table>
  )
}

function TabelaMeses({ resumo }: { resumo: ResumoMes[] }) {
  return (
    <table className="tabela tabela-compacta">
      <thead><tr><th>Mês</th><th className="num">Receitas</th><th className="num">Despesas</th><th className="num">Saldo</th></tr></thead>
      <tbody>{resumo.map((m) => (
        <tr key={m.inicio}><td>{rotuloMesCurto(m.inicio)}</td><td className="num">{reais(m.receitas)}</td>
          <td className="num">{reais(m.despesas)}</td><td className="num">{reais(m.saldo)}</td></tr>
      ))}</tbody>
    </table>
  )
}
