"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ChangePasswordForm } from "./change-password-form";

/** Є що загубити: набраний пароль у будь-якому з трьох полів діалогу. */
function hasDraft(): boolean {
  const popup = document.querySelector('[data-slot="dialog-content"]');
  return [...(popup?.querySelectorAll<HTMLInputElement>("form input") ?? [])].some((input) => input.value !== "");
}

/**
 * «Change password» (ADR 0011) — дія рядка «Password»: коротка форма з трьох полів у діалозі посеред екрана, поруч
 * із тим, на що людина щойно натиснула (а не панель збоку). Esc і клік повз не закривають діалог, поки щось набрано;
 * хрестик — завжди. Після успіху діалог лишається відкритим з підтвердженням AC-STAFF-16 і порожньою формою; щоразу
 * відкривається з порожньою формою.
 */
export function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => {
        if (!next && (details.reason === "escape-key" || details.reason === "outside-press") && hasDraft()) {
          details.cancel();
          return;
        }
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" />}>
        Change password
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in here; other devices are signed out.</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm />
      </DialogContent>
    </Dialog>
  );
}
