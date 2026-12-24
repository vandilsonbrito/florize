interface FieldState {
  isEditing: boolean;
  errorWhenEditingStarted?: string;
  error?: string;
}

/** While the person types, nothing changes: no new error appears and the current one stays. */
export function getVisibleError({
  isEditing,
  errorWhenEditingStarted,
  error,
}: FieldState): string | undefined {
  return isEditing ? errorWhenEditingStarted : error;
}
