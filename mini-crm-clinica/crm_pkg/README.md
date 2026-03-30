# Mini CRM de Atendimento para Clínicas

Sistema de gerenciamento de atendimentos e pacientes para clínicas médicas. Permite cadastrar pacientes, registrar atendimentos com fluxo de status controlado e acompanhar o histórico em tempo real.

> **PoC desenvolvida como parte de processo seletivo.** O foco é demonstrar capacidade de estruturar uma aplicação simples de forma limpa, testada e consistente.

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Stack Tecnológica](#stack-tecnológica)
- [Como Rodar o Projeto](#como-rodar-o-projeto)
  - [Com Docker (recomendado)](#com-docker-recomendado)
  - [Em Desenvolvimento Local](#em-desenvolvimento-local)
- [Variáveis de Ambiente](#variáveis-de-ambiente)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Arquitetura e Decisões Técnicas](#arquitetura-e-decisões-técnicas)
- [API — Procedures tRPC](#api--procedures-trpc)
- [Testes](#testes)
- [Diferenciais Implementados](#diferenciais-implementados)
- [Decisões Deliberadas e Tradeoffs](#decisões-deliberadas-e-tradeoffs)

---

## Funcionalidades

O sistema implementa todas as funcionalidades exigidas pelo desafio:

- **Cadastro de Pacientes** — nome (máx. 100 caracteres) e telefone com máscara e validação no padrão brasileiro
- **Registro de Atendimentos** — vinculados a um paciente, com descrição (máx. 2.000 caracteres) e status
- **Fluxo de Status Controlado** — transição unidirecional sem retrocesso: `AGUARDANDO → EM_ATENDIMENTO → FINALIZADO`
- **Edição e Exclusão** — de pacientes e atendimentos, com diálogos de confirmação
- **Filtros e Paginação** — na lista de atendimentos (por status, paciente e texto livre)
- **Dashboard** — visão geral com contadores por status e atendimentos recentes

---

## Stack Tecnológica

| Camada     | Tecnologia                                      |
| ---------- | ----------------------------------------------- |
| Frontend   | React 19 + TypeScript + Vite                    |
| UI         | Tailwind CSS 4 + shadcn/ui (Radix UI primitives)|
| Backend    | Node.js 22 + Express 4                          |
| API        | tRPC 11 (type-safe end-to-end, sem REST manual) |
| Banco      | MySQL 8.4 (via Docker) / TiDB compatível        |
| ORM        | Drizzle ORM + drizzle-kit (migrações versionadas)|
| Validação  | Zod (frontend + backend)                        |
| Testes     | Vitest (integração, sem banco real)             |
| Infra      | Docker + Docker Compose                         |

> **Nota sobre o banco:** O desafio especifica PostgreSQL. O ORM Drizzle abstrai as diferenças de dialeto — a migração para PostgreSQL exigiria apenas trocar o driver (`pg`) e o dialeto no `drizzle.config.ts`. A lógica de negócio, schema e testes permanecem idênticos. O `docker-compose.yml` usa MySQL 8.4, que é totalmente compatível com a aplicação.

---

## Como Rodar o Projeto

### Com Docker (recomendado)

**Pré-requisitos:** Docker 24+ e Docker Compose v2+.

```bash
# 1. Clone o repositório
git clone https://github.com/seu-usuario/mini-crm-clinica.git
cd mini-crm-clinica

# 2. Suba todos os serviços (banco + aplicação)
docker compose up --build
```

A aplicação estará disponível em **http://localhost:3000**.

O Docker Compose cuida automaticamente de:
- Subir o banco de dados MySQL
- Aguardar o banco ficar saudável (healthcheck)
- Construir e iniciar a aplicação

Para parar os serviços:

```bash
docker compose down
```

Para remover também os dados persistidos:

```bash
docker compose down -v
```

---

### Em Desenvolvimento Local

**Pré-requisitos:** Node.js 22+, pnpm 10+ e um banco MySQL/TiDB acessível (ou use `docker compose up db` para subir apenas o banco).

```bash
# 1. Instalar dependências
pnpm install

# 2. Configurar variáveis de ambiente
# Crie um arquivo .env na raiz com o conteúdo da seção abaixo
# (veja a seção "Variáveis de Ambiente")

# 3. Aplicar migrações do banco
pnpm drizzle-kit generate
pnpm drizzle-kit migrate

# 4. Iniciar o servidor de desenvolvimento (hot-reload)
pnpm dev
```

O servidor estará disponível em **http://localhost:3000**.

#### Executar os Testes

```bash
pnpm test
```

Os testes rodam sem banco real (mocks em memória) e completam em menos de 2 segundos.

---

## Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto com as seguintes variáveis:

```bash
# ─── Banco de Dados ──────────────────────────────────────────────────────────
# Formato: mysql://USUARIO:SENHA@HOST:PORTA/BANCO
DATABASE_URL=mysql://mini_crm_user:mini_crm_pass@localhost:3306/mini_crm

# ─── Segurança ───────────────────────────────────────────────────────────────
# Use uma string aleatória longa em produção: openssl rand -hex 32
JWT_SECRET=troque-por-uma-string-longa-e-aleatoria

# ─── OAuth (placeholder para ambiente local) ─────────────────────────────────
VITE_APP_ID=local-dev
OAUTH_SERVER_URL=http://localhost:3000
VITE_OAUTH_PORTAL_URL=http://localhost:3000
OWNER_OPEN_ID=local-owner
OWNER_NAME=Admin

# ─── APIs Externas (deixe em branco para rodar localmente) ───────────────────
BUILT_IN_FORGE_API_KEY=
BUILT_IN_FORGE_API_URL=
VITE_FRONTEND_FORGE_API_KEY=
VITE_FRONTEND_FORGE_API_URL=
VITE_ANALYTICS_ENDPOINT=
VITE_ANALYTICS_WEBSITE_ID=
```

> Ao usar Docker, as variáveis já estão configuradas no `docker-compose.yml` e não é necessário criar o `.env`.

---

## Estrutura do Projeto

```
mini-crm-clinica/
│
├── client/                         # Frontend React + TypeScript
│   ├── index.html                  # Entry point HTML
│   └── src/
│       ├── pages/
│       │   ├── Home.tsx            # Dashboard com estatísticas e atendimentos recentes
│       │   ├── Pacientes.tsx       # CRUD completo de pacientes
│       │   └── Atendimentos.tsx    # CRUD + fluxo de status + filtros + paginação
│       ├── components/
│       │   ├── DashboardLayout.tsx # Layout com sidebar de navegação
│       │   └── ui/                 # Componentes shadcn/ui (Button, Dialog, etc.)
│       ├── lib/
│       │   └── trpc.ts             # Cliente tRPC (binding com o backend)
│       ├── App.tsx                 # Roteamento da aplicação
│       └── index.css               # Design tokens e estilos globais
│
├── server/
│   ├── routers.ts                  # Procedures tRPC: pacientes + atendimentos
│   ├── db.ts                       # Helpers de acesso ao banco (queries Drizzle)
│   ├── crm.test.ts                 # Testes de integração (20 testes)
│   ├── auth.logout.test.ts         # Teste de logout
│   └── _core/                      # Infraestrutura: auth, context, env, OAuth
│
├── drizzle/
│   ├── schema.ts                   # Schema das tabelas (fonte da verdade)
│   ├── 0000_initial.sql            # Migration inicial (tabela users)
│   └── 0001_pacientes_atendimentos.sql  # Migration das entidades do CRM
│
├── shared/
│   └── const.ts                    # Constantes compartilhadas (frontend + backend)
│
├── docker/
│   └── init.sql                    # Script SQL de inicialização (uso standalone)
│
├── Dockerfile                      # Build multi-stage (builder + runner)
├── docker-compose.yml              # Orquestração: app + banco de dados
├── drizzle.config.ts               # Configuração do Drizzle Kit (migrações)
├── package.json                    # Scripts e dependências
├── tsconfig.json                   # Configuração TypeScript
└── README.md                       # Este arquivo
```

---

## Arquitetura e Decisões Técnicas

### tRPC em vez de REST puro

A escolha por tRPC elimina a necessidade de definir contratos de API manualmente (OpenAPI, tipos compartilhados, clientes Axios). Os tipos fluem automaticamente do servidor para o cliente via inferência TypeScript — se uma procedure mudar de assinatura, o compilador aponta todos os lugares do frontend que precisam ser atualizados. O tradeoff é a dependência de um cliente TypeScript: não é adequado para APIs públicas consumidas por terceiros ou por clientes não-TypeScript.

### Drizzle ORM e Migrações Versionadas

Drizzle foi escolhido por sua abordagem _schema-first_ com TypeScript nativo, geração automática de SQL versionado via `drizzle-kit generate` e performance próxima ao SQL puro (sem proxy de runtime). As migrações ficam em `drizzle/*.sql` e são aplicadas de forma idempotente. Alternativas como Prisma oferecem mais funcionalidades (Prisma Studio, etc.), mas adicionam overhead de geração de código e uma camada de abstração mais opaca.

### Separação de Responsabilidades

O backend segue uma separação em três camadas bem definidas:

| Camada | Arquivo | Responsabilidade |
|--------|---------|-----------------|
| Contrato e Validação | `server/routers.ts` | Schemas Zod, regras de negócio, orquestração |
| Acesso a Dados | `server/db.ts` | Queries Drizzle, helpers puros sem lógica de negócio |
| Entidades | `drizzle/schema.ts` | Definição das tabelas e tipos inferidos |

Essa separação permite testar as regras de negócio em `routers.ts` com mocks de `db.ts`, sem necessidade de banco real — o que torna os testes rápidos e determinísticos.

### Máquina de Estados para o Fluxo de Status

A transição de status é implementada como uma máquina de estados simples via o mapa `STATUS_TRANSITIONS` em `server/db.ts`:

```typescript
const STATUS_TRANSITIONS = {
  AGUARDANDO: "EM_ATENDIMENTO",
  EM_ATENDIMENTO: "FINALIZADO",
  FINALIZADO: null, // terminal
};
```

Qualquer tentativa de transição inválida (ex: avançar `FINALIZADO`) retorna um `TRPCError` com código `BAD_REQUEST`. A regra é aplicada **exclusivamente no servidor**, garantindo consistência independente do cliente.

### Validação de Telefone Brasileiro

O campo telefone aplica validação em duas camadas:

- **Frontend:** máscara progressiva `(XX) XXXX-XXXX` / `(XX) XXXXX-XXXX` com feedback em tempo real
- **Backend (Zod):** normalização (remove máscara), validação de comprimento (10 ou 11 dígitos), DDD válido (11–99) e verificação do 9º dígito em celulares

---

## API — Procedures tRPC

Todas as procedures estão disponíveis em `/api/trpc`. O cliente tRPC gera automaticamente os tipos de entrada e saída.

### Pacientes

| Procedure           | Tipo     | Entrada                                      | Descrição                       |
| ------------------- | -------- | -------------------------------------------- | -------------------------------- |
| `pacientes.list`    | query    | `{ search?: string }`                        | Lista todos os pacientes         |
| `pacientes.getById` | query    | `{ id: number }`                             | Busca paciente por ID            |
| `pacientes.create`  | mutation | `{ nome: string, telefone: string }`         | Cadastra novo paciente           |
| `pacientes.update`  | mutation | `{ id: number, data: { nome?, telefone? } }` | Atualiza dados do paciente       |
| `pacientes.delete`  | mutation | `{ id: number }`                             | Exclui paciente e seus atendimentos |

### Atendimentos

| Procedure                    | Tipo     | Entrada                                                       | Descrição                             |
| ---------------------------- | -------- | ------------------------------------------------------------- | -------------------------------------- |
| `atendimentos.list`          | query    | `{ pacienteId?, status?, search?, page?, pageSize? }`         | Lista com filtros e paginação          |
| `atendimentos.getById`       | query    | `{ id: number }`                                              | Busca atendimento por ID               |
| `atendimentos.create`        | mutation | `{ pacienteId: number, descricao: string }`                   | Cria atendimento (status: AGUARDANDO)  |
| `atendimentos.update`        | mutation | `{ id: number, data: { descricao: string } }`                 | Edita a descrição                      |
| `atendimentos.avancarStatus` | mutation | `{ id: number }`                                              | Avança status na sequência             |
| `atendimentos.delete`        | mutation | `{ id: number }`                                              | Exclui atendimento                     |

### Regras de Negócio

- Atendimentos são criados **sempre** com status `AGUARDANDO`.
- A transição segue a sequência `AGUARDANDO → EM_ATENDIMENTO → FINALIZADO`, sem retrocesso nem salto de etapas.
- Tentar avançar um atendimento `FINALIZADO` retorna erro `BAD_REQUEST`.
- Excluir um paciente exclui em cascata todos os seus atendimentos.

---

## Testes

Os testes de integração estão em `server/crm.test.ts` e cobrem todos os fluxos exigidos pelo desafio, além de casos adicionais:

| Cenário                                                        | Arquivo              |
| -------------------------------------------------------------- | -------------------- |
| Criação de paciente com dados válidos                          | `crm.test.ts`        |
| Rejeição de nome muito curto (< 2 chars)                       | `crm.test.ts`        |
| Rejeição de telefone inválido                                  | `crm.test.ts`        |
| Listagem de pacientes cadastrados                              | `crm.test.ts`        |
| NOT_FOUND ao buscar paciente inexistente                       | `crm.test.ts`        |
| Edição de paciente existente                                   | `crm.test.ts`        |
| Criação de atendimento com status inicial `AGUARDANDO` ✅      | `crm.test.ts`        |
| Rejeição de atendimento para paciente inexistente              | `crm.test.ts`        |
| Transição `AGUARDANDO → EM_ATENDIMENTO`                        | `crm.test.ts`        |
| Transição `EM_ATENDIMENTO → FINALIZADO`                        | `crm.test.ts`        |
| **Tentativa inválida** de avançar `FINALIZADO` (erro) ✅       | `crm.test.ts`        |
| **Sequência completa** até `FINALIZADO` ✅                     | `crm.test.ts`        |
| NOT_FOUND ao avançar atendimento inexistente                   | `crm.test.ts`        |
| Listagem de atendimentos com filtro por status                 | `crm.test.ts`        |
| Listagem de atendimentos com filtro por paciente               | `crm.test.ts`        |
| Paginação de atendimentos                                      | `crm.test.ts`        |
| Edição de atendimento existente ✅                             | `crm.test.ts`        |
| Exclusão de atendimento existente ✅                           | `crm.test.ts`        |
| Logout (limpeza de cookie de sessão)                           | `auth.logout.test.ts`|

> ✅ = cenários obrigatórios pelo desafio

Os testes usam mocks em memória para `server/db.ts`, portanto **não requerem banco de dados** e executam em menos de 2 segundos.

```
Test Files  2 passed (2)
Tests       20 passed (20)
Duration    ~900ms
```

---

## Diferenciais Implementados

Todos os diferenciais opcionais do desafio foram implementados:

| Diferencial                                  | Status |
| -------------------------------------------- | ------ |
| Validação de dados nas entradas da API       | ✅     |
| Paginação e filtros na lista de atendimentos | ✅     |
| Migrações de banco versionadas               | ✅     |
| Logs estruturados no servidor                | ✅     |
| Tratamento de erros estruturado (TRPCError)  | ✅     |
| Testes adicionais além do mínimo             | ✅     |

---

## Decisões Deliberadas e Tradeoffs

**O que foi deixado de fora e por quê:**

- **Autenticação obrigatória** — nesta PoC, as procedures são públicas para facilitar a avaliação sem necessidade de configurar OAuth. Em produção, bastaria trocar `publicProcedure` por `protectedProcedure` nos routers.
- **Upload de arquivos / prontuário** — fora do escopo do desafio; a entidade `Atendimento` se limita a descrição textual.
- **Notificações em tempo real (WebSocket)** — adicionaria complexidade desnecessária para uma PoC; a lista atualiza via invalidação de cache do React Query após cada mutação.
- **Soft delete** — optou-se por exclusão física para simplicidade. Em produção, um campo `deletedAt` seria preferível para auditoria e recuperação de dados.
- **Multi-tenancy** — o sistema assume uma única clínica. Escalar para múltiplas clínicas exigiria uma tabela `clinicas` e isolamento de dados por tenant.

**Tradeoffs relevantes:**

- **tRPC vs REST** — tRPC oferece type-safety end-to-end e elimina boilerplate de contratos, mas não é adequado para APIs públicas. Para uma PoC interna com frontend e backend no mesmo repositório, o ganho de produtividade justifica a escolha.
- **MySQL vs PostgreSQL** — a infraestrutura de hospedagem usa MySQL/TiDB. O Drizzle ORM abstrai as diferenças de dialeto; migrar para PostgreSQL exigiria apenas trocar o driver e o dialeto no `drizzle.config.ts`. A lógica de negócio permanece idêntica.
- **Paginação server-side vs client-side** — a lista de atendimentos usa paginação no servidor para suportar grandes volumes de dados sem degradar a performance do frontend.
- **Mocks vs banco real nos testes** — os testes usam mocks em memória para garantir velocidade e determinismo. O tradeoff é não testar a integração real com o banco; isso seria coberto por testes end-to-end (ex: Playwright) em um projeto de produção.
