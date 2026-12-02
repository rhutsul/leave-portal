import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_MESSAGES } from "@/lib/staff/employee";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Account" };

const ROLE_LABELS: Record<string, string> = {
  employee: "Employee",
  manager: "Manager",
  admin: "Administrator",
};

/**
 * Акаунт (ADR 0011): однаково для кожної ролі. Ім'я, email і роль — лише для читання (ім'я й email змінює
 * адміністратор, requirements/product.md); пароль — свій, з поточним паролем.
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

  return (
    <>
      <PageHeader title="Account" description="Your details and password." />
      {/* Дві рівні колонки від lg (як сторінки з карткою поруч зі списком), вужче — одна під одною. */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Your details</CardTitle>
            <CardDescription>Your name, email and role.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {/* AC-STAFF-12: ім'я й email — лише для читання, поруч текст AC; змінити їх в обхід не дає база (D5). */}
            <ReadOnlyField id="account-name" label="Name" value={name} />
            <ReadOnlyField id="account-email" label="Email" value={email} />
            <p id="account-names-note" className="text-xs text-muted-foreground" data-testid="names-note">
              {STAFF_MESSAGES.adminChangesNames}
            </p>
            <dl>
              <Detail label="Role" value={role} />
            </dl>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>You stay signed in here; other devices are signed out.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

/**
 * Поле лише для читання: справжнє поле (його можна виділити й скопіювати, а спроба змінити нічого не змінює —
 * AC-STAFF-12), але з вигляду не схоже на поле вводу — тло `muted` без межі й замочок праворуч, щоб людина не
 * намагалась його редагувати.
 */
function ReadOnlyField({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          readOnly
          value={value}
          aria-describedby="account-names-note"
          className="cursor-default border-transparent bg-muted pr-9 hover:border-transparent pointer-coarse:h-11"
        />
        <Lock aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}
