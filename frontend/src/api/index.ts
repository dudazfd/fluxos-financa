import { apiDemo } from './demo'
import { apiHttp } from './http'
import type { Api } from './tipos'

/** VITE_MODO_DEMO=true usa a API simulada no navegador (sem back-end). */
export const MODO_DEMO = import.meta.env.VITE_MODO_DEMO === 'true'

export const api: Api = MODO_DEMO ? apiDemo : apiHttp

export * from './tipos'
