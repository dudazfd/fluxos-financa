"""Formatos de entrada e saída da API (Pydantic)."""

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer

from .modelos import Tipo
from .periodos import Periodo

# Guardado como Decimal (exato), enviado no JSON como número.
Dinheiro = Annotated[Decimal, PlainSerializer(lambda v: float(v), return_type=float, when_used="json")]


class CategoriaEntrada(BaseModel):
    nome: str = Field(min_length=1, max_length=60)
    tipo: Tipo
    orcamento_mensal: Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)] | None = None


class CategoriaAtualizacao(BaseModel):
    nome: str = Field(min_length=1, max_length=60)
    orcamento_mensal: Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)] | None = None


class CategoriaSaida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nome: str
    tipo: Tipo
    orcamento_mensal: Dinheiro | None


class TransacaoEntrada(BaseModel):
    descricao: str = Field(min_length=1, max_length=120)
    valor: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
    data: date
    categoria_id: int


class TransacaoSaida(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    descricao: str
    valor: Dinheiro
    data: date
    categoria_id: int
    tipo: Tipo


class Totais(BaseModel):
    receitas: Dinheiro
    despesas: Dinheiro
    saldo: Dinheiro
    # Quanto da receita sobrou (saldo / receitas). Nulo quando não houve receita.
    taxa_poupanca: float | None


class PontoDiario(BaseModel):
    data: date
    receitas: Dinheiro
    despesas: Dinheiro


class GastoCategoria(BaseModel):
    categoria_id: int
    nome: str
    total: Dinheiro
    orcamento: Dinheiro | None  # orçamento proporcional ao período
    percentual_do_total: float


class Dashboard(BaseModel):
    periodo: Periodo
    inicio: date
    fim: date
    inicio_anterior: date
    fim_anterior: date
    totais: Totais
    totais_anterior: Totais
    serie: list[PontoDiario]
    # Despesas acumuladas dia a dia: período atual e anterior (para comparar o ritmo de gasto).
    despesas_acumuladas: list[Dinheiro]
    despesas_acumuladas_anterior: list[Dinheiro]
    por_categoria: list[GastoCategoria]
    maiores_despesas: list[TransacaoSaida]


class ResumoMes(BaseModel):
    inicio: date
    receitas: Dinheiro
    despesas: Dinheiro
    saldo: Dinheiro
