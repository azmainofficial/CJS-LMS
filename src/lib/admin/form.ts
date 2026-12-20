/** Reads a string FormData field, returning "" when missing or non-string. */
export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
