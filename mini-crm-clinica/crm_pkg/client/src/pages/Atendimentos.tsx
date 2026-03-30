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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import {
  ArrowRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSearch } from "wouter";

// ─── Constantes ────────────────────────────────────────────────────────────
const DESCRICAO_MAX = 2000;

type StatusType = "AGUARDANDO" | "EM_ATENDIMENTO" | "FINALIZADO";

const STATUS_CONFIG: Record<StatusType, { label: string; className: string; next: string | null }> = {
  AGUARDANDO: {
    label: "Aguardando",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    next: "Iniciar Atendimento",
  },
  EM_ATENDIMENTO: {
    label: "Em Atendimento",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    next: "Finalizar",
  },
  FINALIZADO: {
    label: "Finalizado",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    next: null,
  },
};

export default function Atendimentos() {
  const searchStr = useSearch();
  const params = new URLSearchParams(searchStr);
  const initialPacienteId = params.get("pacienteId") ? Number(params.get("pacienteId")) : undefined;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusType | "TODOS">("TODOS");
  const [pacienteFilter, setPacienteFilter] = useState<number | undefined>(initialPacienteId);
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ pacienteId: 0, descricao: "" });
  const descricaoLen = form.descricao.length;
  const descricaoNearLimit = descricaoLen >= DESCRICAO_MAX - 200;
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [advanceConfirm, setAdvanceConfirm] = useState<{ id: number; status: StatusType } | null>(null);

  const utils = trpc.useUtils();

  const { data: pacientes = [] } = trpc.pacientes.list.useQuery();

  const { data, isLoading, isError, error } = trpc.atendimentos.list.useQuery(
    {
      pacienteId: pacienteFilter,
      status: statusFilter !== "TODOS" ? statusFilter : undefined,
      search: search || undefined,
      page,
      pageSize: 15,
    },
    { placeholderData: (prev) => prev }
  );

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, statusFilter, pacienteFilter]);

  const createMutation = trpc.atendimentos.create.useMutation({
    onSuccess: () => {
      utils.atendimentos.list.invalidate();
      toast.success("Atendimento registrado com sucesso!");
      closeDialog();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.atendimentos.update.useMutation({
    onSuccess: () => {
      utils.atendimentos.list.invalidate();
      toast.success("Atendimento atualizado!");
      closeDialog();
    },
    onError: (err) => toast.error(err.message),
  });

  const avancarMutation = trpc.atendimentos.avancarStatus.useMutation({
    onSuccess: (data) => {
      utils.atendimentos.list.invalidate();
      toast.success(`Status atualizado para ${STATUS_CONFIG[data?.status as StatusType]?.label ?? data?.status}`);
      setAdvanceConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.atendimentos.delete.useMutation({
    onSuccess: () => {
      utils.atendimentos.list.invalidate();
      toast.success("Atendimento excluído!");
      setDeleteConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  function openCreate() {
    setEditingId(null);
    setForm({ pacienteId: pacienteFilter ?? 0, descricao: "" });
    setDialogOpen(true);
  }

  function openEdit(a: { id: number; pacienteId: number; descricao: string }) {
    setEditingId(a.id);
    setForm({ pacienteId: a.pacienteId, descricao: a.descricao });
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingId(null);
    setForm({ pacienteId: 0, descricao: "" });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId !== null) {
      updateMutation.mutate({ id: editingId, data: { descricao: form.descricao } });
    } else {
      createMutation.mutate({ pacienteId: form.pacienteId, descricao: form.descricao });
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? 0;

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6 py-2">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Atendimentos</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Registre e acompanhe os atendimentos da clínica
            </p>
          </div>
          <Button onClick={openCreate} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" />
            Novo Atendimento
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-card"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as StatusType | "TODOS")}
          >
            <SelectTrigger className="w-full sm:w-48 bg-card">
              <SelectValue placeholder="Todos os status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS">Todos os status</SelectItem>
              <SelectItem value="AGUARDANDO">Aguardando</SelectItem>
              <SelectItem value="EM_ATENDIMENTO">Em Atendimento</SelectItem>
              <SelectItem value="FINALIZADO">Finalizado</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={pacienteFilter ? String(pacienteFilter) : "TODOS"}
            onValueChange={(v) => setPacienteFilter(v === "TODOS" ? undefined : Number(v))}
          >
            <SelectTrigger className="w-full sm:w-52 bg-card">
              <SelectValue placeholder="Todos os pacientes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS">Todos os pacientes</SelectItem>
              {pacientes.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
          {isError ? (
            <div className="text-center py-12 text-destructive">
              <p className="text-sm font-medium">Erro ao carregar atendimentos</p>
              <p className="text-xs text-muted-foreground mt-1">{error?.message}</p>
            </div>
          ) : isLoading ? (
            <div className="divide-y divide-border/60">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4">
                  <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-48 bg-muted rounded animate-pulse" />
                    <div className="h-3 w-32 bg-muted rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-24 bg-muted rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CalendarCheck2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium">Nenhum atendimento encontrado</p>
              <p className="text-xs mt-1">
                {search || statusFilter !== "TODOS" || pacienteFilter
                  ? "Tente ajustar os filtros"
                  : "Clique em \"Novo Atendimento\" para começar"}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {/* Header */}
              <div className="hidden sm:grid sm:grid-cols-[auto_1fr_auto_auto_auto] items-center gap-4 px-5 py-3 bg-muted/30">
                <div className="w-9" />
                <div className="grid grid-cols-2 gap-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Paciente / Descrição</span>
                </div>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider w-32 text-center">Status</span>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider w-36 text-center">Avançar</span>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider w-16 text-right">Ações</span>
              </div>

              {items.map((a) => {
                const statusCfg = STATUS_CONFIG[a.status as StatusType];
                return (
                  <div
                    key={a.id}
                    className="flex flex-col sm:grid sm:grid-cols-[auto_1fr_auto_auto_auto] items-start sm:items-center gap-3 sm:gap-4 px-5 py-4 hover:bg-muted/20 transition-colors"
                  >
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-sm font-semibold text-primary">
                        {a.pacienteNome?.charAt(0).toUpperCase() ?? "#"}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{a.pacienteNome}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{a.descricao}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(a.createdAt).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="w-32 flex justify-start sm:justify-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${statusCfg.className}`}>
                        {statusCfg.label}
                      </span>
                    </div>
                    <div className="w-36 flex justify-start sm:justify-center">
                      {statusCfg.next ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-xs h-7"
                          onClick={() => setAdvanceConfirm({ id: a.id, status: a.status as StatusType })}
                        >
                          <ArrowRight className="h-3 w-3" />
                          {statusCfg.next}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">Concluído</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 w-16 justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => openEdit(a)}
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteConfirm(a.id)}
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {total} atendimento{total !== 1 ? "s" : ""} no total
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
        {totalPages <= 1 && total > 0 && (
          <p className="text-xs text-muted-foreground text-right">
            {total} atendimento{total !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar Atendimento" : "Novo Atendimento"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {!editingId && (
              <div className="space-y-1.5">
                <Label htmlFor="paciente">Paciente</Label>
                <Select
                  value={form.pacienteId ? String(form.pacienteId) : ""}
                  onValueChange={(v) => setForm((f) => ({ ...f, pacienteId: Number(v) }))}
                  required
                >
                  <SelectTrigger id="paciente">
                    <SelectValue placeholder="Selecione um paciente" />
                  </SelectTrigger>
                  <SelectContent>
                    {pacientes.length === 0 ? (
                      <SelectItem value="_empty" disabled>
                        Nenhum paciente cadastrado
                      </SelectItem>
                    ) : (
                      pacientes.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.nome}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="descricao">Descrição</Label>
                <span
                  className={`text-xs tabular-nums transition-colors ${
                    descricaoLen >= DESCRICAO_MAX
                      ? "text-destructive font-medium"
                      : descricaoNearLimit
                      ? "text-amber-600"
                      : "text-muted-foreground"
                  }`}
                >
                  {descricaoLen}/{DESCRICAO_MAX}
                </span>
              </div>
              <Textarea
                id="descricao"
                placeholder="Descreva o motivo ou observações do atendimento..."
                value={form.descricao}
                onChange={(e) =>
                  setForm((f) => ({ ...f, descricao: e.target.value.slice(0, DESCRICAO_MAX) }))
                }
                required
                minLength={3}
                maxLength={DESCRICAO_MAX}
                rows={4}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground">
                Máximo de {DESCRICAO_MAX.toLocaleString("pt-BR")} caracteres.
              </p>
            </div>
            {!editingId && (
              <p className="text-xs text-muted-foreground">
                O atendimento será criado com status <strong>Aguardando</strong>.
              </p>
            )}
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={closeDialog} disabled={isSaving}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving || (!editingId && !form.pacienteId)}>
                {isSaving ? "Salvando..." : editingId ? "Salvar alterações" : "Registrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Advance Status Confirm */}
      <Dialog open={advanceConfirm !== null} onOpenChange={(open) => !open && setAdvanceConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Avançar status?</DialogTitle>
          </DialogHeader>
          {advanceConfirm && (
            <p className="text-sm text-muted-foreground">
              O status será alterado de{" "}
              <strong>{STATUS_CONFIG[advanceConfirm.status]?.label}</strong> para{" "}
              <strong>
                {advanceConfirm.status === "AGUARDANDO"
                  ? STATUS_CONFIG.EM_ATENDIMENTO.label
                  : STATUS_CONFIG.FINALIZADO.label}
              </strong>
              . Esta ação não pode ser desfeita.
            </p>
          )}
          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={() => setAdvanceConfirm(null)}>
              Cancelar
            </Button>
            <Button
              disabled={avancarMutation.isPending}
              onClick={() =>
                advanceConfirm && avancarMutation.mutate({ id: advanceConfirm.id })
              }
            >
              {avancarMutation.isPending ? "Atualizando..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteConfirm !== null} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir atendimento?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Esta ação não pode ser desfeita.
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
