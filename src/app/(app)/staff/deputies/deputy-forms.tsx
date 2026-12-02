"use client";

import { useActionState, useState } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RowMenu } from "@/components/ui/row-menu";
import { SubmitButton } from "@/components/ui/submit-button";
import { removeDeputy, type DeputyActionState } from "./actions";

const INITIAL: DeputyActionState = { message: "", done: false };

/** «⋯» призначення: «Remove» через Dialog (рішення заступника лишаються). */
export function DeputyMenu({ id, summary }: { id: number; summary: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(removeDeputy, INITIAL);
  return (
    <>
      <RowMenu
        label={`Actions for ${summary}`}
        items={[{ label: "Remove", icon: <Trash2 />, destructive: true, onSelect: () => setOpen(true) }]}
      />
      <Dialog open={open && !state.done} onOpenChange={setOpen}>
        <DialogContent>
          <form action={action} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Remove this deputy assignment?</DialogTitle>
              <DialogDescription>{summary}. Decisions the deputy already made stay.</DialogDescription>
            </DialogHeader>
            <input type="hidden" name="assignment_id" value={id} />
            {state.message && (
              <Alert variant="destructive" role="alert">
                <CircleAlert />
                <AlertDescription>{state.message}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <DialogClose render={<Button variant="ghost" />}>Back</DialogClose>
              <SubmitButton variant="destructive" pendingLabel="Removing…">
                Remove
              </SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
