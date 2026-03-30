/**
 * Testes de integração — Mini CRM de Atendimento
 *
 * Cobre os fluxos principais exigidos pelo desafio:
 *  1. Criação de paciente
 *  2. Criação de atendimento (status inicial AGUARDANDO)
 *  3. Tentativa de transição inválida de status (deve retornar erro)
 *  4. Sequência completa de transição até FINALIZADO
 *  5. Edição de atendimento
 *  6. Exclusão de atendimento
 *  7. Validações de entrada (campos obrigatórios, formatos inválidos)
 */

import { TRPCError } from "@trpc/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
      cookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

// ---------------------------------------------------------------------------
// Mocks de banco de dados
// ---------------------------------------------------------------------------

vi.mock("./db", async (importOriginal) => {
  const original = await importOriginal<typeof import("./db")>();

  // Estado em memória para simular o banco
  let pacienteIdSeq = 1;
  let atendimentoIdSeq = 1;
  const pacientesStore: Map<number, ReturnType<typeof makePaciente>> = new Map();
  const atendimentosStore: Map<number, ReturnType<typeof makeAtendimento>> = new Map();

  function makePaciente(id: number, nome: string, telefone: string) {
    return { id, nome, telefone, createdAt: new Date(), updatedAt: new Date() };
  }

  function makeAtendimento(
    id: number,
    pacienteId: number,
    descricao: string,
    status: "AGUARDANDO" | "EM_ATENDIMENTO" | "FINALIZADO" = "AGUARDANDO"
  ) {
    const paciente = pacientesStore.get(pacienteId);
    return {
      id,
      pacienteId,
      descricao,
      status,
      createdAt: new Date(),
      updatedAt: new Date(),
      pacienteNome: paciente?.nome ?? null,
      pacienteTelefone: paciente?.telefone ?? null,
    };
  }

  return {
    ...original,
    listPacientes: vi.fn(async (search?: string) => {
      const all = Array.from(pacientesStore.values());
      if (!search) return all;
      const term = search.toLowerCase();
      return all.filter(
        (p) => p.nome.toLowerCase().includes(term) || p.telefone.includes(term)
      );
    }),
    getPacienteById: vi.fn(async (id: number) => pacientesStore.get(id) ?? undefined),
    createPaciente: vi.fn(async (data: { nome: string; telefone: string }) => {
      const id = pacienteIdSeq++;
      const p = makePaciente(id, data.nome, data.telefone);
      pacientesStore.set(id, p);
      return p;
    }),
    updatePaciente: vi.fn(async (id: number, data: Partial<{ nome: string; telefone: string }>) => {
      const existing = pacientesStore.get(id);
      if (!existing) return undefined;
      const updated = { ...existing, ...data, updatedAt: new Date() };
      pacientesStore.set(id, updated);
      return updated;
    }),
    deletePaciente: vi.fn(async (id: number) => {
      pacientesStore.delete(id);
    }),
    listAtendimentos: vi.fn(async () => ({
      items: Array.from(atendimentosStore.values()),
      total: atendimentosStore.size,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    })),
    getAtendimentoById: vi.fn(async (id: number) => atendimentosStore.get(id) ?? undefined),
    createAtendimento: vi.fn(async (data: { pacienteId: number; descricao: string }) => {
      const id = atendimentoIdSeq++;
      const a = makeAtendimento(id, data.pacienteId, data.descricao, "AGUARDANDO");
      atendimentosStore.set(id, a);
      return a;
    }),
    updateAtendimento: vi.fn(
      async (
        id: number,
        data: Partial<{ descricao: string; status: "AGUARDANDO" | "EM_ATENDIMENTO" | "FINALIZADO" }>
      ) => {
        const existing = atendimentosStore.get(id);
        if (!existing) return undefined;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        atendimentosStore.set(id, updated);
        return updated;
      }
    ),
    deleteAtendimento: vi.fn(async (id: number) => {
      atendimentosStore.delete(id);
    }),
    STATUS_TRANSITIONS: original.STATUS_TRANSITIONS,
    // Limpa o estado entre testes
    __resetStores: () => {
      pacienteIdSeq = 1;
      atendimentoIdSeq = 1;
      pacientesStore.clear();
      atendimentosStore.clear();
    },
  };
});

// ---------------------------------------------------------------------------
// Testes
// ---------------------------------------------------------------------------

describe("Mini CRM — Testes de Integração", () => {
  let caller: ReturnType<typeof appRouter.createCaller>;
  let db: typeof import("./db") & { __resetStores?: () => void };

  beforeEach(async () => {
    db = await import("./db") as typeof import("./db") & { __resetStores?: () => void };
    db.__resetStores?.();
    caller = appRouter.createCaller(createContext());
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Pacientes
  // -------------------------------------------------------------------------

  describe("Pacientes", () => {
    it("deve criar um paciente com dados válidos", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Maria Silva",
        telefone: "(11) 99999-0001",
      });

      // O schema normaliza o telefone removendo máscara (somente dígitos são persistidos)
      expect(paciente).toMatchObject({
        id: expect.any(Number),
        nome: "Maria Silva",
        telefone: "11999990001",
      });
    });

    it("deve rejeitar criação de paciente com nome muito curto", async () => {
      await expect(
        caller.pacientes.create({ nome: "A", telefone: "(11) 99999-0001" })
      ).rejects.toThrow();
    });

    it("deve rejeitar criação de paciente com telefone inválido", async () => {
      await expect(
        caller.pacientes.create({ nome: "João Costa", telefone: "abc-invalid" })
      ).rejects.toThrow();
    });

    it("deve listar pacientes cadastrados", async () => {
      await caller.pacientes.create({ nome: "Ana Souza", telefone: "11988880001" });
      await caller.pacientes.create({ nome: "Carlos Lima", telefone: "11988880002" });

      const lista = await caller.pacientes.list();
      expect(lista.length).toBe(2);
    });

    it("deve retornar NOT_FOUND ao buscar paciente inexistente", async () => {
      await expect(caller.pacientes.getById({ id: 9999 })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("deve editar um paciente existente", async () => {
      const criado = await caller.pacientes.create({
        nome: "Pedro Alves",
        telefone: "11977770001",
      });
      const atualizado = await caller.pacientes.update({
        id: criado.id,
        data: { nome: "Pedro Alves Jr." },
      });
      expect(atualizado?.nome).toBe("Pedro Alves Jr.");
    });

    it("deve excluir um paciente existente", async () => {
      const criado = await caller.pacientes.create({
        nome: "Lucia Ferreira",
        telefone: "11966660001",
      });
      const resultado = await caller.pacientes.delete({ id: criado.id });
      expect(resultado.success).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // Atendimentos — Criação
  // -------------------------------------------------------------------------

  describe("Atendimentos — Criação", () => {
    it("deve criar atendimento com status inicial AGUARDANDO", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Fernanda Rocha",
        telefone: "11955550001",
      });

      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Consulta de rotina",
      });

      expect(atendimento).toMatchObject({
        id: expect.any(Number),
        pacienteId: paciente.id,
        descricao: "Consulta de rotina",
        status: "AGUARDANDO",
      });
    });

    it("deve rejeitar criação de atendimento para paciente inexistente", async () => {
      await expect(
        caller.atendimentos.create({ pacienteId: 9999, descricao: "Consulta" })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("deve rejeitar criação de atendimento com descrição muito curta", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Roberto Nunes",
        telefone: "11944440001",
      });
      await expect(
        caller.atendimentos.create({ pacienteId: paciente.id, descricao: "AB" })
      ).rejects.toThrow();
    });
  });

  // -------------------------------------------------------------------------
  // Atendimentos — Transição de Status
  // -------------------------------------------------------------------------

  describe("Atendimentos — Transição de Status", () => {
    it("deve avançar status de AGUARDANDO para EM_ATENDIMENTO", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Juliana Mendes",
        telefone: "11933330001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Triagem inicial",
      });

      const avancado = await caller.atendimentos.avancarStatus({ id: atendimento.id });
      expect(avancado?.status).toBe("EM_ATENDIMENTO");
    });

    it("deve avançar status de EM_ATENDIMENTO para FINALIZADO", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Marcos Vieira",
        telefone: "11922220001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Exame de sangue",
      });

      await caller.atendimentos.avancarStatus({ id: atendimento.id });
      const finalizado = await caller.atendimentos.avancarStatus({ id: atendimento.id });
      expect(finalizado?.status).toBe("FINALIZADO");
    });

    it("deve retornar erro ao tentar avançar status de atendimento FINALIZADO", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Beatriz Santos",
        telefone: "11911110001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Consulta especialista",
      });

      // Avança até FINALIZADO
      await caller.atendimentos.avancarStatus({ id: atendimento.id });
      await caller.atendimentos.avancarStatus({ id: atendimento.id });

      // Tentativa inválida — deve lançar erro BAD_REQUEST
      await expect(
        caller.atendimentos.avancarStatus({ id: atendimento.id })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("deve completar a sequência completa AGUARDANDO → EM_ATENDIMENTO → FINALIZADO", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Camila Oliveira",
        telefone: "11990000001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Acompanhamento pós-cirúrgico",
      });

      expect(atendimento.status).toBe("AGUARDANDO");

      const passo1 = await caller.atendimentos.avancarStatus({ id: atendimento.id });
      expect(passo1?.status).toBe("EM_ATENDIMENTO");

      const passo2 = await caller.atendimentos.avancarStatus({ id: atendimento.id });
      expect(passo2?.status).toBe("FINALIZADO");

      // Confirma que não avança além de FINALIZADO
      await expect(
        caller.atendimentos.avancarStatus({ id: atendimento.id })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  // -------------------------------------------------------------------------
  // Atendimentos — Edição e Exclusão
  // -------------------------------------------------------------------------

  describe("Atendimentos — Edição e Exclusão", () => {
    it("deve editar a descrição de um atendimento", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Henrique Dias",
        telefone: "11988880001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Descrição original",
      });

      const editado = await caller.atendimentos.update({
        id: atendimento.id,
        data: { descricao: "Descrição atualizada com mais detalhes" },
      });

      expect(editado?.descricao).toBe("Descrição atualizada com mais detalhes");
    });

    it("deve excluir um atendimento existente", async () => {
      const paciente = await caller.pacientes.create({
        nome: "Isabela Castro",
        telefone: "11977770001",
      });
      const atendimento = await caller.atendimentos.create({
        pacienteId: paciente.id,
        descricao: "Atendimento a ser excluído",
      });

      const resultado = await caller.atendimentos.delete({ id: atendimento.id });
      expect(resultado.success).toBe(true);
    });

    it("deve retornar NOT_FOUND ao editar atendimento inexistente", async () => {
      await expect(
        caller.atendimentos.update({ id: 9999, data: { descricao: "Qualquer coisa" } })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("deve retornar NOT_FOUND ao excluir atendimento inexistente", async () => {
      await expect(
        caller.atendimentos.delete({ id: 9999 })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  // -------------------------------------------------------------------------
  // Auth — Logout
  // -------------------------------------------------------------------------

  describe("Auth — Logout", () => {
    it("deve limpar o cookie de sessão e retornar sucesso", async () => {
      const ctx = createContext();
      const localCaller = appRouter.createCaller(ctx);
      const result = await localCaller.auth.logout();
      expect(result).toEqual({ success: true });
    });
  });
});
