<h1 align="center">Fluxo · Finanças pessoais</h1>

<p align="center">
  <b>Sistema full-stack de finanças pessoais com dashboards semanais e mensais: para onde foi o dinheiro, ritmo de gastos e orçamento por categoria.</b>
</p>

<p align="center">
  <a href="https://dudazfd.github.io/fluxo-financas/"><b>▶ Abrir a demonstração ao vivo</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-MVP-8B5CF6?style=flat-square&labelColor=0D0D12" alt="Status">
  <img src="https://github.com/dudazfd/fluxo-financas/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/Python-FastAPI-0D0D12?style=flat-square&logo=fastapi&logoColor=8B5CF6" alt="FastAPI">
  <img src="https://img.shields.io/badge/SQLAlchemy-0D0D12?style=flat-square&logo=sqlalchemy&logoColor=8B5CF6" alt="SQLAlchemy">
  <img src="https://img.shields.io/badge/React-TypeScript-0D0D12?style=flat-square&logo=react&logoColor=8B5CF6" alt="React">
  <img src="https://img.shields.io/badge/Recharts-0D0D12?style=flat-square&logo=chartdotjs&logoColor=8B5CF6" alt="Recharts">
  <img src="https://img.shields.io/badge/PostgreSQL-0D0D12?style=flat-square&logo=postgresql&logoColor=8B5CF6" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/testes-41-0D0D12?style=flat-square&logo=pytest&logoColor=8B5CF6" alt="41 testes">
</p>

<p align="center">
  <img src="docs/img/painel-mensal.png" alt="Painel mensal do Fluxo" width="860">
</p>

---

## 🎯 Problema

Anotar gastos é fácil; entender o que eles dizem é que é difícil. Uma planilha mostra quanto saiu, mas não responde as perguntas que importam no meio do mês: *estou gastando mais rápido que no mês passado? Em qual categoria já passei do limite? Quanto da minha renda está sobrando?*

## 💡 Solução

O Fluxo registra receitas e despesas e transforma tudo em dashboards que respondem essas perguntas, por **semana** ou por **mês**.

**Dashboards**
- **Indicadores do período:** receitas, despesas, saldo e taxa de poupança, cada um comparado com o período anterior
- **Ritmo de gastos (mensal):** despesas acumuladas dia a dia contra o mês anterior, com uma frase-resumo do tipo *"Até o dia 29, você gastou R$ 4.347,98: R$ 28,29 a menos que no mesmo ponto do mês anterior"*
- **Receitas e despesas por dia (semanal)**
- **Para onde foi o dinheiro:** gasto por categoria com a marca do orçamento e o status *dentro*, *perto do limite* ou *estourado*
- **Últimos 6 meses** e **maiores despesas** do período
- Navegação entre períodos (‹ Hoje ›), sem deixar avançar para o futuro

**Gestão**
- Transações com filtros por mês, tipo, categoria e busca, além de criar, editar e excluir
- Categorias de receita e despesa com **orçamento mensal**; na visão semanal, o orçamento é convertido (mensal × 12 ÷ 52)

**Use no dia a dia, direto pelo link**
- Na página **Meus dados**, **comece do zero** para lançar as suas finanças de verdade, mantendo as categorias e os orçamentos
- **Exporte e importe backups** em JSON para trocar de computador ou se proteger caso os dados do navegador sejam limpos
- Os dados ficam **só no seu navegador**: nada é enviado para a internet
- O app avisa quando faz mais de 7 dias desde o último backup

| Visão semanal | Ritmo de gastos (com dica ao passar o mouse) | No celular |
|---|---|---|
| <img src="docs/img/painel-semanal.png" width="360" alt="Painel semanal"> | <img src="docs/img/ritmo-de-gastos.png" width="360" alt="Ritmo de gastos"> | <img src="docs/img/celular.png" width="150" alt="Versão para celular"> |

> Os dados da demonstração são **fictícios**: 6 meses de uma rotina inventada, gerados sempre até o dia de hoje.

## 🏗️ Arquitetura e Tecnologias

```mermaid
flowchart LR
    subgraph Navegador
        UI[React + TypeScript<br>Recharts] --> A{{Interface Api}}
        A -->|normal| H[fetch /api]
        A -->|demonstração| D[API no navegador<br>mesmas agregações]
    end
    H --> N[nginx ou proxy do Vite]
    N --> F[FastAPI<br>Pydantic]
    F --> S[SQLAlchemy 2<br>GROUP BY no banco]
    S --> DB[(PostgreSQL<br>ou SQLite)]
```

| Camada | Tecnologia | Por que escolhi |
|---|---|---|
| API | Python + FastAPI + Pydantic | Validação automática e documentação interativa em `/docs` |
| Dados | SQLAlchemy 2 + PostgreSQL (SQLite em desenvolvimento) | Agregações em SQL (`GROUP BY`), sem trazer milhares de linhas para a memória |
| Interface | React 19 + TypeScript + Vite | Componentes tipados com os mesmos contratos dos esquemas da API |
| Gráficos | Recharts + barras em HTML | Gráficos interativos; as barras por categoria em HTML ficam mais acessíveis |
| Testes | pytest (13) + Vitest e Testing Library (28) | Regras, endpoints e telas testados nos dois lados |
| Entrega | Docker Compose + GitHub Actions + GitHub Pages | Sistema completo com um comando e demonstração pública |

**Decisões técnicas**
- **Dinheiro sem erro de arredondamento:** `Decimal` no Python e centavos inteiros no TypeScript, porque `0.1 + 0.2` não dá `0.3` em ponto flutuante.
- **Mesmas regras nos dois lados, provadas por teste:** o front e o back têm testes com o mesmo cenário e os mesmos resultados esperados (despesas de R$ 700,30, taxa de poupança de 82,49%).
- **Períodos bem definidos:** semana de segunda a domingo; os testes cobrem ano bissexto, virada de ano e meses de tamanhos diferentes.
- **Gráficos acessíveis:**
  - cores validadas para daltonismo e contraste no fundo escuro;
  - legenda e rótulos diretos, sem depender só da cor;
  - status do orçamento sempre com ícone e texto;
  - **tabela com os dados de cada gráfico** ("Ver dados em tabela").
- **Carregamento sob demanda:** a biblioteca de gráficos só é baixada quando o painel abre (a primeira carga caiu de 724 kB para 277 kB).
- **Uma interface, duas fontes de dados:** as telas dependem só do contrato `Api`, o que permitiu publicar a demonstração sem servidor.
- **Backup seguro:** o arquivo importado é validado por inteiro antes de qualquer mudança; se algo estiver errado, nenhum dado é alterado.

## 📁 Estrutura

```text
fluxo-financas/
├── backend/
│   ├── app/
│   │   ├── main.py        # aplicação FastAPI
│   │   ├── rotas.py       # endpoints
│   │   ├── dashboard.py   # agregações em SQL
│   │   ├── periodos.py    # limites de semana e mês (funções puras)
│   │   ├── modelos.py     # tabelas (SQLAlchemy)
│   │   ├── esquemas.py    # entrada e saída (Pydantic)
│   │   └── exemplo.py     # gerador de dados fictícios
│   └── tests/
├── frontend/
│   └── src/
│       ├── api/           # contrato, cliente HTTP e demonstração
│       ├── dominio/       # datas, agregações, formatação e cores
│       ├── componentes/   # gráficos e componentes comuns
│       └── paginas/       # Painel, Transações, Categorias, Meus dados
└── docker-compose.yml
```

## 🔌 Endpoints principais

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/dashboard?periodo=semana\|mes&referencia=AAAA-MM-DD` | Indicadores, série diária, acumulado, categorias e maiores despesas |
| GET | `/api/resumo-mensal?meses=6` | Receitas, despesas e saldo por mês |
| GET/POST | `/api/transacoes` | Lista (com filtros) e cria transações |
| PUT/DELETE | `/api/transacoes/{id}` | Edita e exclui |
| GET/POST | `/api/categorias` | Lista e cria categorias |
| PUT/DELETE | `/api/categorias/{id}` | Edita nome e orçamento; exclui se não houver transações |

A documentação interativa fica em `http://localhost:8000/docs`.

## 🚀 Como executar

### Só a demonstração (sem back-end)
```bash
cd frontend
npm install
npm run dev:demo
```

### Back-end e front-end separados (desenvolvimento)
```bash
# Terminal 1: API (Python 3.11+)
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
python -m app.exemplo          # gera dados fictícios em SQLite
uvicorn app.main:app --reload  # http://localhost:8000/docs

# Terminal 2: front-end (Node 22+)
cd frontend
npm install
npm run dev                    # http://localhost:5173
```

### Sistema completo com Docker (PostgreSQL)
```bash
cp .env.example .env           # troque a senha
docker compose up --build      # http://localhost:8080
```

### Testes
```bash
cd backend && pytest
cd frontend && npm test && npm run lint
```

## 🧠 Aprendizados

- [Ex.: Fazer agregações no banco com GROUP BY em vez de somar tudo no código]
- [Ex.: Escolher o gráfico pela pergunta: linha acumulada para ritmo, barras para comparar, barra com marca para orçamento]
- [Ex.: Por que dinheiro não pode ser float, e como garantir o mesmo resultado em Python e TypeScript]
- [Ex.: Acessibilidade em gráficos: cor nunca sozinha, tabela de dados e paleta validada para daltonismo]

## 🗺️ Próximos passos

- [ ] Login e várias contas (JWT)
- [ ] Importar extrato bancário em CSV ou OFX
- [ ] Transações recorrentes automáticas
- [ ] Migrations com Alembic
- [ ] Metas de economia com acompanhamento

---

<p align="center">
  Feito por <a href="https://github.com/dudazfd">Duda Santos</a> ·
  <a href="https://www.linkedin.com/in/mariaeduardaferreirasantos">LinkedIn</a>
</p>
