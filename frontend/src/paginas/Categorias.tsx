import { useState, type FormEvent } from 'react'
import { api, ApiErro, type Categoria, type Tipo } from '../api'
import { Alerta, Cabecalho, Carregando } from '../componentes/comuns'
import { reais } from '../dominio/formato'
import { useCarregar } from '../hooks/useCarregar'

function LinhaCategoria({ c, aoSalvar, aoExcluir }: {
  c: Categoria
  aoSalvar: (c: Categoria, nome: string, orcamento: number | null) => Promise<void>
  aoExcluir: (c: Categoria) => void
}) {
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(c.nome)
  const [orcamento, setOrcamento] = useState(c.orcamento_mensal?.toString() ?? '')

  if (!editando) {
    return (
      <tr>
        <td>{c.nome}</td>
        {c.tipo === 'DESPESA' && <td className="num">{c.orcamento_mensal === null ? <span className="ajuda-inline">sem orçamento</span> : reais(c.orcamento_mensal)}</td>}
        <td className="num acoes-linha">
          <button type="button" className="botao botao-fantasma botao-pequeno" onClick={() => setEditando(true)}
            aria-label={`Editar ${c.nome}`}>Editar</button>
          <button type="button" className="botao botao-fantasma botao-pequeno" onClick={() => aoExcluir(c)}
            aria-label={`Excluir ${c.nome}`}>Excluir</button>
        </td>
      </tr>
    )
  }
  return (
    <tr>
      <td><input aria-label="Nome" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} /></td>
      {c.tipo === 'DESPESA' && (
        <td><input aria-label="Orçamento mensal" type="number" min="0" step="0.01" value={orcamento}
          placeholder="sem orçamento" onChange={(e) => setOrcamento(e.target.value)} /></td>
      )}
      <td className="num acoes-linha">
        <button type="button" className="botao botao-pequeno"
          onClick={async () => { await aoSalvar(c, nome, orcamento === '' ? null : Number(orcamento)); setEditando(false) }}>
          Salvar</button>
        <button type="button" className="botao botao-fantasma botao-pequeno" onClick={() => setEditando(false)}>Cancelar</button>
      </td>
    </tr>
  )
}

export function Categorias() {
  const { dados, erro: erroCarga, carregando, recarregar } = useCarregar(() => api.listarCategorias(), 'categorias')
  const [erro, setErro] = useState<ApiErro>()
  const [nova, setNova] = useState({ nome: '', tipo: 'DESPESA' as Tipo, orcamento: '' })

  async function salvar(c: Categoria, nome: string, orcamento: number | null) {
    setErro(undefined)
    try {
      await api.atualizarCategoria(c.id, { nome, orcamento_mensal: orcamento })
      recarregar()
    } catch (err) {
      setErro(err as ApiErro)
      throw err
    }
  }

  async function excluir(c: Categoria) {
    if (!window.confirm(`Excluir a categoria ${c.nome}?`)) return
    setErro(undefined)
    try {
      await api.excluirCategoria(c.id)
      recarregar()
    } catch (err) {
      setErro(err as ApiErro)
    }
  }

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(undefined)
    try {
      await api.criarCategoria({ nome: nova.nome, tipo: nova.tipo,
        orcamento_mensal: nova.tipo === 'DESPESA' && nova.orcamento !== '' ? Number(nova.orcamento) : null })
      setNova({ nome: '', tipo: nova.tipo, orcamento: '' })
      recarregar()
    } catch (err) {
      setErro(err as ApiErro)
    }
  }

  const categorias = dados ?? []
  const totalOrcado = categorias.reduce((s, c) => s + (c.orcamento_mensal ?? 0), 0)

  return (
    <>
      <Cabecalho titulo="Categorias" subtitulo={`Orçamento mensal planejado: ${reais(totalOrcado)}`} />
      {erro && <Alerta erro={erro} aoFechar={() => setErro(undefined)} />}
      {erroCarga && <Alerta erro={erroCarga} />}
      {carregando && !dados && <Carregando />}

      <form className="cartao" onSubmit={criar} aria-label="Nova categoria">
        <h2>Nova categoria</h2>
        <div className="campos">
          <label className="campo"><span>Nome</span>
            <input value={nova.nome} maxLength={60} required onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></label>
          <label className="campo"><span>Tipo</span>
            <select value={nova.tipo} onChange={(e) => setNova({ ...nova, tipo: e.target.value as Tipo })}>
              <option value="DESPESA">Despesa</option><option value="RECEITA">Receita</option>
            </select></label>
          {nova.tipo === 'DESPESA' && (
            <label className="campo"><span>Orçamento mensal (opcional)</span>
              <input type="number" min="0" step="0.01" value={nova.orcamento}
                onChange={(e) => setNova({ ...nova, orcamento: e.target.value })} /></label>
          )}
        </div>
        <button type="submit" className="botao">Adicionar</button>
      </form>

      <div className="grade-duas">
        {(['DESPESA', 'RECEITA'] as Tipo[]).map((tipo) => (
          <section key={tipo} className="cartao" aria-label={tipo === 'DESPESA' ? 'Despesas' : 'Receitas'}>
            <h2>{tipo === 'DESPESA' ? 'Despesas' : 'Receitas'}</h2>
            <table className="tabela tabela-compacta">
              <thead><tr><th>Nome</th>{tipo === 'DESPESA' && <th className="num">Orçamento mensal</th>}<th aria-label="Ações" /></tr></thead>
              <tbody>
                {categorias.filter((c) => c.tipo === tipo).map((c) => (
                  <LinhaCategoria key={`${c.id}:${c.nome}:${c.orcamento_mensal}`} c={c} aoSalvar={salvar} aoExcluir={excluir} />
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  )
}
