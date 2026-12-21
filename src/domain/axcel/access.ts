import {BlockList,isIP} from 'node:net';
import type {Settings} from './types.ts';
type Actor={role:string;employeeId:string;developer:boolean};
type Environment={production:boolean;vercel:boolean;trustedHeader?:string;cidrs?:string;demoMode?:boolean};
export function resolveAxcelAccess(user:Actor,settings:Settings,getHeader:(name:string)=>string|null,env:Environment){
 const mobile=/Android|iPhone|iPad|Mobile/i.test(getHeader('user-agent')??'');
 const header=env.vercel?'x-vercel-forwarded-for':env.trustedHeader;
 const ip=header?(getHeader(header)?.split(',')[0].trim()??''):'';
 const ranges=env.cidrs!==undefined?env.cidrs.split(',').map(v=>v.trim()).filter(Boolean):settings.internal_cidrs;
 const blocks=new BlockList();let validRanges=0;
 for(const range of ranges){try{const parts=range.split('/');if(parts.length>2)continue;const[address,prefix]=parts;const family=isIP(address);if(!family)continue;if(prefix!==undefined){if(!/^\d+$/.test(prefix)||Number(prefix)<1||Number(prefix)>(family===6?128:32))continue;blocks.addSubnet(address,Number(prefix),family===6?'ipv6':'ipv4');}else blocks.addAddress(address,family===6?'ipv6':'ipv4');validRanges++;}catch{/* Invalid ranges grant nothing. */}}
 const local=!env.production&&user.developer&&/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(getHeader('host')??'');
 const internal=local||Boolean(header&&isIP(ip)&&blocks.check(ip,isIP(ip)===6?'ipv6':'ipv4'));
 const demo=env.demoMode===true;
 const full=(internal||demo)&&!mobile;
 const manager=['department_admin','department_admin_sales_rep','organization_admin'].includes(user.role);
 return {full,mobile,internal,demo,configured:validRanges>0&&!!header,money:full,moneyEdit:full&&(user.developer||manager),settings:user.developer,calendar:manager||user.developer};
}
