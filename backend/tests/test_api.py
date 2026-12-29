from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, obter_sessao
from app.exemplo import gerar_transacoes, popular
from app.main import app
from app.periodos import Periodo, anterior, limites, meses_ate


@pytest.fixture()
def cliente():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Sessao = sessionmaker(bind=engine, expire_on_commit=False)

    def sessao_teste():
        with Sessao() as s:
            yield s

    app.dependency_overrides[obter_sessao] = sessao_teste
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def criar_categorias(cliente):
    salario = cliente.post("/api/categorias", json={"nome": "Salário", "tipo": "RECEITA"}).json()
    mercado = cliente.post("/api/categorias", json={"nome": "Mercado", "tipo": "DESPESA",
                                                    "orcamento_mensal": 520}).json()
    lazer = cliente.post("/api/categorias", json={"nome": "Lazer", "tipo": "DESPESA"}).json()
    return salario["id"], mercado["id"], lazer["id"]


def transacao(cliente, descricao, valor, data, categoria_id):
    r = cliente.post("/api/transacoes", json={"descricao": descricao, "valor": valor,
                                              "data": data, "categoria_id": categoria_id})
    assert r.status_code == 201, r.text
    return r.json()


# ------------------------------------------------------------------ períodos

def test_semana_vai_de_segunda_a_domingo():
    assert limites(Periodo.SEMANA, date(2026, 12, 17)) == (date(2026, 12, 14), date(2026, 12, 20))


def test_mes_e_mes_anterior_com_fevereiro():
    assert limites(Periodo.MES, date(2028, 2, 10)) == (date(2028, 2, 1), date(2028, 2, 29))
    assert anterior(Periodo.MES, date(2026, 3, 31)) == (date(2026, 2, 1), date(2026, 2, 28))
    assert anterior(Periodo.SEMANA, date(2026, 1, 1)) == (date(2025, 12, 22), date(2025, 12, 28))


def test_meses_ate_atravessa_o_ano():
    meses = meses_ate(date(2026, 2, 15), 3)
    assert [m[0] for m in meses] == [date(2025, 12, 1), date(2026, 1, 1), date(2026, 2, 1)]


# ------------------------------------------------------------------ CRUD

def test_crud_de_transacao(cliente):
    _, mercado, lazer = criar_categorias(cliente)
    t = transacao(cliente, "  Feira  ", 87.5, "2026-12-05", mercado)
    assert t["descricao"] == "Feira" and t["valor"] == 87.5 and t["tipo"] == "DESPESA"

    r = cliente.put(f"/api/transacoes/{t['id']}", json={"descricao": "Cinema", "valor": 40,
                                                       "data": "2026-12-06", "categoria_id": lazer})
    assert r.json()["descricao"] == "Cinema"
    assert cliente.delete(f"/api/transacoes/{t['id']}").status_code == 204
    assert cliente.get(f"/api/transacoes?busca=cinema").json() == []


def test_validacoes(cliente):
    _, mercado, _ = criar_categorias(cliente)
    assert cliente.post("/api/transacoes", json={"descricao": "X", "valor": 0, "data": "2026-12-01",
                                                 "categoria_id": mercado}).status_code == 422
    assert cliente.post("/api/transacoes", json={"descricao": "X", "valor": 10, "data": "2026-12-01",
                                                 "categoria_id": 999}).status_code == 404
    assert cliente.post("/api/categorias", json={"nome": "Mercado", "tipo": "DESPESA"}).status_code == 409
    assert cliente.post("/api/categorias", json={"nome": "Bônus", "tipo": "RECEITA",
                                                 "orcamento_mensal": 10}).status_code == 422


def test_nao_exclui_categoria_com_transacoes(cliente):
    _, mercado, lazer = criar_categorias(cliente)
    transacao(cliente, "Feira", 50, "2026-12-01", mercado)
    assert cliente.delete(f"/api/categorias/{mercado}").status_code == 409
    assert cliente.delete(f"/api/categorias/{lazer}").status_code == 204


def test_filtros_da_listagem(cliente):
    salario, mercado, _ = criar_categorias(cliente)
    transacao(cliente, "Salário", 4000, "2026-12-05", salario)
    transacao(cliente, "Feira", 80, "2026-12-06", mercado)
    transacao(cliente, "Feira antiga", 70, "2026-11-06", mercado)
    assert len(cliente.get("/api/transacoes?tipo=DESPESA").json()) == 2
    assert len(cliente.get("/api/transacoes?inicio=2026-12-01&fim=2026-12-31").json()) == 2
    assert [t["descricao"] for t in cliente.get("/api/transacoes?busca=feira").json()] == ["Feira", "Feira antiga"]


# ------------------------------------------------------------------ dashboards

def test_dashboard_mensal(cliente):
    salario, mercado, lazer = criar_categorias(cliente)
    transacao(cliente, "Salário", 4000, "2026-12-05", salario)
    transacao(cliente, "Feira", 300.10, "2026-12-06", mercado)
    transacao(cliente, "Feira", 250.20, "2026-12-20", mercado)
    transacao(cliente, "Show", 150, "2026-12-20", lazer)
    transacao(cliente, "Feira de novembro", 100, "2026-11-10", mercado)

    d = cliente.get("/api/dashboard?periodo=mes&referencia=2026-12-15").json()
    assert (d["inicio"], d["fim"]) == ("2026-12-01", "2026-12-31")
    assert d["totais"] == {"receitas": 4000.0, "despesas": 700.3, "saldo": 3299.7, "taxa_poupanca": 0.8249}
    assert d["totais_anterior"]["despesas"] == 100.0
    assert len(d["serie"]) == 31
    assert d["serie"][19] == {"data": "2026-12-20", "receitas": 0.0, "despesas": 400.2}
    assert d["despesas_acumuladas"][5] == 300.1 and d["despesas_acumuladas"][-1] == 700.3
    assert len(d["despesas_acumuladas_anterior"]) == 30
    assert [c["nome"] for c in d["por_categoria"]] == ["Mercado", "Lazer"]
    assert d["por_categoria"][0]["orcamento"] == 520.0
    assert d["por_categoria"][0]["percentual_do_total"] == pytest.approx(550.3 / 700.3, abs=1e-4)
    assert d["por_categoria"][1]["orcamento"] is None
    assert d["maiores_despesas"][0]["valor"] == 300.1


def test_dashboard_semanal_converte_orcamento(cliente):
    _, mercado, _ = criar_categorias(cliente)
    transacao(cliente, "Feira", 120, "2026-12-16", mercado)
    d = cliente.get("/api/dashboard?periodo=semana&referencia=2026-12-17").json()
    assert (d["inicio"], d["fim"]) == ("2026-12-14", "2026-12-20")
    assert len(d["serie"]) == 7
    assert d["por_categoria"][0]["orcamento"] == 120.0  # 520 x 12 / 52
    assert d["totais"]["taxa_poupanca"] is None  # sem receitas na semana


def test_resumo_mensal(cliente):
    salario, mercado, _ = criar_categorias(cliente)
    transacao(cliente, "Salário", 4000, "2026-11-05", salario)
    transacao(cliente, "Feira", 500, "2026-11-06", mercado)
    transacao(cliente, "Feira", 200, "2026-12-06", mercado)
    r = cliente.get("/api/resumo-mensal?referencia=2026-12-10&meses=3").json()
    assert [m["inicio"] for m in r] == ["2026-10-01", "2026-11-01", "2026-12-01"]
    assert r[0] == {"inicio": "2026-10-01", "receitas": 0.0, "despesas": 0.0, "saldo": 0.0}
    assert r[1]["saldo"] == 3500.0 and r[2]["saldo"] == -200.0


# ------------------------------------------------------------------ dados de exemplo

def test_dados_de_exemplo_sao_deterministicos_e_ate_hoje():
    hoje = date(2026, 12, 17)
    a, b = gerar_transacoes(hoje), gerar_transacoes(hoje)
    assert a == b and len(a) > 150
    assert max(t[2] for t in a) <= hoje
    assert min(t[2] for t in a) >= date(2026, 7, 1)


def test_popular_e_dashboard_com_exemplo(cliente):
    from app.db import obter_sessao as dep
    sessao = next(app.dependency_overrides[dep]())
    total = popular(sessao, hoje=date(2026, 12, 17))
    assert total > 150
    d = cliente.get("/api/dashboard?periodo=mes&referencia=2026-12-17").json()
    assert d["totais"]["receitas"] >= 4800
    assert len(cliente.get("/api/categorias").json()) == 11


def test_saude(cliente):
    assert cliente.get("/api/saude").json() == {"status": "ok"}
