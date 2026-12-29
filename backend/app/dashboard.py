"""Agregações dos dashboards, feitas no banco com SQL (GROUP BY)."""

from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import esquemas
from .modelos import Categoria, Tipo, Transacao
from .periodos import Periodo, anterior, dias, limites, meses_ate

ZERO = Decimal("0.00")
CENTAVO = Decimal("0.01")


def _somas_por_dia(sessao: Session, inicio: date, fim: date) -> dict[tuple[date, Tipo], Decimal]:
    consulta = (
        select(Transacao.data, Categoria.tipo, func.sum(Transacao.valor))
        .join(Categoria)
        .where(Transacao.data.between(inicio, fim))
        .group_by(Transacao.data, Categoria.tipo)
    )
    return {(d, t): Decimal(str(s)).quantize(CENTAVO) for d, t, s in sessao.execute(consulta)}


def _totais(somas: dict[tuple[date, Tipo], Decimal]) -> esquemas.Totais:
    receitas = sum((v for (_, t), v in somas.items() if t is Tipo.RECEITA), ZERO)
    despesas = sum((v for (_, t), v in somas.items() if t is Tipo.DESPESA), ZERO)
    saldo = receitas - despesas
    taxa = round(float(saldo / receitas), 4) if receitas > 0 else None
    return esquemas.Totais(receitas=receitas, despesas=despesas, saldo=saldo, taxa_poupanca=taxa)


def _acumulado(somas: dict[tuple[date, Tipo], Decimal], inicio: date, fim: date) -> list[Decimal]:
    total, resultado = ZERO, []
    for d in dias(inicio, fim):
        total += somas.get((d, Tipo.DESPESA), ZERO)
        resultado.append(total)
    return resultado


def _orcamento_do_periodo(mensal: Decimal | None, periodo: Periodo) -> Decimal | None:
    """Orçamento mensal convertido para o período (semana = mensal x 12 / 52)."""
    if mensal is None:
        return None
    if periodo is Periodo.SEMANA:
        return (mensal * 12 / 52).quantize(CENTAVO, rounding=ROUND_HALF_EVEN)
    return mensal


def montar_dashboard(sessao: Session, periodo: Periodo, referencia: date) -> esquemas.Dashboard:
    inicio, fim = limites(periodo, referencia)
    inicio_ant, fim_ant = anterior(periodo, referencia)
    somas = _somas_por_dia(sessao, inicio, fim)
    somas_ant = _somas_por_dia(sessao, inicio_ant, fim_ant)

    serie = [
        esquemas.PontoDiario(data=d, receitas=somas.get((d, Tipo.RECEITA), ZERO),
                             despesas=somas.get((d, Tipo.DESPESA), ZERO))
        for d in dias(inicio, fim)
    ]

    por_cat = sessao.execute(
        select(Categoria.id, Categoria.nome, Categoria.orcamento_mensal, func.sum(Transacao.valor))
        .join(Transacao)
        .where(Categoria.tipo == Tipo.DESPESA, Transacao.data.between(inicio, fim))
        .group_by(Categoria.id, Categoria.nome, Categoria.orcamento_mensal)
        .order_by(func.sum(Transacao.valor).desc())
    ).all()
    total_despesas = sum((Decimal(str(s)) for *_, s in por_cat), ZERO)
    por_categoria = [
        esquemas.GastoCategoria(
            categoria_id=cid, nome=nome, total=Decimal(str(soma)).quantize(CENTAVO),
            orcamento=_orcamento_do_periodo(orc, periodo),
            percentual_do_total=round(float(Decimal(str(soma)) / total_despesas), 4) if total_despesas else 0.0,
        )
        for cid, nome, orc, soma in por_cat
    ]

    maiores = sessao.scalars(
        select(Transacao).join(Categoria)
        .where(Categoria.tipo == Tipo.DESPESA, Transacao.data.between(inicio, fim))
        .order_by(Transacao.valor.desc(), Transacao.data.desc()).limit(5)
    ).all()

    return esquemas.Dashboard(
        periodo=periodo, inicio=inicio, fim=fim, inicio_anterior=inicio_ant, fim_anterior=fim_ant,
        totais=_totais(somas), totais_anterior=_totais(somas_ant), serie=serie,
        despesas_acumuladas=_acumulado(somas, inicio, fim),
        despesas_acumuladas_anterior=_acumulado(somas_ant, inicio_ant, fim_ant),
        por_categoria=por_categoria,
        maiores_despesas=[esquemas.TransacaoSaida.model_validate(t) for t in maiores],
    )


def resumo_mensal(sessao: Session, referencia: date, quantidade: int) -> list[esquemas.ResumoMes]:
    """Receitas, despesas e saldo dos últimos meses (uma única consulta agrupada por dia)."""
    meses = meses_ate(referencia, quantidade)
    somas = _somas_por_dia(sessao, meses[0][0], meses[-1][1])
    por_mes: dict[tuple[int, int], dict[Tipo, Decimal]] = defaultdict(lambda: defaultdict(lambda: ZERO))
    for (dia, tipo), valor in somas.items():
        por_mes[(dia.year, dia.month)][tipo] += valor
    resultado = []
    for inicio, _ in meses:
        valores = por_mes[(inicio.year, inicio.month)]
        receitas, despesas = valores[Tipo.RECEITA], valores[Tipo.DESPESA]
        resultado.append(esquemas.ResumoMes(inicio=inicio, receitas=receitas, despesas=despesas,
                                            saldo=receitas - despesas))
    return resultado
