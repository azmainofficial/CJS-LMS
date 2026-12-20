import type en from "@/messages/en.json";

type Messages = typeof en;

declare global {
  // Enables typed translation keys in next-intl (useTranslations/getTranslations).
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- declaration merging requires an interface
  interface IntlMessages extends Messages {}
}
