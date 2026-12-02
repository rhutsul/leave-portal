"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmployeeDetailsForm } from "../staff/employee-forms";

/**
 * Власні ім'я й email адміністратора (AC-STAFF-11: імена й email змінює адміністратор — і свої теж). Та сама форма
 * «Details», що на картці працівника `/staff/[id]`, у діалозі з рядка акаунта; права перевіряє база
 * (`update_employee`). Esc і клік повз не закривають діалог, поки щось змінено; хрестик — завжди.
 */
export function EditDetailsDialog({ employeeId, name, email }: { employeeId: string; name: string; email: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => {
        if (!next && (details.reason === "escape-key" || details.reason === "outside-press") && changed(name, email)) {
          details.cancel();
          return;
        }
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" />}>
        Edit
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>Edit name and email</DialogTitle>
          <DialogDescription>You sign in with the new email and the same password.</DialogDescription>
        </DialogHeader>
        <EmployeeDetailsForm employeeId={employeeId} name={name} email={email} />
      </DialogContent>
    </Dialog>
  );
}

/** Є що загубити: поле діалогу відрізняється від збереженого значення. */
function changed(name: string, email: string): boolean {
  const popup = document.querySelector('[data-slot="dialog-content"]');
  const value = (field: string) => popup?.querySelector<HTMLInputElement>(`input[name="${field}"]`)?.value;
  const fullName = value("full_name");
  const mail = value("email");
  return (fullName !== undefined && fullName !== name) || (mail !== undefined && mail !== email);
}
