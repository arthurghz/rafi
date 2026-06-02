const nf = new Intl.NumberFormat('es-PY');

/** Format integer Guaraníes as `₲ 35.000`. */
export function formatGs(amount: number): string {
  return `₲ ${nf.format(amount)}`;
}
