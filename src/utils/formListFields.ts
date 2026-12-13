// DOM-free helpers for the add/remove text rows in admin forms.

/**
 * Rows to show for a saved list: its entries in order, or one blank row so the
 * admin always has an input to type into.
 */
export function editableListRows(values: readonly string[] | null | undefined): string[] {
  return values && values.length > 0 ? [...values] : [''];
}

/**
 * Appends the rows as `name[0]`, `name[1]`, ... in display order. Each row is
 * trimmed and blank rows are dropped, so the indexes stay contiguous. When every
 * row is blank no key is sent, which the API stores as an empty list.
 */
export function appendArrayField(formBody: FormData, name: string, values: readonly string[]): void {
  values
    .map((value) => value.trim())
    .filter((value) => value !== '')
    .forEach((value, index) => {
      formBody.append(`${name}[${index}]`, value);
    });
}
