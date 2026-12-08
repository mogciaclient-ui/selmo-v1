import {z} from 'zod';
import {getCurrentUser} from '@/lib/auth/get-current-user';
import {getActionPlan} from '@/infrastructure/supabase/action-plan-repository';
import {boardFields,boardValues,boardValueLabel} from '@/domain/action-plan/fields';
import {encodeCsv} from '@/lib/csv/encode';
export async function GET(request:Request) {
  const context=await getCurrentUser();
  if(!context) return Response.json({message:'ログインし直してください。'},{status:401});
  const parsed=z.iso.date().safeParse(new URL(request.url).searchParams.get('date'));
  if(!parsed.success) return Response.json({message:'日付を指定してください。'},{status:400});
  try {
    const rows=await getActionPlan(context,parsed.data);
    const labels=['担当者',...boardFields.flatMap(([key,label])=>key==='customerContact'?['客先名',label]:[label])];
    const data=rows.map(row=>{const values=boardValues(row);return [row.ownerName,...boardFields.flatMap(([key])=>key==='customerContact'?[row.customerName,values[key]]:[boardValueLabel(key,values[key])])];});
    return new Response(encodeCsv([labels,...data]),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="action-plan_${parsed.data}.csv"; filename*=UTF-8''${encodeURIComponent(`行動予定表_${parsed.data}.csv`)}`,'Cache-Control':'private, no-store'}});
  } catch { return Response.json({message:'行動予定表を書き出せませんでした。'},{status:503}); }
}
