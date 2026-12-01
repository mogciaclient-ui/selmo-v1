export function reportFormValues(common: Record<string, unknown>, individual: Record<string, unknown>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...common, ...individual })) {
    if (typeof value === 'string' || typeof value === 'number') values[key] = String(value);
  }
  values.showNextActionOnCalendar = common.showNextActionOnCalendar === true ? '1' : '';
  if (Array.isArray(common.products) && common.products.length) {
    const products = common.products as Array<{ name: string; amount?: string; quantity?: string; main?: boolean }>;
    values.__productRows = JSON.stringify(products.map((product, index) => ({ id: index + 1, name: product.name, amount: String(product.amount ?? ''), quantity: String(product.quantity ?? '') })));
    values.__mainId = String(Math.max(0, products.findIndex(product => product.main)) + 1);
    values.__perProduct = products.some(product => product.amount || product.quantity) ? '1' : '';
  }
  return values;
}

export function sameReportValues(left: Record<string, string>, right: Record<string, string>): boolean {
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && left[key] === right[key]);
}

export function editedReportFields(values: Record<string, string>, draft?: Record<string, string>): string[] {
  const fields = new Set(Object.keys(values).filter(key => values[key] !== '' && !key.startsWith('__')));
  if (draft) {
    try {
      const saved = JSON.parse(draft.__editedFields ?? 'null');
      if (Array.isArray(saved) && saved.every(field => typeof field === 'string')) saved.forEach(field => fields.add(field));
      else Object.keys(draft).filter(key => !key.startsWith('__')).forEach(key => fields.add(key));
    } catch { Object.keys(draft).filter(key => !key.startsWith('__')).forEach(key => fields.add(key)); }
  }
  return [...fields];
}
