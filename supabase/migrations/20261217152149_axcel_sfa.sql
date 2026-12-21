begin;
set local lock_timeout='10s';
create table public.axcel_customers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 department_id uuid not null references public.departments(id), employee_id uuid not null references public.employees(id),
 workspace text not null default 'axcel' check(workspace='axcel'), name text not null check(length(btrim(name)) between 1 and 200),
 profile jsonb not null default '{}' check(jsonb_typeof(profile)='object'), version integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index axcel_customers_scope on public.axcel_customers(organization_id,department_id,employee_id);
create table public.axcel_actions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 department_id uuid not null references public.departments(id), employee_id uuid not null references public.employees(id),
 customer_id uuid not null references public.axcel_customers(id), workspace text not null default 'axcel' check(workspace='axcel'),
 visit_at timestamptz not null, fields jsonb not null default '{}' check(jsonb_typeof(fields)='object'),
 version integer not null default 1, deleted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index axcel_actions_scope on public.axcel_actions(organization_id,employee_id,visit_at) where deleted_at is null;
create index axcel_actions_customer on public.axcel_actions(customer_id,visit_at) where deleted_at is null;
create table public.axcel_contracts (
 customer_id uuid primary key references public.axcel_customers(id) on delete cascade, organization_id uuid not null references public.organizations(id),
 workspace text not null default 'axcel' check(workspace='axcel'), details jsonb not null default '{}' check(jsonb_typeof(details)='object'), updated_at timestamptz not null default now()
);
create index axcel_customers_employee on public.axcel_customers(employee_id);
create index axcel_customers_department on public.axcel_customers(department_id);
create index axcel_actions_employee on public.axcel_actions(employee_id);
create index axcel_actions_department on public.axcel_actions(department_id);
create index axcel_contracts_org on public.axcel_contracts(organization_id);
create table public.axcel_settings (
 organization_id uuid primary key references public.organizations(id), workspace text not null default 'axcel' check(workspace='axcel'),
 warning_days integer not null default 40 check(warning_days>0), alert_days integer not null default 60 check(alert_days>warning_days),
 fiscal_start_month integer not null default 4 check(fiscal_start_month between 1 and 12), manager_money boolean not null default false,
 money_employee_ids uuid[] not null default '{}', internal_cidrs text[] not null default '{}',
 business_days jsonb not null default '{}' check(jsonb_typeof(business_days)='object'), updated_at timestamptz not null default now()
);
create trigger enforce_workspace_boundary before insert or update on public.axcel_customers for each row execute function public.enforce_workspace_boundary('department_id','departments','id','employee_id','employees','id');
create trigger enforce_workspace_boundary before insert or update on public.axcel_actions for each row execute function public.enforce_workspace_boundary('department_id','departments','id','employee_id','employees','id','customer_id','axcel_customers','id');
create trigger enforce_workspace_boundary before insert or update on public.axcel_contracts for each row execute function public.enforce_workspace_boundary('customer_id','axcel_customers','id');
create trigger enforce_workspace_boundary before insert or update on public.axcel_settings for each row execute function public.enforce_workspace_boundary();
alter table public.axcel_customers enable row level security;
alter table public.axcel_actions enable row level security;
alter table public.axcel_contracts enable row level security;
alter table public.axcel_settings enable row level security;
revoke all on public.axcel_customers,public.axcel_actions,public.axcel_contracts,public.axcel_settings from anon,authenticated;
grant all on public.axcel_customers,public.axcel_actions,public.axcel_contracts,public.axcel_settings to service_role;

create function public.save_axcel_customer(p_org uuid,p_actor uuid,p_id uuid,p_version integer,p_employee uuid,p_name text,p_profile jsonb,p_finance jsonb default null) returns uuid
language plpgsql set search_path=public as $$
declare actor public.app_users%rowtype; owner_dept uuid; row_dept uuid; saved uuid; allowed_money boolean;
begin
 select * into strict actor from public.app_users where id=p_actor and organization_id=p_org and status='active' and (workspace='axcel' or role='organization_admin');
 select e.primary_department_id into strict owner_dept from public.employees e join public.app_users u on u.employee_id=e.id
 where e.id=p_employee and e.organization_id=p_org and e.workspace='axcel' and u.workspace='axcel' and u.status='active' and u.role in ('sales_rep','department_admin_sales_rep');
 if actor.role='sales_rep' and p_employee<>actor.employee_id then raise exception '担当者を変更する権限がありません。'; end if;
 if actor.role<>'organization_admin' and not exists(select 1 from public.app_user_departments where app_user_id=actor.id and department_id=owner_dept and workspace='axcel') then raise exception 'この部門を変更する権限がありません。'; end if;
 if p_id is not null then
  select department_id into strict row_dept from public.axcel_customers where id=p_id and organization_id=p_org and (actor.role<>'sales_rep' or employee_id=actor.employee_id) for update;
  if actor.role<>'organization_admin' and not exists(select 1 from public.app_user_departments where app_user_id=actor.id and department_id=row_dept and workspace='axcel') then raise exception 'この顧客を変更する権限がありません。'; end if;
  update public.axcel_customers set employee_id=p_employee,department_id=owner_dept,name=p_name,profile=p_profile,version=version+1,updated_at=now() where id=p_id and version=p_version returning id into saved;
  if saved is null then raise exception '別の画面で更新されました。再読み込みしてください。'; end if;
 else
  insert into public.axcel_customers(organization_id,department_id,employee_id,name,profile) values(p_org,owner_dept,p_employee,p_name,p_profile) returning id into saved;
 end if;
 if p_finance is not null then
  allowed_money := (actor.firebase_uid='glyYq4V5XeS1mNkAFCbfGnu3YeP2' and actor.role='organization_admin') or (actor.role in ('department_admin','department_admin_sales_rep','organization_admin') and coalesce((select manager_money from public.axcel_settings where organization_id=p_org),false)) or actor.employee_id=any(coalesce((select money_employee_ids from public.axcel_settings where organization_id=p_org),'{}'::uuid[]));
  if not allowed_money then raise exception '金額を変更する権限がありません。'; end if;
  insert into public.axcel_contracts(customer_id,organization_id,details) values(saved,p_org,p_finance) on conflict(customer_id) do update set details=excluded.details,updated_at=now();
 end if;
 return saved;
end $$;
create function public.save_axcel_action(p_org uuid,p_actor uuid,p_id uuid,p_version integer,p_customer uuid,p_visit timestamptz,p_values jsonb,p_delete boolean default false) returns uuid
language plpgsql set search_path=public as $$
declare actor public.app_users%rowtype; target public.axcel_customers%rowtype; saved uuid;
begin
 select * into strict actor from public.app_users where id=p_actor and organization_id=p_org and workspace='axcel' and status='active' and role in ('sales_rep','department_admin_sales_rep');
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
revoke all on function public.save_axcel_customer(uuid,uuid,uuid,integer,uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.save_axcel_action(uuid,uuid,uuid,integer,uuid,timestamptz,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.save_axcel_customer(uuid,uuid,uuid,integer,uuid,text,jsonb,jsonb) to service_role;
grant execute on function public.save_axcel_action(uuid,uuid,uuid,integer,uuid,timestamptz,jsonb,boolean) to service_role;
commit;
