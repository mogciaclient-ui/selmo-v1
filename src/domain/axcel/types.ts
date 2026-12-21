export type Values = Record<string, string | number | string[]>;
export type Customer = { id:string; organization_id:string; department_id:string; employee_id:string; name:string; profile:Values; version:number; updated_at:string };
export type Action = { id:string; organization_id:string; department_id:string; employee_id:string; customer_id:string; visit_at:string; values:Values; version:number; updated_at:string };
export type Contract = { customer_id:string; details:Values };
export type Member = { id:string; name:string; departmentId:string };
export type Settings = { warning_days:number; alert_days:number; fiscal_start_month:number; manager_money:boolean; money_employee_ids:string[]; internal_cidrs:string[]; business_days:Record<string,number>; special_holidays:Record<string,string>; manager_user_ids:string[] };
export const defaultSettings:Settings = { warning_days:40,alert_days:60,fiscal_start_month:4,manager_money:false,money_employee_ids:[],internal_cidrs:[],business_days:{},special_holidays:{},manager_user_ids:[] };
export type ScopeData = {customers:Customer[];actions:Action[];history?:Action[];contracts:Contract[];members:Member[];settings:Settings};

export type VisitCustomer={id:string;name:string;address:string;contact:string;previousActivity:string;previousHomework:string};
