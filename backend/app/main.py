"""Aplicação FastAPI.  Execute com:  uvicorn app.main:app --reload"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from .db import Base, engine
from .rotas import roteador


@asynccontextmanager
async def ciclo_de_vida(_: FastAPI):
    # Cria as tabelas se não existirem. Em produção, isso seria feito com migrations (Alembic).
    Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="Fluxo · API de finanças pessoais",
    description="Transações, categorias com orçamento e dashboards semanais e mensais.",
    version="0.1.0",
    lifespan=ciclo_de_vida,
)
app.include_router(roteador)


@app.get("/api/saude", tags=["Infra"])
def saude():
    return {"status": "ok"}
