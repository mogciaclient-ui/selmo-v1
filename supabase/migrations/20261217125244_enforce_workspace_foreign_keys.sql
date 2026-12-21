begin;
set local lock_timeout = '10s';
set local statement_timeout = '120s';

-- service_role cannot inspect all information_schema constraint metadata at runtime.
-- Resolve references during migration and pass them as trusted trigger arguments.
-- The trigger itself stays SECURITY INVOKER and needs no additional privileges.
create or replace function public.enforce_workspace_boundary() returns trigger
language plpgsql set search_path=public as $$
declare
  body jsonb := to_jsonb(new);
  i integer;
  source_column text;
  parent_workspace text;
  parent_org text;
  requested text := nullif(current_setting('request.headers', true),'')::jsonb->>'x-selmo-workspace';
begin
  if tg_op='UPDATE' and new.workspace <> old.workspace then raise exception 'Workspace is immutable'; end if;
  if requested is not null and new.workspace <> requested then
    if tg_op='INSERT' then new.workspace := requested; else raise exception 'Workspace request mismatch'; end if;
  end if;
  if tg_nargs > 0 then
    for i in 0..(tg_nargs / 3 - 1) loop
      source_column := tg_argv[i*3];
      if body->>source_column is null then continue; end if;
      execute format('select workspace,to_jsonb(p)->>''organization_id'' from public.%I p where %I=$1::uuid',tg_argv[i*3+1],tg_argv[i*3+2])
        into parent_workspace,parent_org using body->>source_column;
      if tg_op='INSERT' and requested is null and tg_table_name='target_note_history' then new.workspace:=parent_workspace; end if;
      if parent_workspace is distinct from new.workspace then raise exception 'Cross-workspace relationship: %.%',tg_table_name,source_column; end if;
      if body->>'organization_id' is not null and parent_org is not null and body->>'organization_id' <> parent_org then raise exception 'Cross-organization relationship'; end if;
    end loop;
  end if;
  return new;
end $$;

do $$ declare t record; r record; args text; invalid boolean; begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' and exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='workspace' and not a.attisdropped)
    order by c.relname
  loop
    args := '';
    for r in
      select a.attname source_column,p.relname parent_table,pa.attname parent_column
      from pg_constraint f
      join pg_class c on c.oid=f.conrelid join pg_namespace n on n.oid=c.relnamespace
      join pg_class p on p.oid=f.confrelid join pg_namespace pn on pn.oid=p.relnamespace
      join pg_attribute a on a.attrelid=c.oid and a.attnum=f.conkey[1]
      join pg_attribute pa on pa.attrelid=p.oid and pa.attnum=f.confkey[1]
      where f.contype='f' and n.nspname='public' and pn.nspname='public' and c.relname=t.relname
        and cardinality(f.conkey)=1
        and a.attname in ('department_id','primary_department_id','employee_id','activity_id','customer_id','pickup_id','scenario_id','app_user_id','assigned_employee_id','assignee_user_id','source_activity_id','merged_into_id')
        and exists(select 1 from pg_attribute x where x.attrelid=p.oid and x.attname='workspace' and not x.attisdropped)
      order by a.attname
    loop
      execute format('select exists(select 1 from public.%I t join public.%I p on t.%I=p.%I where t.workspace<>p.workspace)',t.relname,r.parent_table,r.source_column,r.parent_column) into invalid;
      if invalid then raise exception 'Resolve existing cross-workspace relationship: %.%',t.relname,r.source_column; end if;
      args := args || case when args='' then '' else ',' end || format('%L,%L,%L',r.source_column,r.parent_table,r.parent_column);
    end loop;
    execute format('drop trigger enforce_workspace_boundary on public.%I',t.relname);
    execute format('create trigger enforce_workspace_boundary before insert or update on public.%I for each row execute function public.enforce_workspace_boundary(%s)',t.relname,args);
  end loop;
end $$;
commit;
