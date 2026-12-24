/** Joins the names that apply, as in `joinClasses(styles.button, isLarge && styles.large)`. */
export function joinClasses(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
