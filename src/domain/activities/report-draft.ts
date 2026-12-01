import { z } from 'zod';

const productRows = z.array(z.object({ id: z.number().int().positive(), name: z.string().max(200), amount: z.string().max(20), quantity: z.string().max(20) })).min(1).max(20);
export const reportDraftValues = z.record(z.string().max(100), z.string().max(100000)).superRefine((values, context) => {
  const invalid = (name: string) => context.addIssue({ code: 'custom', path: [name], message: '下書きの内容を確認してください。' });
  if (JSON.stringify(values).length > 200000) invalid('size');
  if (values.salesType !== undefined && !['IT営業活動', 'IT営業外活動', 'IT同行活動', 'CS営業活動', 'CS営業外活動', 'アルファサポート'].includes(values.salesType)) invalid('salesType');
  if (values.activityStatus !== undefined && !['提案中', '受注', '失注'].includes(values.activityStatus)) invalid('activityStatus');
  if (values.registrationType !== undefined && !['actual', 'planned'].includes(values.registrationType)) invalid('registrationType');
  if (values.__productRows !== undefined) {
    try { if (!productRows.safeParse(JSON.parse(values.__productRows)).success) invalid('__productRows'); }
    catch { invalid('__productRows'); }
  }
});
