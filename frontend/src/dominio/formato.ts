const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const MOEDA_CURTA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const COMPACTO = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const PERCENTUAL = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

export const reais = (v: number) => MOEDA.format(v)
export const reaisCurto = (v: number) => MOEDA_CURTA.format(v)
/** Para eixos de gráfico: "R$ 1,2 mil". */
export const reaisEixo = (v: number) => (Math.abs(v) >= 1000 ? `R$ ${COMPACTO.format(v)}` : MOEDA_CURTA.format(v))
export const percentual = (fracao: number) => PERCENTUAL.format(fracao)
