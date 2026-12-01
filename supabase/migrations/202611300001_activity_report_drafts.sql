begin;
create table public.activity_report_drafts (
  activity_id uuid primary key references public.activities(id) on delete cascade,
  organization_id uuid not null references public.organizations(id),
  employee_id uuid not null references public.employees(id),
  payload jsonb not null default '{}'::jsonb,
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.activity_report_drafts enable row level security;
revoke all on public.activity_report_drafts from anon, authenticated;
grant all on public.activity_report_drafts to service_role;

create function public.save_activity_report_draft(p_activity uuid, p_org uuid, p_employee uuid, p_revision integer, p_base timestamptz, p_values jsonb)
returns setof public.activity_report_drafts language plpgsql security invoker set search_path = public as $$
declare activity public.activities; draft public.activity_report_drafts;
begin
  select * into activity from public.activities where id = p_activity and organization_id = p_org and employee_id = p_employee for update;
  if not found then raise exception 'draft_forbidden'; end if;
  if activity.updated_at is distinct from p_base then raise exception 'draft_conflict'; end if;
  select * into draft from public.activity_report_drafts where activity_id = p_activity;
  if coalesce(draft.revision, 0) <> p_revision then raise exception 'draft_conflict'; end if;
  return query insert into public.activity_report_drafts as d (activity_id, organization_id, employee_id, payload, revision)
    values (p_activity, p_org, p_employee, p_values, p_revision + 1)
    on conflict (activity_id) do update set payload = excluded.payload, revision = excluded.revision, updated_at = now()
    returning d.*;
end;
$$;
revoke all on function public.save_activity_report_draft(uuid,uuid,uuid,integer,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.save_activity_report_draft(uuid,uuid,uuid,integer,timestamptz,jsonb) to service_role;

-- Committing a report clears its draft in the same transaction. The row lock in
-- save_activity_report_draft prevents delayed requests recreating it afterwards.
create function public.clear_committed_activity_draft() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  delete from public.activity_report_drafts where activity_id = new.id;
  return new;
end;
$$;
create trigger clear_committed_activity_draft after update of common_report on public.activities
for each row execute function public.clear_committed_activity_draft();
commit;
