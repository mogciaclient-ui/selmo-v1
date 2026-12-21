import holidayJp from '@holiday-jp/holiday_jp';
import type {Settings} from './types.ts';
import {period,closingMonth} from './rules.ts';
// Published Cabinet Office holiday dates verified through 2027. Later years require an update or a manual month override.
export const holidayCoverage={from:2000,to:2027,source:'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html'};
const nationalHolidays=holidayJp.holidays as Record<string,{name:string}>;
export function calendarMonth(month:string,settings:Settings){
 const range=period(month);const dates:{date:string;name:string;business:boolean}[]=[];let covered=true;
 for(let cursor=Date.parse(range.from+'T00:00:00Z');cursor<=Date.parse(range.to+'T00:00:00Z');cursor+=86400000){
  const d=new Date(cursor),date=d.toISOString().slice(0,10),year=d.getUTCFullYear();
  if(year<holidayCoverage.from||year>holidayCoverage.to)covered=false;
  const name=settings.special_holidays?.[date]||nationalHolidays[date]?.name||([0,6].includes(d.getUTCDay())?'土日':'');
  dates.push({date,name,business:!name});
 }
 const manual=settings.business_days[month];const override=Number.isInteger(manual)&&manual>=0;
 return {...range,days:override?manual:covered?dates.filter(d=>d.business).length:null,source:override?'manual':'automatic',dates,covered};
}
export function calendarBusinessDays(from:string,to:string,settings:Settings){
 let cursor=closingMonth(from),sum=0;const end=closingMonth(to),missing:string[]=[];
 for(let i=0;i<24;i++){
  const result=calendarMonth(cursor,settings);if(result.days===null)missing.push(cursor);else sum+=result.days;
  if(cursor===end)break;const[y,m]=cursor.split('-').map(Number);cursor=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
 }
 return {days:missing.length?null:sum,missing};
}

export function withBusinessDayOverride(current:Record<string,number>,month:string,rawDays:string,clear=false){
 const days=rawDays.trim(),next={...current};
 if(!month){if(days||clear)throw new Error('営業日数を設定する月度を選んでください。');return next;}
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw new Error('月度を確認してください。');
 if(clear){delete next[month];return next;}
 const {from,to}=period(month),maximum=(Date.parse(to)-Date.parse(from))/86400000+1;
 if(!/^\d+$/.test(days)||!Number.isInteger(Number(days))||Number(days)>maximum)throw new Error('営業日数を0以上の整数で入力してください。空欄では保存できません。');
 next[month]=Number(days);return next;
}
