import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { ApiErro } from '../api/tipos'

interface Resultado<T> {
  id: string
  dados?: T
  erro?: ApiErro
}

/**
 * Executa uma chamada assíncrona e controla carregamento, erro e recarga.
 * `chave` identifica a consulta: quando ela muda (ex.: outro filtro), busca de novo.
 */
export function useCarregar<T>(buscar: () => Promise<T>, chave: string) {
  const [versao, setVersao] = useState(0)
  const [resultado, setResultado] = useState<Resultado<T>>()
  const id = `${chave}#${versao}`

  // Sempre usa a versão mais recente de `buscar`, sem precisar dela nas dependências.
  const executar = useEffectEvent(() => buscar())

  useEffect(() => {
    let ativo = true
    executar()
      .then((dados) => {
        if (ativo) setResultado({ id, dados })
      })
      .catch((erro: unknown) => {
        const apiErro = erro instanceof ApiErro ? erro
          : new ApiErro({ status: 0, title: 'Erro inesperado', detail: String(erro) })
        if (ativo) setResultado({ id, erro: apiErro })
      })
    return () => {
      ativo = false
    }
  }, [id])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])
  const atual = resultado?.id === id ? resultado : undefined

  return {
    // Mantém os dados anteriores na tela enquanto recarrega (sem "piscar").
    dados: atual?.dados ?? resultado?.dados,
    erro: atual?.erro,
    carregando: !atual,
    recarregar,
  }
}
