import 'server-only';
import { resolveAxcelAccess } from '@/domain/axcel/access';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { requireAuth } from '@/lib/auth/require-auth';
import type { AuthContext } from '@/lib/auth/types';
import type { Settings } from '@/domain/axcel/types';
export function isManager(user:AuthContext){return user.role!=='sales_rep';}
export function isDeveloper(user:AuthContext){return user.canSwitchRole===true;}
export async function axcelUser(){const user=await requireAuth();if(user.workspace!=='axcel')notFound();return user;}
export async function accessFor(user:AuthContext,settings:Settings){
 const h=await headers();return resolveAxcelAccess({role:user.role,employeeId:user.employeeId,developer:isDeveloper(user)},settings,name=>h.get(name),{production:process.env.NODE_ENV==='production',vercel:process.env.VERCEL==='1',trustedHeader:process.env.AXCEL_TRUSTED_IP_HEADER,demoMode:process.env.AXCEL_DEMO_MODE==='true',cidrs:process.env.AXCEL_INTERNAL_CIDRS});
}
export type AxcelAccess=Awaited<ReturnType<typeof accessFor>>;
