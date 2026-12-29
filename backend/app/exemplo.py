"""Gera 6 meses de dados FICTÍCIOS para demonstração.

    python -m app.exemplo            # cria as tabelas e preenche (se estiverem vazias)
    python -m app.exemplo --recriar  # apaga tudo e gera de novo

O gerador usa uma semente fixa: os valores são sempre os mesmos para as
mesmas datas, e as datas acompanham o dia de hoje.
"""

import argparse
import random
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Base, SessionLocal, engine
from .modelos import Categoria, Tipo, Transacao
from .periodos import dias, meses_ate

CATEGORIAS = [
    ("Salário", Tipo.RECEITA, None),
    ("Freelas", Tipo.RECEITA, None),
    ("Moradia", Tipo.DESPESA, "1500"),
    ("Mercado", Tipo.DESPESA, "900"),
    ("Educação", Tipo.DESPESA, "950"),
    ("Contas da casa", Tipo.DESPESA, "380"),
    ("Restaurantes", Tipo.DESPESA, "400"),
    ("Transporte", Tipo.DESPESA, "350"),
    ("Lazer", Tipo.DESPESA, "300"),
    ("Saúde", Tipo.DESPESA, "250"),
    ("Assinaturas", Tipo.DESPESA, "120"),
]


def _valor(rng: random.Random, minimo: float, maximo: float) -> Decimal:
    return Decimal(str(round(rng.uniform(minimo, maximo), 2)))


def gerar_transacoes(hoje: date, semente: int = 42) -> list[tuple[str, Decimal, date, str]]:
    """Lista de (descrição, valor, data, nome da categoria), do mais antigo até hoje."""
    rng = random.Random(semente)
    itens: list[tuple[str, Decimal, date, str]] = []

    def adicionar(descricao: str, valor: Decimal, dia: date, categoria: str) -> None:
        if dia <= hoje:
            itens.append((descricao, valor, dia, categoria))

    for inicio, fim in meses_ate(hoje, 6):
        dia_n = lambda n: inicio.replace(day=min(n, fim.day))  # noqa: E731
        adicionar("Salário", Decimal("4800.00"), dia_n(5), "Salário")
        adicionar("Aluguel", Decimal("1350.00"), dia_n(5), "Moradia")
        adicionar("Mensalidade da faculdade", Decimal("890.00"), dia_n(8), "Educação")
        adicionar("Conta de luz", _valor(rng, 110, 185), dia_n(10), "Contas da casa")
        adicionar("Internet", Decimal("99.90"), dia_n(12), "Contas da casa")
        adicionar("Plano de celular", Decimal("59.90"), dia_n(15), "Contas da casa")
        adicionar("Streaming de vídeo", Decimal("39.90"), dia_n(3), "Assinaturas")
        adicionar("Streaming de música", Decimal("21.90"), dia_n(20), "Assinaturas")
        adicionar("Farmácia", _valor(rng, 40, 150), dia_n(rng.randint(1, 28)), "Saúde")
        if rng.random() < 0.5:
            adicionar("Projeto freela", _valor(rng, 300, 900), dia_n(rng.randint(10, 26)), "Freelas")
        if inicio.month == 12:  # fim de ano: mais gastos com lazer e presentes
            adicionar("Presentes de fim de ano", _valor(rng, 250, 420), dia_n(18), "Lazer")

        for dia in dias(inicio, fim):
            semana = dia.weekday()
            if semana == 5:
                adicionar("Mercado da semana", _valor(rng, 140, 270), dia, "Mercado")
            if semana < 5 and rng.random() < 0.35:
                adicionar("Corrida de aplicativo", _valor(rng, 14, 42), dia, "Transporte")
            if semana in (4, 5, 6) and rng.random() < 0.45:
                adicionar("Restaurante", _valor(rng, 28, 95), dia, "Restaurantes")
            if semana == 6 and rng.random() < 0.4:
                adicionar("Cinema e passeio", _valor(rng, 45, 160), dia, "Lazer")
            if rng.random() < 0.06:
                adicionar("Padaria", _valor(rng, 12, 35), dia, "Mercado")

    return sorted(itens, key=lambda i: i[2])


def popular(sessao: Session, hoje: date | None = None) -> int:
    hoje = hoje or date.today()
    categorias = {}
    for nome, tipo, orcamento in CATEGORIAS:
        categoria = Categoria(nome=nome, tipo=tipo, orcamento_mensal=Decimal(orcamento) if orcamento else None)
        sessao.add(categoria)
        categorias[nome] = categoria
    sessao.flush()
    transacoes = gerar_transacoes(hoje)
    sessao.add_all(Transacao(descricao=d, valor=v, data=dt, categoria_id=categorias[c].id)
                   for d, v, dt, c in transacoes)
    sessao.commit()
    return len(transacoes)


def main() -> None:
    parser = argparse.ArgumentParser(description="Gera dados fictícios para o Fluxo")
    parser.add_argument("--recriar", action="store_true", help="Apaga os dados existentes antes")
    args = parser.parse_args()
    if args.recriar:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as sessao:
        if sessao.scalar(select(Categoria.id).limit(1)):
            print("O banco já tem dados. Use --recriar para gerar de novo.")
            return
        total = popular(sessao)
    print(f"{total} transações fictícias criadas ({date.today() - timedelta(days=180):%m/%Y} até hoje).")


if __name__ == "__main__":
    main()
