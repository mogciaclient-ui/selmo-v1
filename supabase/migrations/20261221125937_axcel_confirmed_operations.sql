begin;
set local lock_timeout='10s';
alter table public.axcel_settings add column special_holidays jsonb not null default '{}' check(jsonb_typeof(special_holidays)='object');
alter table public.axcel_settings add column manager_user_ids uuid[] not null default '{}';
-- Only add an AXCEL-specific grant; never change the existing Sales account or memberships.
insert into public.axcel_settings(organization_id,manager_user_ids)
select organization_id,array[id] from public.app_users where firebase_uid='xubZZDsisaVPLJTdePs2gZrn6Kn2' and email='nishimura@alpha-communications.co.jp' and status='active'
on conflict(organization_id) do update set manager_user_ids=array(select distinct unnest(axcel_settings.manager_user_ids||excluded.manager_user_ids));
create or replace function public.save_axcel_customer(p_org uuid,p_actor uuid,p_id uuid,p_version integer,p_employee uuid,p_name text,p_profile jsonb,p_finance jsonb default null) returns uuid
language plpgsql set search_path=public as $$
declare actor public.app_users%rowtype; owner_dept uuid; row_dept uuid; saved uuid; allowed_money boolean; manager_grant boolean;
begin
 select * into strict actor from public.app_users where id=p_actor and organization_id=p_org and status='active';
 manager_grant:=exists(select 1 from public.axcel_settings where organization_id=p_org and actor.id=any(manager_user_ids));
 if actor.workspace<>'axcel' and actor.role<>'organization_admin' and not manager_grant then raise exception 'AXCELへのアクセス権限がありません。'; end if;
 if manager_grant then actor.role:='department_admin'; end if;
 select e.primary_department_id into strict owner_dept from public.employees e join public.app_users u on u.employee_id=e.id
 where e.id=p_employee and e.organization_id=p_org and e.workspace='axcel' and u.workspace='axcel' and u.status='active' and u.role in ('sales_rep','department_admin_sales_rep');
 if actor.role='sales_rep' and p_employee<>actor.employee_id then raise exception '担当者を変更する権限がありません。'; end if;
 if actor.role<>'organization_admin' and not manager_grant and not exists(select 1 from public.app_user_departments where app_user_id=actor.id and department_id=owner_dept and workspace='axcel') then raise exception 'この部門を変更する権限がありません。'; end if;
 if p_id is not null then
  select department_id into strict row_dept from public.axcel_customers where id=p_id and organization_id=p_org and (actor.role<>'sales_rep' or employee_id=actor.employee_id) for update;
  if actor.role<>'organization_admin' and not manager_grant and not exists(select 1 from public.app_user_departments where app_user_id=actor.id and department_id=row_dept and workspace='axcel') then raise exception 'この顧客を変更する権限がありません。'; end if;
  update public.axcel_customers set employee_id=p_employee,department_id=owner_dept,name=p_name,profile=p_profile,version=version+1,updated_at=now() where id=p_id and version=p_version returning id into saved;
  if saved is null then raise exception '別の画面で更新されました。再読み込みしてください。'; end if;
 else
  insert into public.axcel_customers(organization_id,department_id,employee_id,name,profile) values(p_org,owner_dept,p_employee,p_name,p_profile) returning id into saved;
 end if;
 if p_finance is not null then
  allowed_money := actor.role in ('department_admin','department_admin_sales_rep','organization_admin');
  if not allowed_money then raise exception '金額を変更する権限がありません。'; end if;
  insert into public.axcel_contracts(customer_id,organization_id,details) values(saved,p_org,p_finance) on conflict(customer_id) do update set details=excluded.details,updated_at=now();
 end if;
 return saved;
end $$;
create or replace function public.save_axcel_action(p_org uuid,p_actor uuid,p_id uuid,p_version integer,p_customer uuid,p_visit timestamptz,p_values jsonb,p_delete boolean default false) returns uuid
language plpgsql set search_path=public as $$
declare actor public.app_users%rowtype; target public.axcel_customers%rowtype; saved uuid;
begin
 select * into strict actor from public.app_users where id=p_actor and organization_id=p_org and workspace='axcel' and status='active' and role in ('sales_rep','department_admin_sales_rep');
 if not p_delete then
  if p_values ? 'a14' and (jsonb_typeof(p_values->'a14')<>'string' or p_values->>'a14' not in ('採用力診断','DX','ESG','決算書','セキュリティ','予定なし')) then raise exception '取得予定は診断を1つだけ選んでください。'; end if;
  if coalesce(p_values->>'a15','') not in ('','提案なし') and coalesce(p_values->>'a14','') in ('','予定なし') then raise exception '診断結果に対応する取得予定を選んでください。'; end if;
 end if;
 select * into strict target from public.axcel_customers where id=p_customer and organization_id=p_org;
 if actor.role='sales_rep' and target.employee_id<>actor.employee_id then raise exception 'この顧客へ登録する権限がありません。'; end if;
 if not exists(select 1 from public.app_user_departments where app_user_id=actor.id and department_id=target.department_id and workspace='axcel') then raise exception 'この部門へ登録する権限がありません。'; end if;
 if p_id is null then
  if p_delete then raise exception '対象の行動がありません。'; end if;
  insert into public.axcel_actions(organization_id,department_id,employee_id,customer_id,visit_at,fields) values(p_org,target.department_id,actor.employee_id,p_customer,p_visit,p_values) returning id into saved;
 else
  update public.axcel_actions set customer_id=p_customer,department_id=target.department_id,visit_at=p_visit,fields=p_values,deleted_at=case when p_delete then now() else null end,version=version+1,updated_at=now()
  where id=p_id and organization_id=p_org and employee_id=actor.employee_id and version=p_version and deleted_at is null returning id into saved;
  if saved is null then raise exception '更新権限がないか、別の画面で更新されました。再読み込みしてください。'; end if;
 end if;
 return saved;
end $$;
create function public.save_axcel_holiday(p_org uuid,p_actor uuid,p_date date,p_name text,p_remove boolean default false) returns void
language plpgsql set search_path=public as $$
declare actor public.app_users%rowtype;
begin
 select * into strict actor from public.app_users where id=p_actor and organization_id=p_org and status='active';
 if not ((actor.workspace='axcel' and actor.role in ('department_admin','department_admin_sales_rep','organization_admin')) or actor.role='organization_admin' or exists(select 1 from public.axcel_settings where organization_id=p_org and actor.id=any(manager_user_ids))) then raise exception '休日を変更できるのは管理者です。'; end if;
 if p_date is null or p_date<'2000-01-01' or p_date>'2099-12-31' or (not p_remove and (p_name is null or length(btrim(p_name)) not between 1 and 100)) then raise exception '休日の日付・名称を確認してください。'; end if;
 insert into public.axcel_settings(organization_id,special_holidays) values(p_org,case when p_remove then '{}'::jsonb else jsonb_build_object(p_date::text,btrim(p_name)) end)
 on conflict(organization_id) do update set special_holidays=case when p_remove then axcel_settings.special_holidays-p_date::text else axcel_settings.special_holidays||excluded.special_holidays end,updated_at=now();
end $$;
revoke all on function public.save_axcel_holiday(uuid,uuid,date,text,boolean) from public,anon,authenticated;
grant execute on function public.save_axcel_holiday(uuid,uuid,date,text,boolean) to service_role;
commit;
