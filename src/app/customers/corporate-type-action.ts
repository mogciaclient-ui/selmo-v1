"use server";

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/get-current-user';
import { corporateTypes } from '@/domain/customers/corporate-types';

export type CorporateTypeState = { success?: boolean; message?: string };
const schema = z.object({ customerId: z.uuid(), corporateType: z.union([z.enum(corporateTypes), z.literal('')]) });

export async function updateCorporateType(_: CorporateTypeState, form: FormData): Promise<CorporateTypeState> {
  const context = await getCurrentUser();
  if (!context) return { message: 'ログインし直してください。' };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: '法人区分を選び直してください。' };
  let lookup = context.db.from('customers').select('id,external_id,department_id,registration_details')
    .eq('organization_id', context.organizationId).eq('id', parsed.data.customerId);
  if (context.role !== 'organization_admin') lookup = lookup.in('department_id', context.departmentIds);
  const { data: customer, error: lookupError } = await lookup.maybeSingle();
  if (lookupError) return { message: '顧客情報を取得できませんでした。' };
  if (!customer) return { message: 'この顧客を変更する権限がありません。' };
  const details = customer.registration_details ?? {};
  let update = context.db.from('customers').update({ registration_details: { ...details, corporateType: parsed.data.corporateType } })
    .eq('organization_id', context.organizationId).eq('id', customer.id);
  if (context.role !== 'organization_admin') update = update.in('department_id', context.departmentIds);
  // Avoid overwriting contact/branch changes saved while this request was running.
  update = customer.registration_details === null ? update.is('registration_details', null) : update.eq('registration_details', JSON.stringify(customer.registration_details));
  const { data: saved, error } = await update.select('id').maybeSingle();
  if (error) return { message: '法人区分を保存できませんでした。' };
  if (!saved) return { message: '顧客情報が更新されました。ページを再読み込みして保存し直してください。' };
  revalidatePath(`/customers/${customer.external_id}`);
  revalidatePath(`/customers/${customer.id}`);
  revalidatePath('/customers');
  return { success: true, message: '法人区分を保存しました。' };
}
