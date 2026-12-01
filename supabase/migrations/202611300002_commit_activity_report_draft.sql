begin;
create function public.commit_activity_report_draft(p_activity uuid, p_org uuid, p_employee uuid, p_revision integer, p_base timestamptz, p_common jsonb, p_individual jsonb, p_start timestamptz, p_end timestamptz, p_result text, p_actual boolean)
returns void language plpgsql security invoker set search_path = public as $$
declare activity public.activities; draft public.activity_report_drafts;
begin
  select * into activity from public.activities where id = p_activity and organization_id = p_org and employee_id = p_employee for update;
  if not found then raise exception 'draft_forbidden'; end if;
  select * into draft from public.activity_report_drafts where activity_id = p_activity;
  if activity.updated_at is distinct from p_base or coalesce(draft.revision, 0) <> p_revision then raise exception 'draft_conflict'; end if;
  if p_actual then
    insert into public.activity_individual_reports (organization_id, activity_id, employee_id, report, updated_at)
    values (p_org, p_activity, p_employee, p_individual, now())
    on conflict (activity_id, employee_id) do update set report = excluded.report, updated_at = now();
  end if;
  update public.activities set common_report = p_common,
    schedule_details = coalesce(schedule_details, '{}'::jsonb) || '{"timeUndecided":false}'::jsonb,
    starts_at = p_start, ends_at = p_end, result = case when p_actual then p_result else null end,
    status = case when p_actual then 'completed' else 'scheduled' end,
    updated_at = now()
  where id = p_activity;
end;
$$;
revoke all on function public.commit_activity_report_draft(uuid,uuid,uuid,integer,timestamptz,jsonb,jsonb,timestamptz,timestamptz,text,boolean) from public, anon, authenticated;
grant execute on function public.commit_activity_report_draft(uuid,uuid,uuid,integer,timestamptz,jsonb,jsonb,timestamptz,timestamptz,text,boolean) to service_role;
commit;
