import { getTranslations } from "next-intl/server";
import { Field, inputClass, selectClass, textareaClass } from "@/components/admin/field";
import { COURSE_THEMES } from "@/lib/validation/admin";

export type CourseFieldDefaults = {
  titleEn?: string;
  titleBn?: string;
  regionNameEn?: string;
  regionNameBn?: string;
  descriptionEn?: string;
  descriptionBn?: string;
  slug?: string;
  themeKey?: string;
  sortOrder?: number;
};

/**
 * Bilingual course fields shared by the create page and the edit page
 * (docs/08 §5.5). Field names match `courseSchema` / `updateCourseSchema`.
 */
export async function CourseFields({
  idPrefix,
  defaults,
}: {
  idPrefix: string;
  defaults?: CourseFieldDefaults;
}) {
  const t = await getTranslations("AdminCourses");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t("titleEnLabel")} htmlFor={`${idPrefix}-title-en`}>
        <input
          id={`${idPrefix}-title-en`}
          name="titleEn"
          required
          maxLength={120}
          autoComplete="off"
          defaultValue={defaults?.titleEn ?? ""}
          placeholder={t("titleEnPlaceholder")}
          className={inputClass}
        />
      </Field>
      <Field label={t("titleBnLabel")} htmlFor={`${idPrefix}-title-bn`}>
        <input
          id={`${idPrefix}-title-bn`}
          name="titleBn"
          required
          maxLength={120}
          autoComplete="off"
          defaultValue={defaults?.titleBn ?? ""}
          placeholder={t("titleBnPlaceholder")}
          className={inputClass}
        />
      </Field>

      <Field label={t("regionEnLabel")} htmlFor={`${idPrefix}-region-en`}>
        <input
          id={`${idPrefix}-region-en`}
          name="regionNameEn"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={defaults?.regionNameEn ?? ""}
          placeholder={t("regionEnPlaceholder")}
          className={inputClass}
        />
      </Field>
      <Field label={t("regionBnLabel")} htmlFor={`${idPrefix}-region-bn`}>
        <input
          id={`${idPrefix}-region-bn`}
          name="regionNameBn"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={defaults?.regionNameBn ?? ""}
          placeholder={t("regionBnPlaceholder")}
          className={inputClass}
        />
      </Field>

      <Field label={t("descriptionEnLabel")} htmlFor={`${idPrefix}-description-en`}>
        <textarea
          id={`${idPrefix}-description-en`}
          name="descriptionEn"
          rows={3}
          maxLength={1000}
          defaultValue={defaults?.descriptionEn ?? ""}
          className={textareaClass}
        />
      </Field>
      <Field label={t("descriptionBnLabel")} htmlFor={`${idPrefix}-description-bn`}>
        <textarea
          id={`${idPrefix}-description-bn`}
          name="descriptionBn"
          rows={3}
          maxLength={1000}
          defaultValue={defaults?.descriptionBn ?? ""}
          className={textareaClass}
        />
      </Field>

      <Field
        label={t("slugLabel")}
        htmlFor={`${idPrefix}-slug`}
        hint={t("slugHint")}
        className="sm:col-span-2"
      >
        <input
          id={`${idPrefix}-slug`}
          name="slug"
          maxLength={80}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={defaults?.slug ?? ""}
          placeholder={t("slugPlaceholder")}
          className={inputClass}
        />
      </Field>

      <Field label={t("themeLabel")} htmlFor={`${idPrefix}-theme`}>
        <select
          id={`${idPrefix}-theme`}
          name="themeKey"
          defaultValue={defaults?.themeKey ?? "meadow"}
          className={selectClass}
        >
          {COURSE_THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {t(`themes.${theme}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={t("sortOrderLabel")}
        htmlFor={`${idPrefix}-sort-order`}
        hint={t("sortOrderHint")}
      >
        <input
          id={`${idPrefix}-sort-order`}
          name="sortOrder"
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          step={1}
          required
          defaultValue={defaults?.sortOrder ?? 0}
          className={inputClass}
        />
      </Field>
    </div>
  );
}
