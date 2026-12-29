"""Cálculo dos limites de cada período (funções puras, fáceis de testar).

- Semana: de segunda a domingo (padrão ISO, usado no Brasil no calendário comercial).
- Mês: do dia 1 ao último dia do mês.
"""

import calendar
from datetime import date, timedelta
from enum import Enum


class Periodo(str, Enum):
    SEMANA = "semana"
    MES = "mes"


def limites(periodo: Periodo, referencia: date) -> tuple[date, date]:
    """Primeiro e último dia (inclusive) do período que contém `referencia`."""
    if periodo is Periodo.SEMANA:
        inicio = referencia - timedelta(days=referencia.weekday())
        return inicio, inicio + timedelta(days=6)
    ultimo = calendar.monthrange(referencia.year, referencia.month)[1]
    return referencia.replace(day=1), referencia.replace(day=ultimo)


def anterior(periodo: Periodo, referencia: date) -> tuple[date, date]:
    """Limites do período imediatamente anterior."""
    inicio, _ = limites(periodo, referencia)
    return limites(periodo, inicio - timedelta(days=1))


def dias(inicio: date, fim: date) -> list[date]:
    return [inicio + timedelta(days=i) for i in range((fim - inicio).days + 1)]


def meses_ate(referencia: date, quantidade: int) -> list[tuple[date, date]]:
    """Os `quantidade` meses terminando no mês de `referencia`, do mais antigo ao mais recente."""
    resultado = []
    atual = referencia.replace(day=1)
    for _ in range(quantidade):
        resultado.append(limites(Periodo.MES, atual))
        atual = (atual - timedelta(days=1)).replace(day=1)
    return list(reversed(resultado))
