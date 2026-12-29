import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { situacaoOrcamento, type SituacaoOrcamento } from '../dominio/agregacao'
import { CORES } from '../dominio/cores'
import { percentual, reais, reaisEixo } from '../dominio/formato'

const EIXO = { fill: CORES.eixo, fontSize: 12 }

export function Legenda({ itens }: { itens: { nome: string; cor: string; tracejado?: boolean }[] }) {
  return (
    <ul className="legenda" aria-label="Legenda">
      {itens.map((i) => (
        <li key={i.nome}>
          <span className={i.tracejado ? 'amostra amostra-tracejada' : 'amostra'} style={{ '--cor': i.cor } as React.CSSProperties} />
          {i.nome}
        </li>
      ))}
    </ul>
  )
}

// ------------------------------------------------------------ barras receitas x despesas

export interface PontoBarras {
  rotulo: string
  receitas: number
  despesas: number
}

function DicaBarras({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoBarras
  return (
    <div className="dica">
      <strong>{label}</strong>
      <span><i style={{ background: CORES.serie1 }} />Receitas <b>{reais(p.receitas)}</b></span>
      <span><i style={{ background: CORES.serie2 }} />Despesas <b>{reais(p.despesas)}</b></span>
      <span className="dica-total">Saldo <b>{reais(p.receitas - p.despesas)}</b></span>
    </div>
  )
}

export function GraficoReceitasDespesas({ dados, altura = 260 }: { dados: PontoBarras[]; altura?: number }) {
  return (
    <div className="grafico" style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={CORES.grade} />
          <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: CORES.grade }} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} tickFormatter={reaisEixo} width={84} />
          <Tooltip content={DicaBarras} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Bar dataKey="receitas" name="Receitas" fill={CORES.serie1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="despesas" name="Despesas" fill={CORES.serie2} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ------------------------------------------------------------ ritmo de gasto (acumulado)

interface PontoRitmo {
  dia: number
  atual?: number
  anterior?: number
}

function DicaRitmo({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoRitmo
  return (
    <div className="dica">
      <strong>Até o dia {label}</strong>
      {p.atual !== undefined && <span><i style={{ background: CORES.serie1 }} />Este período <b>{reais(p.atual)}</b></span>}
      {p.anterior !== undefined && <span><i style={{ background: CORES.anterior }} />Anterior <b>{reais(p.anterior)}</b></span>}
    </div>
  )
}

/** Rótulo direto no último ponto de cada linha. */
function rotuloFinal(texto: string, cor: string, total: number, deslocamento = 0) {
  function Rotulo(props: { x?: number | string; y?: number | string; index?: number; value?: unknown }) {
    if (props.index !== total - 1 || typeof props.value !== 'number') return null
    return (
      <text x={Number(props.x) + 6} y={Number(props.y)} dy={4 + deslocamento} fill={cor === CORES.anterior ? CORES.eixo : '#ececf1'}
        fontSize={12} fontWeight={600}>
        {texto}
      </text>
    )
  }
  return Rotulo
}

export function GraficoRitmo({ atual, anterior, diasPassados, altura = 260 }: {
  atual: number[]
  anterior: number[]
  /** Quantos dias do período atual já aconteceram (não desenha o futuro). */
  diasPassados: number
  altura?: number
}) {
  const total = Math.max(atual.length, anterior.length)
  // Se as duas linhas terminam perto uma da outra, afasta os rótulos para não se sobreporem.
  const fimAtual = diasPassados > 0 ? atual[diasPassados - 1] : undefined
  const fimAnterior = anterior.at(-1)
  const maximo = Math.max(...atual.slice(0, diasPassados), ...anterior, 1)
  const perto = fimAtual !== undefined && fimAnterior !== undefined && Math.abs(fimAtual - fimAnterior) / maximo < 0.08
  const [dyAtual, dyAnterior] = !perto ? [0, 0] : (fimAtual! >= fimAnterior! ? [-9, 9] : [9, -9])
  const dados: PontoRitmo[] = Array.from({ length: total }, (_, i) => ({
    dia: i + 1,
    atual: i < diasPassados ? atual[i] : undefined,
    anterior: anterior[i],
  }))
  return (
    <div className="grafico" style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 16, right: 72, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke={CORES.grade} />
          <XAxis dataKey="dia" tick={EIXO} tickLine={false} axisLine={{ stroke: CORES.grade }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} tickFormatter={reaisEixo} width={84} />
          <Tooltip content={DicaRitmo} cursor={{ stroke: CORES.eixo, strokeDasharray: '3 3' }} />
          <Line type="monotone" dataKey="anterior" stroke={CORES.anterior} strokeWidth={2} strokeDasharray="5 4"
            dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#15151d' }} isAnimationActive={false}
            label={rotuloFinal('Anterior', CORES.anterior, anterior.length, dyAnterior)} />
          <Line type="monotone" dataKey="atual" stroke={CORES.serie1} strokeWidth={2} connectNulls={false}
            dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#15151d' }} isAnimationActive={false}
            label={rotuloFinal('Atual', CORES.serie1, diasPassados, dyAtual)} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// ------------------------------------------------------------ gastos por categoria (barras em HTML)

const SITUACAO: Record<SituacaoOrcamento, { icone: string; texto: string } | null> = {
  'sem-orcamento': null,
  dentro: { icone: '✓', texto: 'Dentro do orçamento' },
  atencao: { icone: '!', texto: 'Perto do limite' },
  estourado: { icone: '✕', texto: 'Orçamento estourado' },
}

export function GastosPorCategoria({ itens }: {
  itens: { nome: string; total: number; orcamento: number | null; percentual_do_total: number }[]
}) {
  const maior = Math.max(...itens.map((i) => Math.max(i.total, i.orcamento ?? 0)), 1)
  return (
    <ul className="categorias-barras">
      {itens.map((i) => {
        const situacao = situacaoOrcamento(i.total, i.orcamento)
        const info = SITUACAO[situacao]
        return (
          <li key={i.nome}>
            <div className="cat-linha">
              <span className="cat-nome">{i.nome}</span>
              <span className="cat-valor">
                {reais(i.total)}
                {i.orcamento !== null && <small> de {reais(i.orcamento)}</small>}
              </span>
            </div>
            <div className="cat-trilha" aria-hidden="true">
              <div className="cat-barra" style={{ width: `${(i.total / maior) * 100}%` }} />
              {i.orcamento !== null && <div className="cat-limite" style={{ left: `${(i.orcamento / maior) * 100}%` }} />}
            </div>
            <div className="cat-rodape">
              <span>{percentual(i.percentual_do_total)} das despesas</span>
              {info && <span className={`status status-${situacao}`}><b aria-hidden="true">{info.icone}</b> {info.texto}</span>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
