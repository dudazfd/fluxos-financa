import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { restaurarDemo } from '../api/demo'
import { Rotas } from '../App'

const abrir = (rota: string) => render(<MemoryRouter initialEntries={[rota]}><Rotas /></MemoryRouter>)

describe('telas', () => {
  beforeEach(() => restaurarDemo())

  it('painel mensal mostra indicadores, categorias e alterna para a semana', async () => {
    const usuario = userEvent.setup()
    abrir('/')
    const indicadores = await screen.findByRole('region', { name: 'Indicadores do período' })
    expect(within(indicadores).getByText('Receitas')).toBeInTheDocument()
    expect(within(indicadores).getByText('Taxa de poupança')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Ritmo de gastos' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Últimos 6 meses' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Para onde foi o dinheiro' })).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Semana' }))
    expect(await screen.findByRole('region', { name: 'Receitas e despesas por dia' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Últimos 6 meses' })).not.toBeInTheDocument()
  })

  it('navega para o mês anterior e não deixa avançar além de hoje', async () => {
    const usuario = userEvent.setup()
    abrir('/')
    await screen.findByRole('region', { name: 'Indicadores do período' })
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Hoje' })).toBeDisabled()
    await usuario.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Hoje' })).toBeEnabled()
  })

  it('cadastra uma transação e ela aparece na lista', async () => {
    const usuario = userEvent.setup()
    abrir('/transacoes')
    await usuario.click(await screen.findByRole('button', { name: '+ Nova transação' }))
    const form = screen.getByRole('form', { name: 'Nova transação' })
    await usuario.type(within(form).getByLabelText('Descrição'), 'Show de rock')
    await usuario.type(within(form).getByLabelText('Valor (R$)'), '180')
    await usuario.selectOptions(within(form).getByLabelText('Categoria'), 'Lazer')
    await usuario.click(within(form).getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Show de rock')).toBeInTheDocument()
  })

  it('edita o orçamento de uma categoria', async () => {
    const usuario = userEvent.setup()
    abrir('/categorias')
    await usuario.click(await screen.findByRole('button', { name: 'Editar Lazer' }))
    const orcamento = screen.getByLabelText('Orçamento mensal')
    await usuario.clear(orcamento)
    await usuario.type(orcamento, '450')
    await usuario.click(screen.getByRole('button', { name: 'Salvar' }))
    const valor = await screen.findByText(/450,00/)
    expect(valor.closest('tr')).toHaveTextContent('Lazer')
  })
})

describe('meus dados', () => {
  beforeEach(() => restaurarDemo())

  it('começa do zero, o painel avisa que não há lançamentos e importa um backup', async () => {
    const usuario = userEvent.setup()
    window.confirm = () => true
    abrir('/meus-dados')
    expect(screen.getByText('Fictícios (exemplo)')).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Começar do zero' }))
    expect(screen.getByRole('status')).toHaveTextContent('as transações foram apagadas')
    const situacao = screen.getByRole('region', { name: 'Situação dos dados' })
    expect(within(situacao).getByText('Seus')).toBeInTheDocument()
    expect(within(situacao).getByText('0')).toBeInTheDocument()
    expect(screen.getByText('Salvo neste navegador')).toBeInTheDocument() // barra lateral atualiza na hora

    const backup = JSON.stringify({ formato: 'fluxo-backup', versao: 1, exportado_em: '2026-12-20T12:00:00Z',
      categorias: [{ id: 1, nome: 'Salário', tipo: 'RECEITA', orcamento_mensal: null }],
      transacoes: [{ id: 1, descricao: 'Salário', valor: 3000, data: '2026-12-05', categoria_id: 1 }] })
    await usuario.upload(screen.getByTestId('arquivo-backup'), new File([backup], 'backup.json', { type: 'application/json' }))
    expect(await screen.findByText('Backup importado: 1 transações e 1 categorias.')).toBeInTheDocument()
  })

  it('mostra erro claro para um arquivo que não é backup', async () => {
    const usuario = userEvent.setup()
    window.confirm = () => true
    abrir('/meus-dados')
    await usuario.upload(screen.getByTestId('arquivo-backup'), new File(['{"a":1}'], 'x.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Este arquivo não é um backup do Fluxo.')
  })
})
