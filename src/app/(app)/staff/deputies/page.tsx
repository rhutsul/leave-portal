import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, UserRoundCheck, X } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { formatDateLong, kyivDate } from "@/lib/leave/time";
import { DEPUTY_MESSAGES, DEPUTY_STATE_LABELS, deputyState, sortDeputies } from "@/lib/staff/deputy";
import { cn } from "@/lib/utils";
import { ListTableHeader } from "../../substitutes/list-table-header";
import { staffSession } from "../admin-session";
import { StaffDenied } from "../denied";
import { loadManagerCandidates } from "../load-staff-positions";
import { AssignDeputyLink, AssignDeputySheet, type DeputyOption } from "./assign-deputy-sheet";
import { DeputyMenu } from "./deputy-forms";

export const metadata: Metadata = { title: "Deputies · Leave portal" };

type Supabase = Awaited<ReturnType<typeof staffSession>>["supabase"];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Хто може бути відсутнім менеджером: той, хто відповідає хоча б за одну посаду (D9). Підказка у виборі — email і
 * скільки посад покриє призначення (головне, що адміністратор хоче знати).
 */
async function loadResponsibleManagers(supabase: Supabase): Promise<DeputyOption[]> {
  const { data, error } = await supabase
    .from("position_managers")
    .select("position_id, manager:profiles!position_managers_manager_id_fkey(id, full_name, email)");
  if (error) throw error;
  const byId = new Map<string, { name: string; email: string; positions: number }>();
  for (const row of data ?? []) {
    const m = row.manager;
    if (!m) continue;
    const known = byId.get(m.id);
    if (known) known.positions += 1;
    else byId.set(m.id, { name: m.full_name ?? m.email ?? "", email: m.email ?? "", positions: 1 });
  }
  return [...byId.entries()]
    .map(([id, m]) => ({ id, name: m.name, hint: `${m.email} · ${plural(m.positions, "position")}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Щойно призначений (redirect з assignDeputy): Alert info над списком, рядок спалахує. */
function AssignedAlert({ summary }: { summary: string | null }) {
  if (!summary) return null;
  return (
    <Alert variant="info" role="status">
      <CircleCheck />
      <AlertTitle>Deputy assigned.</AlertTitle>
      <AlertDescription>{summary}</AlertDescription>
      <AlertAction>
        <Link href="/staff/deputies" scroll={false} aria-label="Dismiss" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
          <X />
        </Link>
      </AlertAction>
    </Alert>
  );
}

/**
 * Заступники (AC-STAFF-09, -10, -19; D9, D10): список призначень — спершу чинні, далі майбутні й завершені (приглушені)
 * — зі станом «Current» / «Upcoming» / «Ended» за сьогодні (Київ), «⋯» — «Remove». Основна дія «Assign deputy» — у
 * шапці, форма — панеллю справа за `?assign=1`, що відкривається на клієнті без запиту до сервера (зразок адмінської
 * форми з кількох полів, DESIGN.md розділ 5). Порожній список — текст AC-STAFF-19. Лише адміністратор (AC-STAFF-13, -14). Два зовнішні ключі на profiles — embed лише з
 * назвою ключа.
 */
export default async function DeputiesPage({ searchParams }: PageProps<"/staff/deputies">) {
  const { supabase, isAdmin } = await staffSession();
  if (!isAdmin) return <StaffDenied />;
  const today = kyivDate(new Date());
  const { assigned } = await searchParams;

  const [{ data: rows, error: rowsError }, managers, people, { data: managerRoles, error: rolesError }] = await Promise.all([
    supabase
      .from("deputy_assignments")
      .select(
        "id, start_date, end_date, manager:profiles!deputy_assignments_manager_id_fkey(full_name, email), deputy:profiles!deputy_assignments_deputy_id_fkey(full_name, email)",
      )
      .order("start_date", { ascending: false }),
    loadResponsibleManagers(supabase),
    loadManagerCandidates(supabase),
    // Заступник — активний менеджер (D9): адміністраторів з кандидатів у менеджери посад тут не пропонуємо.
    supabase.from("profiles").select("id").eq("role", "manager").is("deactivated_at", null),
  ]);
  // Збій ролей — помилка сторінки, а не форма без кандидатів.
  const error = rowsError ?? rolesError;
  const assignments = sortDeputies(rows ?? [], today).map((a) => {
    const manager = a.manager?.full_name || a.manager?.email || "";
    const deputy = a.deputy?.full_name || a.deputy?.email || "";
    const period = `${formatDateLong(a.start_date)} – ${formatDateLong(a.end_date)}`;
    return { ...a, managerName: manager, deputyName: deputy, period, state: deputyState(a.start_date, a.end_date, today) };
  });
  const managerIds = new Set((managerRoles ?? []).map((r) => r.id));
  const deputies: DeputyOption[] = people.filter((p) => managerIds.has(p.id)).map((p) => ({ id: p.id, name: p.name, hint: p.email }));
  const flashId = typeof assigned === "string" ? Number(assigned) : null;
  const added = assignments.find((a) => a.id === flashId);

  return (
    <>
      <PageHeader
        title="Deputies"
        breadcrumb={
          <Link href="/staff" className="text-primary underline-offset-2 hover:underline">
            ← Employees
          </Link>
        }
        description="A deputy decides the records of an absent manager's positions on the days of the assignment."
        actions={!rolesError && <AssignDeputyLink />}
      />
      <AssignedAlert summary={added ? `${added.deputyName} for ${added.managerName}, ${added.period}.` : null} />
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>The deputies could not be loaded. Please reload the page.</AlertDescription>
        </Alert>
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={<UserRoundCheck className="size-5" aria-hidden="true" />}
          title={DEPUTY_MESSAGES.none}
          text="Use Assign deputy when a manager is going to be absent."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card max-md:overflow-visible max-md:border-0 max-md:bg-transparent">
          <Table stack>
            <ListTableHeader columns={["Absent manager", "Deputy", "Period", "State"]} last="Actions" />
            <TableBody>
              {assignments.map((a) => {
                const ended = a.state === "ended";
                return (
                  <TableRow
                    key={a.id}
                    data-testid="deputy-row"
                    className={cn(a.id === flashId && "animate-row-flash", ended && "text-muted-foreground")}
                  >
                    <TableCell className="whitespace-normal">
                      <span className={cn(!ended && "font-medium")}>{a.managerName}</span>
                      <span className="block text-xs break-all text-muted-foreground">{a.manager?.email}</span>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <span className={cn(!ended && "font-medium")}>{a.deputyName}</span>
                      <span className="block text-xs break-all text-muted-foreground">{a.deputy?.email}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{a.period}</TableCell>
                    <TableCell className="whitespace-nowrap">{DEPUTY_STATE_LABELS[a.state]}</TableCell>
                    <TableCell data-cell="end" className="w-px align-top">
                      <DeputyMenu id={a.id} summary={`${a.deputyName} for ${a.managerName}, ${a.period}`} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {!rolesError && <AssignDeputySheet managers={managers} deputies={deputies} today={today} />}
    </>
  );
}
