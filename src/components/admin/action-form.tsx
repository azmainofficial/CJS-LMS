"use client";

import {
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { IDLE_ACTION_STATE, type ActionState } from "@/lib/admin/action-state";
import { cn } from "@/lib/utils";

type FormFieldSnapshot = Map<string, string>;

/** Captures user-editable values before React's form-action reset runs. */
function readFieldSnapshot(form: HTMLFormElement): FormFieldSnapshot {
  const snapshot: FormFieldSnapshot = new Map();
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement) {
      if (element.type === "hidden" || element.type === "submit" || element.type === "button") {
        continue;
      }
      snapshot.set(element.name, element.value);
    } else if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
      snapshot.set(element.name, element.value);
    }
  }
  return snapshot;
}

/**
 * Restores the submitted values after a failed action. React 19 resets
 * uncontrolled form fields whenever a form action settles; without this,
 * fixing one invalid field (e.g. a taken slug) means re-typing the whole form.
 */
function restoreFieldSnapshot(form: HTMLFormElement, snapshot: FormFieldSnapshot): void {
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement) {
      if (element.type === "hidden" || element.type === "submit" || element.type === "button") {
        continue;
      }
      const value = snapshot.get(element.name);
      if (value !== undefined) element.value = value;
    } else if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
      const value = snapshot.get(element.name);
      if (value !== undefined) element.value = value;
    }
  }
}

type ActionFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** Clear the form's inputs back to their defaults after a success. */
  resetOnSuccess?: boolean;
  /** Copy the sign-in URL after a success (used by "copy sign-in link"). */
  copySignInLinkOnSuccess?: boolean;
};

/**
 * Client wrapper around a server action: tracks `ActionState` with
 * `useActionState` and renders the localized success/error feedback inline.
 * Every server action returns a code, never a raw message, so both languages
 * stay in sync through `AdminActions.*` messages.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  copySignInLinkOnSuccess = false,
}: ActionFormProps) {
  const t = useTranslations("AdminActions");
  const [state, formAction] = useActionState(action, IDLE_ACTION_STATE);
  const formRef = useRef<HTMLFormElement>(null);
  const submittedSnapshot = useRef<FormFieldSnapshot | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    submittedSnapshot.current = readFieldSnapshot(event.currentTarget);
  };

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    if (state.status === "error") {
      if (submittedSnapshot.current) {
        restoreFieldSnapshot(form, submittedSnapshot.current);
      }
      return;
    }
    if (state.status !== "success") return;
    if (resetOnSuccess) form.reset();
    if (copySignInLinkOnSuccess && typeof window !== "undefined") {
      const clipboard = navigator.clipboard;
      if (clipboard) {
        void clipboard
          .writeText(`${window.location.origin}/sign-in`)
          .catch(() => undefined);
      }
    }
  }, [state, resetOnSuccess, copySignInLinkOnSuccess]);

  const message =
    state.status === "success"
      ? t(`success.${state.code}`)
      : state.status === "error"
        ? t(`errors.${state.code}`)
        : null;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={handleSubmit}
      className={cn("space-y-3", className)}
    >
      {children}
      {message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={cn(
            "flex min-w-0 items-start gap-1.5 text-xs leading-relaxed font-medium",
            state.status === "error" ? "text-destructive" : "text-emerald-700 dark:text-emerald-400",
          )}
        >
          {state.status === "error" ? (
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          )}
          <span>{message}</span>
        </p>
      ) : null}
    </form>
  );
}
