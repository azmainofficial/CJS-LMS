"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/lib/i18n";
import {
  buildWhatsAppShareUrl,
  type ParentReportLinkSummary,
} from "@/lib/parent-report";
import {
  generateParentReportLink,
  revokeParentReportLink,
} from "@/server/actions/parent-reports";

interface ParentLinkManagerProps {
  studentId: string;
  batchId: string;
  initialLinks?: ParentReportLinkSummary[];
}

interface FreshLink {
  id: string;
  url: string;
  expiresAt: string;
}

function absoluteUrl(path: string): string {
  if (typeof window === "undefined") return path;
  try {
    return new URL(path, window.location.origin).toString();
  } catch {
    return path;
  }
}

/**
 * v2.2 teacher widget — generate, copy, list/revoke and WhatsApp-share a
 * student's private parent progress report links. The raw URL is shown only
 * once immediately after generation; afterwards only link metadata is listed.
 */
export function ParentLinkManager({
  studentId,
  batchId,
  initialLinks,
}: ParentLinkManagerProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("ParentReport");

  const [links, setLinks] = useState<ParentReportLinkSummary[]>(initialLinks ?? []);
  const [freshLink, setFreshLink] = useState<FreshLink | null>(null);
  const [phone, setPhone] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const formattedCount = formatNumber(links.length, locale);

  async function handleGenerate() {
    setError(null);
    setNotice(null);
    setCopyState("idle");
    setIsGenerating(true);
    try {
      const result = await generateParentReportLink(studentId, batchId);
      if (!result.ok) {
        setError(
          result.error === "notEnrolled"
            ? t("errorNotEnrolled")
            : result.error === "invalidInput"
              ? t("errorInvalidInput")
              : t("errorGeneric"),
        );
        return;
      }
      setLinks((previous) => [
        result.link,
        ...previous.filter((link) => link.id !== result.link.id),
      ]);
      setFreshLink({
        id: result.link.id,
        url: result.url,
        expiresAt: result.link.expiresAt,
      });
      setNotice(t("newLinkNotice"));
    } catch (err) {
      console.error("generateParentReportLink client error:", err);
      setError(t("errorGeneric"));
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopy() {
    if (!freshLink) return;
    try {
      await navigator.clipboard.writeText(absoluteUrl(freshLink.url));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  async function handleRevoke(linkId: string) {
    setError(null);
    setNotice(null);
    setRevokingId(linkId);
    try {
      const result = await revokeParentReportLink(linkId);
      if (!result.ok) {
        setError(result.error === "invalidInput" ? t("errorInvalidInput") : t("errorRevoke"));
        return;
      }
      setLinks((previous) => previous.filter((link) => link.id !== linkId));
      setFreshLink((previous) => (previous?.id === linkId ? null : previous));
      setNotice(t("revokedNotice"));
    } catch (err) {
      console.error("revokeParentReportLink client error:", err);
      setError(t("errorRevoke"));
    } finally {
      setRevokingId(null);
    }
  }

  function handleWhatsAppShare() {
    if (!freshLink) return;
    const url = absoluteUrl(freshLink.url);
    const message = t("whatsappMessage", { url });
    const shareUrl = buildWhatsAppShareUrl(phone, message);
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  const freshUrl = freshLink ? absoluteUrl(freshLink.url) : "";

  return (
    <div className="rounded-2xl border border-[#CDEBE6] bg-gradient-to-b from-white to-[#F2FBF9] p-3.5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-sm font-black text-[#0F274A]">
            <Link2 aria-hidden className="size-4 text-[#009B85]" />
            {t("managerTitle")}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug font-semibold text-[#47648A]">
            {t("managerSubtitle")}
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#12BFA6] to-[#009B85] px-3 py-2 text-xs font-black text-white shadow-[0_3px_0_#006C5C] transition active:translate-y-0.5 disabled:opacity-60"
        >
          {isGenerating ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <Plus aria-hidden className="size-3.5" />
          )}
          {isGenerating ? t("generating") : t("generateButton")}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-2.5 rounded-xl border border-[#F8C7D6] bg-[#FFF1F5] px-3 py-2 text-[11px] font-bold text-[#B01040]"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mt-2.5 rounded-xl border border-[#BFEFE2] bg-[#EBFFF9] px-3 py-2 text-[11px] font-bold text-[#007547]"
        >
          {notice}
        </p>
      ) : null}

      {freshLink ? (
        <div className="mt-3 space-y-2.5 rounded-xl border border-[#BFEFE2] bg-white p-3">
          <div>
            <label
              htmlFor={`fresh-report-url-${freshLink.id}`}
              className="text-[11px] font-black text-[#0F274A]"
            >
              {t("newLinkLabel")}
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <input
                id={`fresh-report-url-${freshLink.id}`}
                type="text"
                readOnly
                value={freshUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-lg border border-[#D6E2F5] bg-[#F7FAFF] px-2.5 py-1.5 font-mono text-[11px] text-[#0F274A]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#B9DCEB] bg-[#EAF7FE] px-2.5 py-1.5 text-[11px] font-black text-[#0062B0] transition hover:bg-[#D8F0FD]"
              >
                {copyState === "copied" ? (
                  <Check aria-hidden className="size-3.5 text-[#007547]" />
                ) : (
                  <Copy aria-hidden className="size-3.5" />
                )}
                {copyState === "copied" ? t("copied") : t("copyButton")}
              </button>
            </div>
            {copyState === "failed" ? (
              <p className="mt-1 text-[11px] font-semibold text-[#B01040]">
                {t("copyFailed")}
              </p>
            ) : null}
            <p className="mt-1 text-[10px] font-semibold text-[#6B7C96]">
              {t("expiresOn", { date: formatDate(new Date(freshLink.expiresAt), locale) })}
            </p>
          </div>

          <div className="rounded-xl bg-[#F0FDF8] p-2.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#007547]">
              <MessageCircle aria-hidden className="size-3.5" />
              {t("whatsappTitle")}
            </p>
            <label
              htmlFor={`report-phone-${freshLink.id}`}
              className="mt-1.5 block text-[10px] font-bold text-[#47648A]"
            >
              {t("phoneLabel")}
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <input
                id={`report-phone-${freshLink.id}`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder={t("phonePlaceholder")}
                className="min-w-0 flex-1 rounded-lg border border-[#C9E9E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F274A]"
              />
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] px-3 py-2 text-xs font-black text-white shadow-[0_3px_0_#046C4E] transition active:translate-y-0.5"
              >
                <MessageCircle aria-hidden className="size-3.5" />
                {t("whatsappButton")}
              </button>
            </div>
            <p className="mt-1.5 text-[10px] font-semibold text-[#47648A]">
              {t("whatsappHint")}
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-2.5 rounded-xl border border-dashed border-[#CFE3F2] bg-white/70 px-3 py-2 text-[11px] font-semibold text-[#47648A]">
          {t("whatsappNeedsLink")}
        </p>
      )}

      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
            {t("activeLinksTitle")}
          </p>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-[#009B85] ring-1 ring-[#CDEBE6]">
            {t("activeLinksCount", { count: formattedCount })}
          </span>
        </div>

        {links.length === 0 ? (
          <p className="mt-1.5 text-[11px] font-semibold text-[#6B7C96]">
            {t("noActiveLinks")}
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {links.map((link) => {
              const isRevoking = revokingId === link.id;
              return (
                <li
                  key={link.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCECF7] bg-white px-2.5 py-2"
                >
                  <div className="min-w-0 text-[10px] leading-snug font-semibold text-[#47648A]">
                    <p>
                      {t("createdOn", {
                        date: formatDate(new Date(link.createdAt), locale),
                      })}
                    </p>
                    <p>
                      {t("expiresOn", {
                        date: formatDate(new Date(link.expiresAt), locale),
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevoke(link.id)}
                    disabled={isRevoking}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#F8C7D6] bg-[#FFF1F5] px-2.5 py-1.5 text-[11px] font-black text-[#B01040] transition hover:bg-[#FFE4EC] disabled:opacity-60"
                  >
                    {isRevoking ? (
                      <Loader2 aria-hidden className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 aria-hidden className="size-3.5" />
                    )}
                    {isRevoking ? t("revoking") : t("revokeButton")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
