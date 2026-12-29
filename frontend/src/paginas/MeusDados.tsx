import { useRef, useState, type ChangeEvent } from 'react'
import { ApiErro } from '../api'
import { comecarDoZero, exportarBackup, importarBackup, infoDados, restaurarDemo } from '../api/demo'
import { Alerta, Cabecalho } from '../componentes/comuns'
import { dataCurta, hoje } from '../dominio/datas'

function baixarArquivo(conteudo: string, nome: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.click()
  URL.revokeObjectURL(url)
}

const diasDesde = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

export function MeusDados() {
  const [info, setInfo] = useState(infoDados)
  const [mensagem, setMensagem] = useState<string>()
  const [erro, setErro] = useState<ApiErro>()
  const arquivo = useRef<HTMLInputElement>(null)

  function feito(texto: string) {
    setErro(undefined)
    setInfo(infoDados())
    setMensagem(texto)
  }

  function zerar() {
    const aviso = info.origem === 'ficticio'
      ? 'Apagar as transações fictícias e começar com as suas? As categorias e os orçamentos continuam.'
      : `Apagar todas as suas ${info.transacoes} transações? Exporte um backup antes, se quiser guardá-las.`
    if (!window.confirm(aviso)) return
    comecarDoZero()
    feito('Pronto: as transações foram apagadas. Lance as suas em Transações.')
  }

  function exportar() {
    baixarArquivo(exportarBackup(), `fluxo-backup-${hoje()}.json`)
    feito('Backup baixado. Guarde o arquivo em um lugar seguro (ex.: Google Drive ou OneDrive).')
  }

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0]
    e.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!escolhido) return
    if (info.transacoes > 0 && !window.confirm('Importar o backup substitui todos os dados atuais. Continuar?')) return
    try {
      const r = importarBackup(await escolhido.text())
      feito(`Backup importado: ${r.transacoes} transações e ${r.categorias} categorias.`)
    } catch (err) {
      setMensagem(undefined)
      setErro(err instanceof ApiErro ? err : new ApiErro({ status: 0, title: 'Erro', detail: String(err) }))
    }
  }

  function restaurar() {
    if (!window.confirm('Voltar aos dados fictícios? Tudo o que você lançou será apagado.')) return
    restaurarDemo()
    feito('Dados fictícios restaurados.')
  }

  const backupAntigo = info.origem === 'proprio' && info.transacoes > 0
    && (!info.ultimoBackup || diasDesde(info.ultimoBackup) >= 7)

  return (
    <>
      <Cabecalho titulo="Meus dados" subtitulo="Tudo fica salvo só neste navegador. Nada é enviado para a internet." />

      {mensagem && <div className="sucesso" role="status">{mensagem}</div>}
      {erro && <Alerta erro={erro} aoFechar={() => setErro(undefined)} />}

      <section className="cartao situacao-dados" aria-label="Situação dos dados">
        <div><span>Dados atuais</span><strong>{info.origem === 'ficticio' ? 'Fictícios (exemplo)' : 'Seus'}</strong></div>
        <div><span>Transações</span><strong>{info.transacoes}</strong></div>
        <div><span>Categorias</span><strong>{info.categorias}</strong></div>
        <div><span>Último backup</span><strong>{info.ultimoBackup ? dataCurta(info.ultimoBackup.slice(0, 10)) : 'nunca'}</strong></div>
      </section>

      {backupAntigo && (
        <div className="aviso" role="note">
          <b aria-hidden="true">!</b> Faz tempo que você não exporta um backup. Se os dados do navegador forem limpos, as transações se perdem.
        </div>
      )}

      <div className="grade-acoes">
        <section className="cartao acao">
          <h2>Começar do zero</h2>
          <p>Apaga as transações e mantém as categorias e os orçamentos. Use para começar a lançar as suas finanças de verdade.</p>
          <button type="button" className="botao" onClick={zerar}>Começar do zero</button>
        </section>

        <section className="cartao acao">
          <h2>Exportar backup</h2>
          <p>Baixa um arquivo com todas as categorias e transações. Faça isso de vez em quando e sempre antes de trocar de computador.</p>
          <button type="button" className="botao" onClick={exportar}>Exportar backup</button>
        </section>

        <section className="cartao acao">
          <h2>Importar backup</h2>
          <p>Traz de volta um backup exportado antes, em qualquer navegador. Substitui os dados atuais.</p>
          <button type="button" className="botao botao-fantasma" onClick={() => arquivo.current?.click()}>Escolher arquivo...</button>
          <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar}
            aria-label="Arquivo de backup" data-testid="arquivo-backup" />
        </section>

        <section className="cartao acao">
          <h2>Dados fictícios</h2>
          <p>Volta aos 6 meses de exemplo, para explorar os gráficos. Apaga o que você lançou.</p>
          <button type="button" className="botao botao-perigo" onClick={restaurar}>Restaurar dados fictícios</button>
        </section>
      </div>
    </>
  )
}
