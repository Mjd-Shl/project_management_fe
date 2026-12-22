export function allUnique<T>(values: readonly T[]) {
  return new Set(values).size === values.length;
}
