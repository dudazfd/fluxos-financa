import { useState, type FormEvent } from 'react'
import { api, ApiErro, type Categoria, type Tipo, type Transacao } from '../api'
import { Alerta, Cabecalho, Carregando, Vazio } from '../componentes/comuns'
import { dataCurta, hoje, limites } from '../dominio/datas'
import { reais } from '../dominio/formato'
import { useCarregar } from '../hooks/useCarregar'

interface Formulario {
  id?: number
  descricao: string
  valor: string
  data: string
  categoria_id: string
}

const novoFormulario = (): Formulario => ({ descricao: '', valor: '', data: hoje(), categoria_id: '' })

function SeletorCategoria({ categorias, valor, aoMudar, rotulo, opcional }: {
  categorias: Categoria[]; valor: string; aoMudar: (v: string) => void; rotulo: string; opcional?: boolean
}) {
  return (
    <label className="campo"><span>{rotulo}</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)} required={!opcional}>
        <option value="">{opcional ? 'Todas' : 'Selecione...'}</option>
        {(['DESPESA', 'RECEITA'] as Tipo[]).map((tipo) => (
          <optgroup key={tipo} label={tipo === 'DESPESA' ? 'Despesas' : 'Receitas'}>
            {categorias.filter((c) => c.tipo === tipo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

export function Transacoes() {
  const [mes, setMes] = useState(hoje().slice(0, 7))
  const [tipo, setTipo] = useState<Tipo | ''>('')
  const [categoria, setCategoria] = useState('')
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState<Formulario | null>(null)
  const [erro, setErro] = useState<ApiErro>()
  const [salvando, setSalvando] = useState(false)

  const [inicio, fim] = mes ? limites('mes', `${mes}-01`) : [undefined, undefined]
  const chave = JSON.stringify({ mes, tipo, categoria, busca })
  const { dados, erro: erroCarga, carregando, recarregar } = useCarregar(
    () => Promise.all([
      api.listarCategorias(),
      api.listarTransacoes({ inicio, fim, tipo: tipo || undefined, categoria_id: categoria ? Number(categoria) : undefined, busca }),
    ]),
    chave,
  )
  const [categorias, transacoes] = dados ?? [[], []]
  const nomeCategoria = (id: number) => categorias.find((c) => c.id === id)?.nome ?? '—'
  const receitas = transacoes.filter((t) => t.tipo === 'RECEITA').reduce((s, t) => s + Math.round(t.valor * 100), 0) / 100
  const despesas = transacoes.filter((t) => t.tipo === 'DESPESA').reduce((s, t) => s + Math.round(t.valor * 100), 0) / 100

  function editar(t: Transacao) {
    setErro(undefined)
    setForm({ id: t.id, descricao: t.descricao, valor: String(t.valor), data: t.data, categoria_id: String(t.categoria_id) })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    setErro(undefined)
    setSalvando(true)
    const dadosEnvio = { descricao: form.descricao, valor: Number(form.valor.replace(',', '.')), data: form.data,
      categoria_id: Number(form.categoria_id) }
    try {
      if (form.id) await api.atualizarTransacao(form.id, dadosEnvio)
      else await api.criarTransacao(dadosEnvio)
      setForm(null)
      recarregar()
    } catch (err) {
      setErro(err as ApiErro)
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(t: Transacao) {
    if (!window.confirm(`Excluir "${t.descricao}" de ${reais(t.valor)}?`)) return
    try {
      await api.excluirTransacao(t.id)
      recarregar()
    } catch (err) {
      setErro(err as ApiErro)
    }
  }

  return (
    <>
      <Cabecalho titulo="Transações" subtitulo="Receitas e despesas lançadas"
        acoes={<button type="button" className="botao" onClick={() => { setErro(undefined); setForm(form ? null : novoFormulario()) }}>
          {form ? 'Fechar' : '+ Nova transação'}</button>} />

      {form && (
        <form className="cartao" onSubmit={salvar} aria-label={form.id ? 'Editar transação' : 'Nova transação'}>
          <h2>{form.id ? 'Editar transação' : 'Nova transação'}</h2>
          <div className="campos">
            <label className="campo campo-largo"><span>Descrição</span>
              <input value={form.descricao} maxLength={120} required
                onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></label>
            <label className="campo"><span>Valor (R$)</span>
              <input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.valor} required
                onChange={(e) => setForm({ ...form, valor: e.target.value })} /></label>
            <label className="campo"><span>Data</span>
              <input type="date" value={form.data} required onChange={(e) => setForm({ ...form, data: e.target.value })} /></label>
            <SeletorCategoria categorias={categorias} valor={form.categoria_id} rotulo="Categoria"
              aoMudar={(v) => setForm({ ...form, categoria_id: v })} />
          </div>
          {erro && <Alerta erro={erro} aoFechar={() => setErro(undefined)} />}
          <button type="submit" className="botao" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
        </form>
      )}

      <section className="filtros-linha" aria-label="Filtros">
        <label className="campo"><span>Mês</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
        <label className="campo"><span>Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo | '')}>
            <option value="">Todos</option><option value="RECEITA">Receitas</option><option value="DESPESA">Despesas</option>
          </select></label>
        <SeletorCategoria categorias={categorias} valor={categoria} aoMudar={setCategoria} rotulo="Categoria" opcional />
        <label className="campo campo-busca"><span>Buscar</span>
          <input type="search" value={busca} placeholder="Ex.: mercado" onChange={(e) => setBusca(e.target.value)} /></label>
      </section>

      {!form && erro && <Alerta erro={erro} aoFechar={() => setErro(undefined)} />}
      {erroCarga && <Alerta erro={erroCarga} />}
      {carregando && !dados && <Carregando />}

      {dados && (
        <>
          <p className="totais-filtro">
            {transacoes.length} lançamentos · <span className="receita">+ {reais(receitas)}</span> ·{' '}
            <span className="despesa">− {reais(despesas)}</span> · saldo <b>{reais(receitas - despesas)}</b>
          </p>
          {transacoes.length === 0 ? <Vazio>Nenhuma transação com esses filtros.</Vazio> : (
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th className="num">Valor</th><th aria-label="Ações" /></tr></thead>
                <tbody>
                  {transacoes.map((t) => (
                    <tr key={t.id}>
                      <td className="mono">{dataCurta(t.data)}</td>
                      <td>{t.descricao}</td>
                      <td>{nomeCategoria(t.categoria_id)}</td>
                      <td className={`num ${t.tipo === 'RECEITA' ? 'receita' : 'despesa'}`}>
                        {t.tipo === 'RECEITA' ? '+ ' : '− '}{reais(t.valor)}
                      </td>
                      <td className="num acoes-linha">
                        <button type="button" className="botao botao-fantasma botao-pequeno" onClick={() => editar(t)}
                          aria-label={`Editar ${t.descricao}`}>Editar</button>
                        <button type="button" className="botao botao-fantasma botao-pequeno" onClick={() => excluir(t)}
                          aria-label={`Excluir ${t.descricao}`}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  )
}
