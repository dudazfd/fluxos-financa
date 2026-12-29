"""Tabelas do banco."""

import enum
from datetime import date
from decimal import Decimal

from sqlalchemy import Date, Enum, ForeignKey, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Tipo(str, enum.Enum):
    RECEITA = "RECEITA"
    DESPESA = "DESPESA"


class Categoria(Base):
    __tablename__ = "categoria"

    id: Mapped[int] = mapped_column(primary_key=True)
    nome: Mapped[str] = mapped_column(String(60), unique=True)
    tipo: Mapped[Tipo] = mapped_column(Enum(Tipo, native_enum=False, length=10))
    # Limite de gasto por mês (só faz sentido para despesas). Nulo = sem orçamento.
    orcamento_mensal: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))

    transacoes: Mapped[list["Transacao"]] = relationship(back_populates="categoria")


class Transacao(Base):
    __tablename__ = "transacao"
    __table_args__ = (Index("ix_transacao_data", "data"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    descricao: Mapped[str] = mapped_column(String(120))
    # Sempre positivo: o sinal vem do tipo da categoria (receita ou despesa).
    valor: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    data: Mapped[date] = mapped_column(Date)
    categoria_id: Mapped[int] = mapped_column(ForeignKey("categoria.id"))

    categoria: Mapped[Categoria] = relationship(back_populates="transacoes", lazy="joined")

    @property
    def tipo(self) -> Tipo:
        return self.categoria.tipo
