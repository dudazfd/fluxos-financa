"""Endpoints da API."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import esquemas
from .dashboard import montar_dashboard, resumo_mensal
from .db import obter_sessao
from .modelos import Categoria, Tipo, Transacao
from .periodos import Periodo

roteador = APIRouter(prefix="/api")
SessaoDep = Annotated[Session, Depends(obter_sessao)]


def _categoria(sessao: Session, categoria_id: int) -> Categoria:
    categoria = sessao.get(Categoria, categoria_id)
    if categoria is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Categoria {categoria_id} não encontrada")
    return categoria


def _transacao(sessao: Session, transacao_id: int) -> Transacao:
    transacao = sessao.get(Transacao, transacao_id)
    if transacao is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Transação {transacao_id} não encontrada")
    return transacao


def _nome_livre(sessao: Session, nome: str, ignorar_id: int | None = None) -> None:
    existente = sessao.scalar(select(Categoria).where(Categoria.nome == nome))
    if existente is not None and existente.id != ignorar_id:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Já existe uma categoria chamada {nome}")


# ----------------------------------------------------------------- Categorias

@roteador.get("/categorias", response_model=list[esquemas.CategoriaSaida], tags=["Categorias"])
def listar_categorias(sessao: SessaoDep, tipo: Tipo | None = None):
    consulta = select(Categoria).order_by(Categoria.tipo, Categoria.nome)
    if tipo is not None:
        consulta = consulta.where(Categoria.tipo == tipo)
    return sessao.scalars(consulta).all()


@roteador.post("/categorias", response_model=esquemas.CategoriaSaida, status_code=201, tags=["Categorias"])
def criar_categoria(dados: esquemas.CategoriaEntrada, sessao: SessaoDep):
    nome = dados.nome.strip()
    _nome_livre(sessao, nome)
    if dados.tipo is Tipo.RECEITA and dados.orcamento_mensal is not None:
        raise HTTPException(422, "Orçamento só pode ser definido para categorias de despesa")
    categoria = Categoria(nome=nome, tipo=dados.tipo, orcamento_mensal=dados.orcamento_mensal)
    sessao.add(categoria)
    sessao.commit()
    return categoria


@roteador.put("/categorias/{categoria_id}", response_model=esquemas.CategoriaSaida, tags=["Categorias"])
def atualizar_categoria(categoria_id: int, dados: esquemas.CategoriaAtualizacao, sessao: SessaoDep):
    categoria = _categoria(sessao, categoria_id)
    nome = dados.nome.strip()
    _nome_livre(sessao, nome, ignorar_id=categoria_id)
    if categoria.tipo is Tipo.RECEITA and dados.orcamento_mensal is not None:
        raise HTTPException(422, "Orçamento só pode ser definido para categorias de despesa")
    categoria.nome, categoria.orcamento_mensal = nome, dados.orcamento_mensal
    sessao.commit()
    return categoria


@roteador.delete("/categorias/{categoria_id}", status_code=204, tags=["Categorias"])
def excluir_categoria(categoria_id: int, sessao: SessaoDep):
    categoria = _categoria(sessao, categoria_id)
    if sessao.scalar(select(Transacao.id).where(Transacao.categoria_id == categoria_id).limit(1)):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "A categoria tem transações. Mova ou exclua as transações antes.")
    sessao.delete(categoria)
    sessao.commit()
    return Response(status_code=204)


# ----------------------------------------------------------------- Transações

@roteador.get("/transacoes", response_model=list[esquemas.TransacaoSaida], tags=["Transações"])
def listar_transacoes(
    sessao: SessaoDep,
    inicio: date | None = None,
    fim: date | None = None,
    tipo: Tipo | None = None,
    categoria_id: int | None = None,
    busca: Annotated[str | None, Query(max_length=60)] = None,
    limite: Annotated[int, Query(ge=1, le=1000)] = 500,
):
    consulta = select(Transacao).join(Categoria).order_by(Transacao.data.desc(), Transacao.id.desc())
    if inicio:
        consulta = consulta.where(Transacao.data >= inicio)
    if fim:
        consulta = consulta.where(Transacao.data <= fim)
    if tipo:
        consulta = consulta.where(Categoria.tipo == tipo)
    if categoria_id:
        consulta = consulta.where(Transacao.categoria_id == categoria_id)
    if busca:
        consulta = consulta.where(Transacao.descricao.ilike(f"%{busca.strip()}%"))
    return sessao.scalars(consulta.limit(limite)).unique().all()


@roteador.post("/transacoes", response_model=esquemas.TransacaoSaida, status_code=201, tags=["Transações"])
def criar_transacao(dados: esquemas.TransacaoEntrada, sessao: SessaoDep):
    _categoria(sessao, dados.categoria_id)
    transacao = Transacao(**dados.model_dump() | {"descricao": dados.descricao.strip()})
    sessao.add(transacao)
    sessao.commit()
    sessao.refresh(transacao)
    return transacao


@roteador.put("/transacoes/{transacao_id}", response_model=esquemas.TransacaoSaida, tags=["Transações"])
def atualizar_transacao(transacao_id: int, dados: esquemas.TransacaoEntrada, sessao: SessaoDep):
    transacao = _transacao(sessao, transacao_id)
    _categoria(sessao, dados.categoria_id)
    for campo, valor in dados.model_dump().items():
        setattr(transacao, campo, valor)
    transacao.descricao = dados.descricao.strip()
    sessao.commit()
    sessao.refresh(transacao)
    return transacao


@roteador.delete("/transacoes/{transacao_id}", status_code=204, tags=["Transações"])
def excluir_transacao(transacao_id: int, sessao: SessaoDep):
    sessao.delete(_transacao(sessao, transacao_id))
    sessao.commit()
    return Response(status_code=204)


# ----------------------------------------------------------------- Dashboards

@roteador.get("/dashboard", response_model=esquemas.Dashboard, tags=["Dashboards"])
def dashboard(sessao: SessaoDep, periodo: Periodo = Periodo.MES, referencia: date | None = None):
    """Totais, série diária, gastos por categoria e comparação com o período anterior."""
    return montar_dashboard(sessao, periodo, referencia or date.today())


@roteador.get("/resumo-mensal", response_model=list[esquemas.ResumoMes], tags=["Dashboards"])
def resumo(sessao: SessaoDep, referencia: date | None = None,
           meses: Annotated[int, Query(ge=1, le=24)] = 6):
    """Receitas, despesas e saldo dos últimos meses, do mais antigo ao mais recente."""
    return resumo_mensal(sessao, referencia or date.today(), meses)
