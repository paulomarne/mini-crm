import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { CalendarCheck2, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

// ─── Constantes ────────────────────────────────────────────────────────────
const NOME_MAX = 100;

/**
 * Aplica a máscara de telefone brasileiro progressivamente:
 *   (XX) XXXX-XXXX   — fixo (10 dígitos)
 *   (XX) XXXXX-XXXX  — celular (11 dígitos)
 * Aceita apenas dígitos; ignora qualquer outro caractere.
 */
function maskTelefone(raw: string): string {
  // Remove tudo que não for dígito
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  const len = digits.length;

  if (len === 0) return "";
  if (len <= 2) return `(${digits}`;
  if (len <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (len <= 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  // 11 dígitos — celular
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/** Retorna apenas os dígitos do telefone formatado */
function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Valida se o telefone tem 10 (fixo) ou 11 (celular) dígitos */
function isTelefoneValido(value: string): boolean {
  const d = digitsOnly(value);
  return d.length === 10 || d.length === 11;
}

// ─── Tipos ─────────────────────────────────────────────────────────────────
type PacienteForm = { nome: string; telefone: string };

// ─── Componente ────────────────────────────────────────────────────────────
export default function Pacientes() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PacienteForm>({ nome: "", telefone: "" });
  const [telefoneError, setTelefoneError] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const utils = trpc.useUtils();

  const { data: pacientes = [], isLoading, isError, error } = trpc.pacientes.list.useQuery(
    { search: search || undefined },
    { placeholderData: (prev) => prev }
  );

  const createMutation = trpc.pacientes.create.useMutation({
    onSuccess: () => {
      utils.pacientes.list.invalidate();
      toast.success("Paciente cadastrado com sucesso!");
      closeDialog();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.pacientes.update.useMutation({
    onSuccess: () => {
      utils.pacientes.list.invalidate();
      toast.success("Paciente atualizado com sucesso!");
      closeDialog();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.pacientes.delete.useMutation({
    onSuccess: () => {
      utils.pacientes.list.invalidate();
      utils.atendimentos.list.invalidate();
      toast.success("Paciente excluído com sucesso!");
      setDeleteConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  function openCreate() {
    setEditingId(null);
    setForm({ nome: "", telefone: "" });
    setTelefoneError("");
    setDialogOpen(true);
  }

  function openEdit(p: { id: number; nome: string; telefone: string }) {
    setEditingId(p.id);
    setForm({ nome: p.nome, telefone: p.telefone });
    setTelefoneError("");
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingId(null);
    setForm({ nome: "", telefone: "" });
    setTelefoneError("");
  }

  function handleTelefoneChange(raw: string) {
    const masked = maskTelefone(raw);
    setForm((f) => ({ ...f, telefone: masked }));
    // Valida em tempo real apenas se já digitou o suficiente
    if (digitsOnly(masked).length > 0 && !isTelefoneValido(masked)) {
      setTelefoneError("Informe um telefone válido: (XX) XXXX-XXXX ou (XX) XXXXX-XXXX");
    } else {
      setTelefoneError("");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isTelefoneValido(form.telefone)) {
      setTelefoneError("Informe um telefone válido: (XX) XXXX-XXXX ou (XX) XXXXX-XXXX");
      return;
    }
    if (editingId !== null) {
      updateMutation.mutate({ id: editingId, data: form });
    } else {
      createMutation.mutate(form);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const nomeLen = form.nome.length;
  const nomeNearLimit = nomeLen >= NOME_MAX - 20;

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6 py-2">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Pacientes</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Gerencie os pacientes cadastrados na clínica
            </p>
          </div>
          <Button onClick={openCreate} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" />
            Novo Paciente
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou telefone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card"
          />
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
          {isError ? (
            <div className="text-center py-12 text-destructive">
              <p className="text-sm font-medium">Erro ao carregar pacientes</p>
              <p className="text-xs text-muted-foreground mt-1">{error?.message}</p>
            </div>
          ) : isLoading ? (
            <div className="divide-y divide-border/60">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4">
                  <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-36 bg-muted rounded animate-pulse" />
                    <div className="h-3 w-24 bg-muted rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : pacientes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium">
                {search ? "Nenhum paciente encontrado" : "Nenhum paciente cadastrado"}
              </p>
              {!search && (
                <p className="text-xs mt-1">Clique em "Novo Paciente" para começar</p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {/* Table Header */}
              <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 px-5 py-3 bg-muted/30">
                <div className="w-9" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Paciente
                </span>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider w-36 text-center hidden sm:block">
                  Telefone
                </span>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider w-20 text-right">
                  Ações
                </span>
              </div>

              {pacientes.map((p) => (
                <div
                  key={p.id}
                  className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 px-5 py-3.5 hover:bg-muted/20 transition-colors"
                >
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-sm font-semibold text-primary">
                      {p.nome.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{p.nome}</p>
                    <p className="text-xs text-muted-foreground sm:hidden">{p.telefone}</p>
                  </div>
                  <span className="text-sm text-muted-foreground w-36 text-center hidden sm:block">
                    {p.telefone}
                  </span>
                  <div className="flex items-center gap-1 w-20 justify-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => setLocation(`/atendimentos?pacienteId=${p.id}`)}
                      title="Ver atendimentos"
                    >
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => openEdit(p)}
                      title="Editar"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteConfirm(p.id)}
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Count */}
        {pacientes.length > 0 && (
          <p className="text-xs text-muted-foreground text-right">
            {pacientes.length} paciente{pacientes.length !== 1 ? "s" : ""} encontrado{pacientes.length !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar Paciente" : "Novo Paciente"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">

            {/* Nome */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="nome">Nome completo</Label>
                <span
                  className={`text-xs tabular-nums transition-colors ${
                    nomeLen >= NOME_MAX
                      ? "text-destructive font-medium"
                      : nomeNearLimit
                      ? "text-amber-600"
                      : "text-muted-foreground"
                  }`}
                >
                  {nomeLen}/{NOME_MAX}
                </span>
              </div>
              <Input
                id="nome"
                placeholder="Ex: Maria Silva"
                value={form.nome}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nome: e.target.value.slice(0, NOME_MAX) }))
                }
                required
                minLength={2}
                maxLength={NOME_MAX}
                autoFocus
              />
            </div>

            {/* Telefone */}
            <div className="space-y-1.5">
              <Label htmlFor="telefone">Telefone</Label>
              <Input
                id="telefone"
                placeholder="(11) 99999-0001"
                value={form.telefone}
                onChange={(e) => handleTelefoneChange(e.target.value)}
                inputMode="numeric"
                required
                aria-invalid={!!telefoneError}
                className={telefoneError ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              {telefoneError ? (
                <p className="text-xs text-destructive">{telefoneError}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Formato: (XX) XXXX-XXXX (fixo) ou (XX) XXXXX-XXXX (celular)
                </p>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={closeDialog} disabled={isSaving}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving || !!telefoneError}>
                {isSaving ? "Salvando..." : editingId ? "Salvar alterações" : "Cadastrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={deleteConfirm !== null} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir paciente?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Esta ação também excluirá todos os atendimentos vinculados a este paciente. Esta operação não pode ser desfeita.
          </p>
          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteConfirm !== null && deleteMutation.mutate({ id: deleteConfirm })}
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
