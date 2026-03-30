import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  STATUS_TRANSITIONS,
  createAtendimento,
  createPaciente,
  deleteAtendimento,
  deletePaciente,
  getAtendimentoById,
  getPacienteById,
  listAtendimentos,
  listPacientes,
  updateAtendimento,
  updatePaciente,
} from "./db";

// ---------------------------------------------------------------------------
// Schemas de validação
// ---------------------------------------------------------------------------

/**
 * Normaliza o telefone: remove tudo que não for dígito.
 * Valida DDD (11–99) e comprimento (10 = fixo, 11 = celular).
 */
const telefoneSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((d) => d.length === 10 || d.length === 11, {
    message: "Telefone deve ter 10 dígitos (fixo) ou 11 dígitos (celular)",
  })
  .refine((d) => {
    const ddd = Number(d.slice(0, 2));
    return ddd >= 11 && ddd <= 99;
  }, { message: "DDD inválido" })
  .refine((d) => {
    // Celular: 9º dígito após DDD deve ser 9
    if (d.length === 11) return d[2] === "9";
    return true;
  }, { message: "Celular deve começar com 9 após o DDD" });

const pacienteCreateSchema = z.object({
  nome: z
    .string()
    .min(2, "Nome deve ter ao menos 2 caracteres")
    .max(100, "Nome deve ter no máximo 100 caracteres"),
  telefone: telefoneSchema,
});

const pacienteUpdateSchema = pacienteCreateSchema.partial();

const atendimentoCreateSchema = z.object({
  pacienteId: z.number().int().positive("ID de paciente inválido"),
  descricao: z
    .string()
    .min(3, "Descrição deve ter ao menos 3 caracteres")
    .max(2000, "Descrição muito longa"),
});

const atendimentoUpdateSchema = z.object({
  descricao: z
    .string()
    .min(3, "Descrição deve ter ao menos 3 caracteres")
    .max(2000, "Descrição muito longa"),
});

const statusSchema = z.enum(["AGUARDANDO", "EM_ATENDIMENTO", "FINALIZADO"]);

// ---------------------------------------------------------------------------
// Router de Pacientes
// ---------------------------------------------------------------------------

const pacientesRouter = router({
  list: publicProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const pacientes = await listPacientes(input?.search);
      return pacientes;
    }),

  getById: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const paciente = await getPacienteById(input.id);
      if (!paciente) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Paciente com ID ${input.id} não encontrado`,
        });
      }
      return paciente;
    }),

  create: publicProcedure
    .input(pacienteCreateSchema)
    .mutation(async ({ input }) => {
      const paciente = await createPaciente(input);
      if (!paciente) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Falha ao criar paciente" });
      console.info(`[Pacientes] Criado: id=${paciente.id} nome="${paciente.nome}"`);
      return paciente;
    }),

  update: publicProcedure
    .input(z.object({ id: z.number().int().positive(), data: pacienteUpdateSchema }))
    .mutation(async ({ input }) => {
      const existing = await getPacienteById(input.id);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Paciente com ID ${input.id} não encontrado`,
        });
      }
      const updated = await updatePaciente(input.id, input.data);
      console.info(`[Pacientes] Atualizado: id=${input.id}`);
      return updated;
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const existing = await getPacienteById(input.id);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Paciente com ID ${input.id} não encontrado`,
        });
      }
      await deletePaciente(input.id);
      console.info(`[Pacientes] Excluído: id=${input.id}`);
      return { success: true };
    }),
});

// ---------------------------------------------------------------------------
// Router de Atendimentos
// ---------------------------------------------------------------------------

const atendimentosRouter = router({
  list: publicProcedure
    .input(
      z.object({
        pacienteId: z.number().int().positive().optional(),
        status: statusSchema.optional(),
        search: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      }).optional()
    )
    .query(async ({ input }) => {
      return listAtendimentos(input);
    }),

  getById: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const atendimento = await getAtendimentoById(input.id);
      if (!atendimento) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Atendimento com ID ${input.id} não encontrado`,
        });
      }
      return atendimento;
    }),

  create: publicProcedure
    .input(atendimentoCreateSchema)
    .mutation(async ({ input }) => {
      // Verifica se o paciente existe
      const paciente = await getPacienteById(input.pacienteId);
      if (!paciente) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Paciente com ID ${input.pacienteId} não encontrado`,
        });
      }
      const atendimento = await createAtendimento(input);
      if (!atendimento) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Falha ao criar atendimento" });
      console.info(`[Atendimentos] Criado: id=${atendimento.id} pacienteId=${input.pacienteId} status=AGUARDANDO`);
      return atendimento;
    }),

  update: publicProcedure
    .input(z.object({ id: z.number().int().positive(), data: atendimentoUpdateSchema }))
    .mutation(async ({ input }) => {
      const existing = await getAtendimentoById(input.id);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Atendimento com ID ${input.id} não encontrado`,
        });
      }
      const updated = await updateAtendimento(input.id, { descricao: input.data.descricao });
      console.info(`[Atendimentos] Atualizado: id=${input.id}`);
      return updated;
    }),

  /**
   * Avança o status do atendimento seguindo a sequência obrigatória:
   * AGUARDANDO → EM_ATENDIMENTO → FINALIZADO
   * Retorna erro 400 se a transição for inválida.
   */
  avancarStatus: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const existing = await getAtendimentoById(input.id);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Atendimento com ID ${input.id} não encontrado`,
        });
      }

      const proximoStatus = STATUS_TRANSITIONS[existing.status as keyof typeof STATUS_TRANSITIONS];
      if (!proximoStatus) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Atendimento já está FINALIZADO e não pode avançar de status`,
        });
      }

      const updated = await updateAtendimento(input.id, { status: proximoStatus });
      console.info(`[Atendimentos] Status avançado: id=${input.id} ${existing.status} → ${proximoStatus}`);
      return updated;
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const existing = await getAtendimentoById(input.id);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Atendimento com ID ${input.id} não encontrado`,
        });
      }
      await deleteAtendimento(input.id);
      console.info(`[Atendimentos] Excluído: id=${input.id}`);
      return { success: true };
    }),
});

// ---------------------------------------------------------------------------
// App Router
// ---------------------------------------------------------------------------

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  pacientes: pacientesRouter,
  atendimentos: atendimentosRouter,
});

export type AppRouter = typeof appRouter;
