-- Apply before deploying workspace-aware application code.
begin;
set local lock_timeout = '10s';
set local statement_timeout = '120s';

-- Lock and fingerprint existing data before changing the schema.
create temporary table workspace_migration_baseline(table_name text primary key, row_count bigint, digest text) on commit drop;
do $$ declare t text; begin
  foreach t in array array['departments','employees','app_users','app_user_departments','customers','activities','opportunities','products','activity_ai_analyses','activity_individual_reports','activity_report_drafts','employee_voice_references','monthly_customer_pickups','target_note_history','personal_todos','processing_tasks','personal_daily_reports','monthly_sales_goals','visit_check_sheets','sales_manuals','roleplay_scenarios','roleplay_sessions'] loop
    execute format('lock table public.%I in access exclusive mode',t);
    execute format('insert into workspace_migration_baseline select %L,count(*),md5(coalesce(string_agg(md5(to_jsonb(r)::text),'''' order by md5(to_jsonb(r)::text)),'''')) from public.%I r',t,t);
  end loop;
end $$;

alter table public.departments add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index departments_workspace_idx on public.departments(workspace);
alter table public.employees add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index employees_workspace_idx on public.employees(workspace);
alter table public.app_users add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index app_users_workspace_idx on public.app_users(workspace);
alter table public.app_user_departments add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index app_user_departments_workspace_idx on public.app_user_departments(workspace);
alter table public.customers add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index customers_workspace_idx on public.customers(workspace);
alter table public.activities add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index activities_workspace_idx on public.activities(workspace);
alter table public.opportunities add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index opportunities_workspace_idx on public.opportunities(workspace);
alter table public.products add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index products_workspace_idx on public.products(workspace);
alter table public.activity_ai_analyses add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index activity_ai_analyses_workspace_idx on public.activity_ai_analyses(workspace);
alter table public.activity_individual_reports add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index activity_individual_reports_workspace_idx on public.activity_individual_reports(workspace);
alter table public.activity_report_drafts add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index activity_report_drafts_workspace_idx on public.activity_report_drafts(workspace);
alter table public.employee_voice_references add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index employee_voice_references_workspace_idx on public.employee_voice_references(workspace);
alter table public.monthly_customer_pickups add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index monthly_customer_pickups_workspace_idx on public.monthly_customer_pickups(workspace);
alter table public.target_note_history add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index target_note_history_workspace_idx on public.target_note_history(workspace);
alter table public.personal_todos add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index personal_todos_workspace_idx on public.personal_todos(workspace);
alter table public.processing_tasks add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index processing_tasks_workspace_idx on public.processing_tasks(workspace);
alter table public.personal_daily_reports add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index personal_daily_reports_workspace_idx on public.personal_daily_reports(workspace);
alter table public.monthly_sales_goals add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index monthly_sales_goals_workspace_idx on public.monthly_sales_goals(workspace);
alter table public.visit_check_sheets add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index visit_check_sheets_workspace_idx on public.visit_check_sheets(workspace);
alter table public.sales_manuals add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index sales_manuals_workspace_idx on public.sales_manuals(workspace);
alter table public.roleplay_scenarios add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index roleplay_scenarios_workspace_idx on public.roleplay_scenarios(workspace);
alter table public.roleplay_sessions add column workspace text not null default 'sales' check (workspace in ('sales', 'axcel'));
create index roleplay_sessions_workspace_idx on public.roleplay_sessions(workspace);

-- Preserve every existing record in sales. AXCEL starts as an independent department.
insert into public.departments(organization_id,name,workspace)
select distinct organization_id, 'AXCEL部門', 'axcel' from public.app_users;

-- Stop transactionally if existing records already span the two boundaries.
do $$ declare r record; invalid boolean; begin
  for r in
    select c.table_name,c.column_name,ccu.table_name parent_table,ccu.column_name parent_column
    from information_schema.key_column_usage c
    join information_schema.referential_constraints rc on rc.constraint_name=c.constraint_name and rc.constraint_schema=c.constraint_schema
    join information_schema.constraint_column_usage ccu on ccu.constraint_name=rc.unique_constraint_name and ccu.constraint_schema=rc.unique_constraint_schema
    where c.table_schema='public' and c.column_name in ('department_id','primary_department_id','employee_id','activity_id','customer_id','pickup_id','scenario_id','app_user_id','assigned_employee_id','assignee_user_id','source_activity_id','merged_into_id')
      and exists(select 1 from information_schema.columns x where x.table_schema='public' and x.table_name=c.table_name and x.column_name='workspace')
      and exists(select 1 from information_schema.columns x where x.table_schema='public' and x.table_name=ccu.table_name and x.column_name='workspace')
  loop
    execute format('select exists(select 1 from public.%I t join public.%I p on t.%I=p.%I where t.workspace<>p.workspace)',r.table_name,r.parent_table,r.column_name,r.parent_column) into invalid;
    if invalid then raise exception 'Resolve existing cross-workspace relationship: %.%',r.table_name,r.column_name; end if;
  end loop;
end $$;

-- Validate relationships on every write, including writes made inside RPCs/triggers.
create function public.enforce_workspace_boundary() returns trigger
language plpgsql set search_path=public as $$
declare
  body jsonb := to_jsonb(new);
  r record;
  parent_workspace text;
  parent_org text;
  requested text := nullif(current_setting('request.headers', true),'')::jsonb->>'x-selmo-workspace';
begin
  if tg_op='UPDATE' and new.workspace <> old.workspace then raise exception 'Workspace is immutable'; end if;
  if requested is not null and new.workspace <> requested then
    -- RPC inserts use the column default; inherit their authenticated request scope.
    if tg_op='INSERT' then new.workspace := requested; else raise exception 'Workspace request mismatch'; end if;
  end if;
  for r in
    select c.column_name, ccu.table_name parent_table, ccu.column_name parent_column
    from information_schema.key_column_usage c
    join information_schema.referential_constraints rc on rc.constraint_name=c.constraint_name and rc.constraint_schema=c.constraint_schema
    join information_schema.constraint_column_usage ccu on ccu.constraint_name=rc.unique_constraint_name and ccu.constraint_schema=rc.unique_constraint_schema
    where c.table_schema='public' and c.table_name=tg_table_name
      and c.column_name in ('department_id','primary_department_id','employee_id','activity_id','customer_id','pickup_id','scenario_id','app_user_id','assigned_employee_id','assignee_user_id','source_activity_id','merged_into_id')
      and exists(select 1 from information_schema.columns x where x.table_schema='public' and x.table_name=ccu.table_name and x.column_name='workspace')
  loop
    if body->>r.column_name is null then continue; end if;
    execute format('select workspace, to_jsonb(p)->>''organization_id'' from public.%I p where %I=$1::uuid',r.parent_table,r.parent_column)
      into parent_workspace,parent_org using body->>r.column_name;
    -- Internal triggers (e.g. target history) inherit from the parent when no HTTP scope exists.
    if tg_op='INSERT' and requested is null and tg_table_name='target_note_history' then new.workspace:=parent_workspace; end if;
    if parent_workspace is distinct from new.workspace then raise exception 'Cross-workspace relationship: %.%',tg_table_name,r.column_name; end if;
    if body->>'organization_id' is not null and parent_org is not null and body->>'organization_id' <> parent_org then raise exception 'Cross-organization relationship'; end if;
  end loop;
  return new;
end $$;
create trigger enforce_workspace_boundary before insert or update on public.departments for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.employees for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.app_users for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.app_user_departments for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.customers for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.activities for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.opportunities for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.products for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.activity_ai_analyses for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.activity_individual_reports for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.activity_report_drafts for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.employee_voice_references for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.monthly_customer_pickups for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.target_note_history for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.personal_todos for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.processing_tasks for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.personal_daily_reports for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.monthly_sales_goals for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.visit_check_sheets for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.sales_manuals for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.roleplay_scenarios for each row execute function public.enforce_workspace_boundary();
create trigger enforce_workspace_boundary before insert or update on public.roleplay_sessions for each row execute function public.enforce_workspace_boundary();

-- Each workspace maintains its own product catalog.
alter table public.products drop constraint products_organization_id_name_key;
alter table public.products add unique (organization_id, workspace, name);
-- Adding the workspace boundary must not modify or remove any existing value.
do $$ declare r record; actual_count bigint; actual_digest text; begin
  for r in select * from workspace_migration_baseline loop
    execute format('select count(*),md5(coalesce(string_agg(md5((to_jsonb(t)-''workspace'')::text),'''' order by md5((to_jsonb(t)-''workspace'')::text)),'''')) from public.%I t where workspace=''sales''',r.table_name) into actual_count,actual_digest;
    if actual_count <> r.row_count or actual_digest <> r.digest then raise exception 'Existing sales data changed: %',r.table_name; end if;
  end loop;
end $$;
commit;
