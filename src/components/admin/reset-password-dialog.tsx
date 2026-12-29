"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/admin/action-form";
import { Field, inputClass } from "@/components/admin/field";
import { SubmitButton } from "@/components/admin/submit-button";
import { ADMIN_MAX_PASSWORD_LENGTH, ADMIN_MIN_PASSWORD_LENGTH } from "@/lib/validation/admin";
import { resetUserPassword } from "@/server/actions/users";

interface ResetPasswordDialogProps {
  userId: string;
  userLabel: string;
  userEmail: string;
}

/**
 * Accessible native `<dialog>` modal for Admins to set a new starter password
 * for an existing user (revoking all active DB sessions immediately).
 */
export function ResetPasswordDialog({
  userId,
  userLabel,
  userEmail,
}: ResetPasswordDialogProps) {
  const t = useTranslations("AdminUsers");
  const [open, setOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const fieldId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
      inputRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setShowPassword(false);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-violet-300 hover:bg-violet-50/60 hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
      >
        <KeyRound aria-hidden className="size-3.5" />
        <span>{t("resetPasswordButton")}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          const dialog = dialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) setOpen(false);
        }}
        className="m-auto w-[min(calc(100vw-1.5rem),28rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 id={titleId} className="text-base font-bold text-slate-900">
                {t("resetPasswordTitle")}
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {userLabel} · {userEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("resetPasswordClose")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>

          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-900">
            {t("resetPasswordWarning")}
          </p>

          <ActionForm action={resetUserPassword} resetOnSuccess className="mt-4">
            <input type="hidden" name="userId" value={userId} />
            <Field
              label={t("resetPasswordLabel")}
              htmlFor={fieldId}
              hint={t("resetPasswordHint")}
            >
              <div className="relative flex items-center">
                <input
                  ref={inputRef}
                  id={fieldId}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={ADMIN_MIN_PASSWORD_LENGTH}
                  maxLength={ADMIN_MAX_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  placeholder={t("resetPasswordPlaceholder")}
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                  aria-pressed={showPassword}
                  className="absolute right-1 flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden className="size-4" />
                  ) : (
                    <Eye aria-hidden className="size-4" />
                  )}
                </button>
              </div>
            </Field>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t("resetPasswordCancel")}
              </button>
              <SubmitButton
                label={t("resetPasswordSubmit")}
                pendingLabel={t("resettingPassword")}
                size="lg"
                className="h-10 rounded-full px-5"
              />
            </div>
          </ActionForm>
        </div>
      </dialog>
    </>
  );
}
