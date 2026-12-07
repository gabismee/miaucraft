import { useSyncExternalStore } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

type Pending = { message: string; detail: string; action: string; resolve: (ok: boolean) => void };

let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** The button repeats the verb of the question ("Apagar este post?" → "Apagar"). */
export function actionLabel(message: string): string {
  const first = message.trim().split(/\s+/)[0] ?? "";
  return /^[A-Za-zÀ-ú]+r$/.test(first) ? first : "Confirmar";
}

/**
 * Asks before something that cannot be undone. Resolves true only when the member confirms.
 * Replaces window.confirm so every question looks like the rest of the site.
 */
export function confirmAction(message: string, detail = ""): Promise<boolean> {
  return new Promise((resolve) => {
    // Wait for the menu that started it to close, or it would steal the focus back.
    setTimeout(() => {
      pending?.resolve(false);
      pending = { message, detail, action: actionLabel(message), resolve };
      emit();
    }, 0);
  });
}

function answer(ok: boolean) {
  const current = pending;
  if (!current) return;
  pending = null;
  emit();
  current.resolve(ok);
}

/** Rendered once at the root; shows whatever confirmAction is asking. */
export function ConfirmHost() {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
    () => null,
  );
  return (
    <AlertDialog open={!!current} onOpenChange={(open) => !open && answer(false)}>
      <AlertDialogContent className="max-w-sm rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words text-lg">{current?.message}</AlertDialogTitle>
          <AlertDialogDescription>{current?.detail || "Esta ação não pode ser desfeita."}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => answer(false)}>Cancelar</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => answer(true)}>
            {current?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
