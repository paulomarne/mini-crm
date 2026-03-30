# Mini CRM de Atendimento — TODO

## Banco de Dados
- [x] Adicionar tabela `pacientes` no schema Drizzle (id, nome, telefone, createdAt, updatedAt)
- [x] Adicionar tabela `atendimentos` no schema Drizzle (id, pacienteId, descricao, status, createdAt, updatedAt)
- [x] Gerar migration via drizzle-kit e aplicar via webdev_execute_sql

## Backend (tRPC Routers)
- [x] Router `pacientes`: listar, criar, editar, excluir
- [x] Router `atendimentos`: listar (com filtros), criar, editar, excluir, atualizar status
- [x] Validação de dados com Zod (nome obrigatório, telefone, status válido)
- [x] Regra de negócio: atendimento criado sempre com status AGUARDANDO
- [x] Regra de negócio: transição de status apenas em sequência (AGUARDANDO→EM_ATENDIMENTO→FINALIZADO), sem retrocesso
- [x] Tratamento de erros estruturado com TRPCError e mensagens claras
- [x] Logs estruturados para debugging

## Testes de Integração
- [x] Teste: criação de atendimento (status inicial AGUARDANDO)
- [x] Teste: tentativa de transição inválida de status (deve retornar erro)
- [x] Teste: sequência completa de transição até FINALIZADO
- [x] Teste: criação de paciente
- [x] Teste: edição de atendimento
- [x] Teste: exclusão de atendimento

## Frontend
- [x] Design system: paleta de cores elegante, tipografia, tokens CSS
- [x] Layout com DashboardLayout e sidebar de navegação
- [x] Página: Lista de Pacientes com tabela, busca e ações
- [x] Página: Cadastro/Edição de Paciente (modal ou drawer)
- [x] Página: Lista de Atendimentos com filtros por status
- [x] Componente: Card/linha de atendimento com badge de status colorido
- [x] Componente: Botão de avançar status com confirmação
- [x] Componente: Modal de criação/edição de atendimento
- [x] Estados de loading, empty state e error em todas as listas
- [x] Feedback visual (toast) para todas as operações

## Infraestrutura
- [x] Criar Dockerfile para o backend/frontend
- [x] Criar docker-compose.yml com backend, frontend e PostgreSQL
- [x] Configurar variáveis de ambiente para Docker

## Documentação
- [x] README técnico completo com decisões de arquitetura
- [x] Seção: como rodar o projeto (docker compose up)
- [x] Seção: estrutura do projeto
- [x] Seção: endpoints da API / procedures tRPC
- [x] Seção: decisões deliberadas e tradeoffs

## Melhorias de Formulário (v2)
- [x] Campo telefone: máscara automática no padrão brasileiro (XX) XXXXX-XXXX / (XX) XXXX-XXXX
- [x] Campo telefone: aceitar apenas dígitos, aplicar formatação visual e validar comprimento mínimo/máximo
- [x] Campo nome (Paciente): limite de 100 caracteres com contador visível
- [x] Campo descrição (Atendimento): contador de caracteres atual/máximo abaixo do textarea (limite 2000)

## Entrega GitHub (v3)
- [x] Revisar e completar README.md com todas as seções do desafio
- [x] Criar .gitignore adequado para Node.js/TypeScript
- [x] Criar .env.example com todas as variáveis necessárias documentadas (conteúdo no README)
- [x] Verificar docker-compose.yml e Dockerfile estão corretos e documentados
- [x] Gerar ZIP do projeto para download
