import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { CalendarCheck2, CheckCircle2, Clock, Users } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const [, setLocation] = useLocation();

  const { data: pacientes = [] } = trpc.pacientes.list.useQuery();
  const { data: atendimentos } = trpc.atendimentos.list.useQuery({
    page: 1,
    pageSize: 100,
  });

  const total = atendimentos?.total ?? 0;
  const aguardando = atendimentos?.items.filter((a) => a.status === "AGUARDANDO").length ?? 0;
  const emAtendimento = atendimentos?.items.filter((a) => a.status === "EM_ATENDIMENTO").length ?? 0;
  const finalizados = atendimentos?.items.filter((a) => a.status === "FINALIZADO").length ?? 0;

  const stats = [
    {
      label: "Pacientes",
      value: pacientes.length,
      icon: Users,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      action: () => setLocation("/pacientes"),
    },
    {
      label: "Aguardando",
      value: aguardando,
      icon: Clock,
      color: "text-amber-600",
      bg: "bg-amber-50",
      action: () => setLocation("/atendimentos"),
    },
    {
      label: "Em Atendimento",
      value: emAtendimento,
      icon: CalendarCheck2,
      color: "text-blue-600",
      bg: "bg-blue-50",
      action: () => setLocation("/atendimentos"),
    },
    {
      label: "Finalizados",
      value: finalizados,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      action: () => setLocation("/atendimentos"),
    },
  ];

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-8 py-2">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Visão geral dos atendimentos da clínica
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <Card
              key={stat.label}
              className="cursor-pointer hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 border-border/60"
              onClick={stat.action}
            >
              <CardHeader className="pb-2 pt-5 px-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {stat.label}
                  </span>
                  <div className={`p-1.5 rounded-lg ${stat.bg}`}>
                    <stat.icon className={`h-4 w-4 ${stat.color}`} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <p className="text-3xl font-semibold tracking-tight">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recent Atendimentos */}
        <Card className="border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Atendimentos Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {!atendimentos?.items.length ? (
              <div className="text-center py-10 text-muted-foreground">
                <CalendarCheck2 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Nenhum atendimento registrado ainda.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {atendimentos.items.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => setLocation("/atendimentos")}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-xs font-semibold text-primary">
                          {a.pacienteNome?.charAt(0).toUpperCase() ?? "?"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{a.pacienteNome}</p>
                        <p className="text-xs text-muted-foreground truncate">{a.descricao}</p>
                      </div>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config = {
    AGUARDANDO: { label: "Aguardando", className: "bg-amber-50 text-amber-700 border-amber-200" },
    EM_ATENDIMENTO: { label: "Em Atendimento", className: "bg-blue-50 text-blue-700 border-blue-200" },
    FINALIZADO: { label: "Finalizado", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  }[status] ?? { label: status, className: "bg-muted text-muted-foreground border-border" };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border shrink-0 ${config.className}`}>
      {config.label}
    </span>
  );
}
