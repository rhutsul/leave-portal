import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_MESSAGES } from "@/lib/staff/employee";
import { createClient } from "@/lib/supabase/server";
import { EditDetailsDialog } from "./details-dialog";
import { ChangePasswordDialog } from "./password-dialog";

export const metadata: Metadata = { title: "Account" };

const ROLE_LABELS: Record<string, string> = {
  employee: "Employee",
  manager: "Manager",
  admin: "Administrator",
};

/**
 * Акаунт (ADR 0011): однаково для кожної ролі — один список рядків Name, Email, Role, Password (як налаштування).
 * Ім'я, email і роль — лише для читання (ім'я й email змінює адміністратор, requirements/product.md; сам адміністратор —
 * і власні, діалогом «Edit» з тією самою формою, що на картці працівника, AC-STAFF-11); пароль — свій, з
 * поточним паролем, у діалозі «Change password» з рядка Password (DESIGN.md розділ 5, `Dialog`).
 */
export default async function AccountPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  // RLS: користувач бачить лише власний профіль.
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, full_name, role")
    .eq("id", claims.sub)
    .maybeSingle();
  const email = profile?.email ?? claims.email ?? "";
  const name = profile?.full_name ?? email;
  const role = profile?.role ? (ROLE_LABELS[profile.role] ?? profile.role) : "—";
  // Адміністратор змінює імена й email (AC-STAFF-11) — і власні теж, тут же; іншим — замочок і текст AC-STAFF-12.
  const admin = profile?.role === "admin";
  const edit = admin ? <EditDetailsDialog employeeId={claims.sub} name={profile?.full_name ?? ""} email={email} /> : null;

  return (
    <>
      <PageHeader title="Account" description="Your details and password." />
      <Card className="gap-0 py-0">
        <dl className="divide-y divide-border">
          {/* AC-STAFF-12: ім'я й email — лише для читання, під списком текст AC; змінити їх в обхід не дає база (D5). */}
          <ReadOnlyRow id="account-name" label="Name" value={name} locked={!admin} action={edit} />
          <ReadOnlyRow id="account-email" label="Email" value={email} locked={!admin} />
          <Row label="Role">{role}</Row>
          <Row label="Password" action={<ChangePasswordDialog />}>
            <span aria-hidden="true" className="tracking-widest text-muted-foreground">
              ••••••••
            </span>
            <span className="sr-only">Hidden</span>
          </Row>
        </dl>
        {!admin && (
          <p
            id="account-names-note"
            data-testid="names-note"
            className="flex items-center gap-1.5 border-t border-border px-5 py-3 text-xs text-muted-foreground"
          >
            <Lock aria-hidden="true" className="size-3.5 shrink-0" />
            {STAFF_MESSAGES.adminChangesNames}
          </p>
        )}
      </Card>
    </>
  );
}

/** Рядок: назва ліворуч, значення, необов'язкова дія праворуч; на телефоні — назва над значенням, дія під ним. */
const ROW = "flex flex-col gap-1 px-5 py-3.5 sm:grid sm:min-h-14 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4";

function Row({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={ROW}>
      <dt className="text-[13px] font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
      {action && <div className="max-sm:mt-1.5">{action}</div>}
    </div>
  );
}

/**
 * Ім'я чи email: справжнє поле лише для читання (його можна виділити й скопіювати, а спроба змінити нічого не змінює —
 * AC-STAFF-12), але з вигляду — текст рядка, як роль: без межі й тла; замочок праворуч каже, що змінити не можна.
 */
function ReadOnlyRow({
  id,
  label,
  value,
  locked,
  action,
}: {
  id: string;
  label: string;
  value: string;
  locked: boolean;
  action?: ReactNode;
}) {
  return (
    <div className={ROW}>
      <dt>
        <Label htmlFor={id} className="text-[13px] font-medium text-muted-foreground">
          {label}
        </Label>
      </dt>
      <dd className="min-w-0">
        <Input
          id={id}
          readOnly
          value={value}
          aria-describedby={locked ? "account-names-note" : undefined}
          className="h-auto cursor-default truncate rounded-sm border-0 bg-transparent px-0 py-0 hover:border-0 pointer-coarse:text-sm"
        />
      </dd>
      {locked && <Lock aria-hidden="true" className="size-3.5 text-muted-foreground max-sm:hidden" />}
      {action && <div className="max-sm:mt-1.5">{action}</div>}
    </div>
  );
}
