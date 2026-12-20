import Link from "next/link";
import { Home } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default async function NotFound() {
  const t = await getTranslations("NotFound");

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-3xl border bg-card p-8 text-center shadow-sm">
        <span aria-hidden className="text-5xl">
          🧭
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("description")}</p>
        <Link
          href="/sign-in"
          className={cn(buttonVariants({ size: "lg" }), "mt-6 h-10 rounded-full px-5")}
        >
          <Home aria-hidden className="size-4" />
          {t("backToSignIn")}
        </Link>
      </div>
    </div>
  );
}
