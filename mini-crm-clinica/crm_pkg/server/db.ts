import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  type InsertAtendimento,
  type InsertPaciente,
  type InsertUser,
  type StatusAtendimentoType,
  atendimentos,
  pacientes,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value === undefined) continue;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ---------------------------------------------------------------------------
// Pacientes
// ---------------------------------------------------------------------------

export async function listPacientes(search?: string) {
  const db = await getDb();
  if (!db) return [];

  const query = db.select().from(pacientes);

  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    return query
      .where(or(like(pacientes.nome, term), like(pacientes.telefone, term)))
      .orderBy(desc(pacientes.createdAt));
  }

  return query.orderBy(desc(pacientes.createdAt));
}

export async function getPacienteById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(pacientes).where(eq(pacientes.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createPaciente(data: Omit<InsertPaciente, "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(pacientes).values(data);
  const insertId = (result as unknown as [{ insertId: number }])[0].insertId;
  return getPacienteById(insertId);
}

export async function updatePaciente(
  id: number,
  data: Partial<Omit<InsertPaciente, "id" | "createdAt" | "updatedAt">>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(pacientes).set(data).where(eq(pacientes.id, id));
  return getPacienteById(id);
}

export async function deletePaciente(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(pacientes).where(eq(pacientes.id, id));
}

// ---------------------------------------------------------------------------
// Atendimentos
// ---------------------------------------------------------------------------

export async function listAtendimentos(opts?: {
  pacienteId?: number;
  status?: StatusAtendimentoType;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };

  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (opts?.pacienteId) conditions.push(eq(atendimentos.pacienteId, opts.pacienteId));
  if (opts?.status) conditions.push(eq(atendimentos.status, opts.status));
  if (opts?.search?.trim()) {
    conditions.push(like(atendimentos.descricao, `%${opts.search.trim()}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: atendimentos.id,
        pacienteId: atendimentos.pacienteId,
        descricao: atendimentos.descricao,
        status: atendimentos.status,
        createdAt: atendimentos.createdAt,
        updatedAt: atendimentos.updatedAt,
        pacienteNome: pacientes.nome,
        pacienteTelefone: pacientes.telefone,
      })
      .from(atendimentos)
      .leftJoin(pacientes, eq(atendimentos.pacienteId, pacientes.id))
      .where(whereClause)
      .orderBy(desc(atendimentos.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(atendimentos)
      .where(whereClause),
  ]);

  return {
    items,
    total: Number(countResult[0]?.count ?? 0),
    page,
    pageSize,
    totalPages: Math.ceil(Number(countResult[0]?.count ?? 0) / pageSize),
  };
}

export async function getAtendimentoById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({
      id: atendimentos.id,
      pacienteId: atendimentos.pacienteId,
      descricao: atendimentos.descricao,
      status: atendimentos.status,
      createdAt: atendimentos.createdAt,
      updatedAt: atendimentos.updatedAt,
      pacienteNome: pacientes.nome,
      pacienteTelefone: pacientes.telefone,
    })
    .from(atendimentos)
    .leftJoin(pacientes, eq(atendimentos.pacienteId, pacientes.id))
    .where(eq(atendimentos.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createAtendimento(
  data: Omit<InsertAtendimento, "id" | "status" | "createdAt" | "updatedAt">
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(atendimentos).values({ ...data, status: "AGUARDANDO" });
  const insertId = (result as unknown as [{ insertId: number }])[0].insertId;
  return getAtendimentoById(insertId);
}

export async function updateAtendimento(
  id: number,
  data: Partial<Omit<InsertAtendimento, "id" | "createdAt" | "updatedAt">>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(atendimentos).set(data).where(eq(atendimentos.id, id));
  return getAtendimentoById(id);
}

export async function deleteAtendimento(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(atendimentos).where(eq(atendimentos.id, id));
}

/**
 * Retorna o próximo status válido na sequência de transição.
 * AGUARDANDO → EM_ATENDIMENTO → FINALIZADO
 */
export const STATUS_TRANSITIONS: Record<StatusAtendimentoType, StatusAtendimentoType | null> = {
  AGUARDANDO: "EM_ATENDIMENTO",
  EM_ATENDIMENTO: "FINALIZADO",
  FINALIZADO: null,
};
