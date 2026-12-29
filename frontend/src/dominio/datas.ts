import type { Periodo } from '../api/tipos'

/**
 * Datas como texto AAAA-MM-DD, igual à API. As contas usam UTC para não
 * sofrer com fuso horário nem com horário de verão.
 * Semana: de segunda a domingo (igual a backend/app/periodos.py).
 */

const DIA_MS = 86_400_000

export const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`)
export const paraIso = (d: Date) => d.toISOString().slice(0, 10)
export const somarDias = (iso: string, n: number) => paraIso(new Date(paraData(iso).getTime() + n * DIA_MS))

export function hoje(agora = new Date()): string {
  const mm = String(agora.getMonth() + 1).padStart(2, '0')
  const dd = String(agora.getDate()).padStart(2, '0')
  return `${agora.getFullYear()}-${mm}-${dd}`
}

const ultimoDiaDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()

export function limites(periodo: Periodo, referencia: string): [string, string] {
  const d = paraData(referencia)
  if (periodo === 'semana') {
    const diaSemana = (d.getUTCDay() + 6) % 7 // segunda = 0
    const inicio = somarDias(referencia, -diaSemana)
    return [inicio, somarDias(inicio, 6)]
  }
  const ano = d.getUTCFullYear()
  const mes = d.getUTCMonth()
  const fim = new Date(Date.UTC(ano, mes, ultimoDiaDoMes(ano, mes)))
  return [paraIso(new Date(Date.UTC(ano, mes, 1))), paraIso(fim)]
}

export function anterior(periodo: Periodo, referencia: string): [string, string] {
  const [inicio] = limites(periodo, referencia)
  return limites(periodo, somarDias(inicio, -1))
}

export function proximo(periodo: Periodo, referencia: string): [string, string] {
  const [, fim] = limites(periodo, referencia)
  return limites(periodo, somarDias(fim, 1))
}

export function dias(inicio: string, fim: string): string[] {
  const total = Math.round((paraData(fim).getTime() - paraData(inicio).getTime()) / DIA_MS) + 1
  return Array.from({ length: total }, (_, i) => somarDias(inicio, i))
}

/** Os `quantidade` meses terminando no mês de `referencia`, do mais antigo ao mais recente. */
export function mesesAte(referencia: string, quantidade: number): [string, string][] {
  const resultado: [string, string][] = []
  let atual = limites('mes', referencia)[0]
  for (let i = 0; i < quantidade; i++) {
    resultado.unshift(limites('mes', atual))
    atual = limites('mes', somarDias(atual, -1))[0]
  }
  return resultado
}

// ---------------------------------------------------------------- textos

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
  'setembro', 'outubro', 'novembro', 'dezembro']
const MESES_CURTOS = MESES.map((m) => m.slice(0, 3))
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const partes = (iso: string) => {
  const d = paraData(iso)
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), ano: d.getUTCFullYear(), semana: d.getUTCDay() }
}

/** "dezembro de 2026" ou "14 – 20 dez 2026" (ou "29 dez – 4 jan 2027"). */
export function rotuloPeriodo(periodo: Periodo, inicio: string, fim: string): string {
  const a = partes(inicio)
  const b = partes(fim)
  if (periodo === 'mes') return `${MESES[a.mes][0].toUpperCase()}${MESES[a.mes].slice(1)} de ${a.ano}`
  if (a.mes === b.mes) return `${a.dia} – ${b.dia} ${MESES_CURTOS[b.mes]} ${b.ano}`
  const anoInicio = a.ano !== b.ano ? ` ${a.ano}` : ''
  return `${a.dia} ${MESES_CURTOS[a.mes]}${anoInicio} – ${b.dia} ${MESES_CURTOS[b.mes]} ${b.ano}`
}

export const rotuloDiaSemana = (iso: string) => {
  const p = partes(iso)
  return `${DIAS_SEMANA[p.semana]} ${p.dia}`
}
export const rotuloDia = (iso: string) => String(partes(iso).dia)
export const rotuloMesCurto = (iso: string) => {
  const p = partes(iso)
  return `${MESES_CURTOS[p.mes]}/${String(p.ano).slice(2)}`
}
export const dataCurta = (iso: string) => {
  const p = partes(iso)
  return `${String(p.dia).padStart(2, '0')}/${String(p.mes + 1).padStart(2, '0')}/${p.ano}`
}
