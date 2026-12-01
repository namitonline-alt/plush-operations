-- Plush (Raj Nirmal) — Doer MIS scoring (FMS-workflow-scoring skill §4, on the Tasks module)
-- Run in Supabase → SQL Editor AFTER schema.sql. Safe to re-run.
--
-- Every due date of a task is one commitment line (task_commitments). The score reads only the lines.
--   score = −(%not_done + %not_on_time) / 2   (0 = perfect, −100 = worst), no grace time.
-- Lines are written ONLY by the database trigger on docs(col='tasks'), so no screen can bypass the rules.
-- Mapping to this app's task flow:
--   new task with a due date            → open line at due date + time (no time = work end, 19:00)
--   "Submit for check" / "Mark done"    → line closed on_time / late by the server clock
--   reviewer "Send back" with new due   → new open line (kind revision)
--   Monday re-commit (api_recommit)     → old line missed, new open line (kind recommit)
--   assignee changed                    → open line moves to the new doer
--   task deleted (owner / head only)    → open lines void
--   reopen a done task                  → owner only (undo): its line re-opens
--   repeating task                      → next copy made by the server on done, and by a daily job
--                                          even if not done (so missed repeats count)

-- 0. Settings ------------------------------------------------------------
create table if not exists public.score_settings(key text primary key, value jsonb not null);
insert into public.score_settings(key,value) values
  ('timezone','"Asia/Kolkata"'),
  ('work_start','"10:00"'),
  ('work_end','"19:00"'),
  ('weekly_offs','[0]'),                       -- 0=Sun … 6=Sat
  ('holidays','[]'),                           -- [{"day":"2026-11-08","name":"Diwali"}]
  ('max_extension_days','10'),
  ('score_bands','[{"min":-10,"name":"Excellent"},{"min":-20,"name":"Good"},{"min":-40,"name":"Average"},{"min":-100,"name":"Poor"}]')
on conflict (key) do nothing;
alter table public.score_settings enable row level security;
drop policy if exists ss_read on public.score_settings;
create policy ss_read on public.score_settings for select to authenticated using (true);
revoke insert, update, delete on public.score_settings from anon, authenticated;

create or replace function public.fn_setting(k text) returns jsonb language sql stable security definer set search_path=public as
$$ select value from score_settings where key=k $$;

-- 1. Tables ---------------------------------------------------------------
create table if not exists public.task_commitments(
  id bigint generated always as identity primary key,
  task_id text not null,
  doer_id text not null,                       -- people id (Tasks → Setup → People)
  planned_at timestamptz not null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  outcome text not null default 'open' check (outcome in ('open','on_time','late','missed','void')),
  kind text not null default 'commit' check (kind in ('commit','recommit','revision','backfill'))
);
create index if not exists tc_doer_planned on public.task_commitments(doer_id, planned_at);
create index if not exists tc_task_open on public.task_commitments(task_id) where outcome='open';

create table if not exists public.score_snapshots(
  week_start date not null,                    -- Monday
  person_id text not null,
  total int, on_time int, late int, not_done int,
  pct_not_done numeric, pct_not_on_time numeric, score numeric,
  revised_score numeric, revised_by text, revise_reason text, revised_at timestamptz,
  frozen_at timestamptz not null default now(),
  primary key(week_start, person_id)
);

create table if not exists public.score_audit(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  by_user uuid, by_name text,
  kind text not null,                          -- replanned | plan_recalc | revision | undo_done | doer_changed | task_deleted | score_revised | week_rerun
  task_id text, person_id text,
  old_value jsonb, new_value jsonb, reason text
);
create index if not exists sa_at on public.score_audit(at desc);

alter table public.task_commitments enable row level security;
alter table public.score_snapshots enable row level security;
alter table public.score_audit enable row level security;
revoke insert, update, delete on public.task_commitments, public.score_snapshots, public.score_audit from anon, authenticated;

-- 2. Who may see / manage whom --------------------------------------------
create or replace function public.my_access() returns jsonb language sql stable security definer set search_path=public as
$$ select data from docs where col='access' and id=auth.uid()::text $$;

create or replace function public.my_name() returns text language sql stable security definer set search_path=public as
$$ select coalesce(nullif(name,''),username) from profiles where id=auth.uid() $$;

create or replace function public.person_dept(pid text) returns text language sql stable security definer set search_path=public as
$$ select data->>'deptId' from docs where col='people' and id=pid $$;

-- sees: owner; everyone in "all" scope; self; heads (dept scope) see their departments
create or replace function public.can_see_person(pid text) returns boolean language sql stable security definer set search_path=public as $$
  select is_owner() or coalesce((select a.data->>'taskScope'='all'
        or a.data->>'personId'=pid
        or (a.data->>'taskScope'='dept' and coalesce(a.data->'depts','[]'::jsonb) ? coalesce(person_dept(pid),'~'))
     from docs a where a.col='access' and a.id=auth.uid()::text),false) $$;

-- manages (skill fn_can_manage): owner, self, or head of the person's department
create or replace function public.can_manage_person(pid text) returns boolean language sql stable security definer set search_path=public as $$
  select is_owner() or coalesce((select not coalesce((a.data->>'viewOnly')::boolean,false) and (
        a.data->>'personId'=pid or a.data->>'taskScope'='all'
        or (a.data->>'taskScope'='dept' and coalesce(a.data->'depts','[]'::jsonb) ? coalesce(person_dept(pid),'~')))
     from docs a where a.col='access' and a.id=auth.uid()::text),false) $$;

drop policy if exists tc_read on public.task_commitments;
create policy tc_read on public.task_commitments for select to authenticated using (can_see_person(doer_id));
drop policy if exists snap_read on public.score_snapshots;
create policy snap_read on public.score_snapshots for select to authenticated using (can_see_person(person_id));
drop policy if exists audit_read on public.score_audit;
create policy audit_read on public.score_audit for select to authenticated using (is_owner() or (person_id is not null and can_see_person(person_id)));

-- 3. Calendar helpers (local time; skill §3/§4) -----------------------------
create or replace function public.fn_day_start(d date) returns timestamptz language sql immutable as
$$ select d::timestamp at time zone 'Asia/Kolkata' $$;
create or replace function public.fn_today() returns date language sql stable as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create or replace function public.fn_is_workday(d date) returns boolean language sql stable security definer set search_path=public as $$
  select not (extract(dow from d)::int in (select x::int from jsonb_array_elements_text(coalesce(fn_setting('weekly_offs'),'[0]')) x))
     and not exists (select 1 from jsonb_array_elements(coalesce(fn_setting('holidays'),'[]')) h where h->>'day' = d::text) $$;

create or replace function public.fn_shift_to_workday(d date, dir int) returns date language plpgsql stable as $$
declare g int := 0; begin
  while not fn_is_workday(d) loop d := d + dir; g := g + 1;
    if g > 400 then raise exception 'No working day found'; end if; end loop;
  return d; end $$;

-- planned time of a task doc: due date + due time (blank = work end)
create or replace function public.fn_task_planned(d jsonb) returns timestamptz language sql stable as $$
  select case when coalesce(d->>'due','') ~ '^\d{4}-\d{2}-\d{2}$' then
    ((d->>'due')::date + case when coalesce(d->>'dueTime','') ~ '^\d{1,2}:\d{2}$' then (d->>'dueTime')::time
                              else coalesce((fn_setting('work_end') #>> '{}')::time, '19:00'::time) end)
      at time zone 'Asia/Kolkata' end $$;

create or replace function public.fn_task_finished(d jsonb) returns boolean language sql immutable as
$$ select coalesce(d->>'status','assigned') in ('review','done') $$;

create or replace function public.fn_audit(p_kind text, p_task text, p_person text, p_old jsonb, p_new jsonb, p_reason text)
returns void language sql security definer set search_path=public as $$
  insert into score_audit(by_user, by_name, kind, task_id, person_id, old_value, new_value, reason)
  values (auth.uid(), coalesce(my_name(), 'System'), p_kind, p_task, p_person, p_old, p_new, p_reason) $$;

-- 4. Repeating tasks: next copy (skill §5.1 rules: daily skips non-working days;
--    weekly/monthly on a holiday or weekly off move 1 working day BEFORE; day 31 → last day of month)
create or replace function public.fn_next_due(d jsonb, out nominal date, out due date) language plpgsql stable as $$
declare base date := coalesce(nullif(d->>'recurBase',''), d->>'due')::date; prev date := (d->>'due')::date;
begin
  if d->>'recur' = 'daily' then nominal := base + 1; due := fn_shift_to_workday(nominal, 1);
  elsif d->>'recur' = 'weekly' then nominal := base + 7; due := fn_shift_to_workday(nominal, -1);
  elsif d->>'recur' = 'monthly' then nominal := (base + interval '1 month')::date; due := fn_shift_to_workday(nominal, -1);
  else return; end if;
  if due <= prev then due := fn_shift_to_workday(prev + 1, 1); end if;
  if d->>'recur' = 'daily' then nominal := due; end if;
end $$;

create or replace function public.fn_make_next_repeat(p_id text) returns text language plpgsql security definer set search_path=public as $$
declare d jsonb; nx record; nid text; st date; nowtxt text := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select data into d from docs where col='tasks' and id=p_id for update;
  if d is null or coalesce((d->>'nextMade')::boolean,false) or coalesce(d->>'recur','none') not in ('daily','weekly','monthly')
     or coalesce(d->>'due','') !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  select * into nx from fn_next_due(d);
  st := case when coalesce(d->>'start','') ~ '^\d{4}-\d{2}-\d{2}$'
             then least(nx.due, (d->>'start')::date + (nx.due - (d->>'due')::date)) else nx.due end;
  nid := 'J' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
  insert into docs(col, id, data, updated_at) values ('tasks', nid,
    (d - 'nextMade' - '_by' - '_at') || jsonb_build_object(
      'status','assigned','revisions',0,'doneAt','','startedAt','','blockReason','',
      'createdAt', nowtxt, 'updatedAt', nowtxt, 'start', st::text, 'due', nx.due::text, 'recurBase', nx.nominal::text,
      'nextMade', false, '_by', 'System (repeat)', '_at', nowtxt,
      'steps', (select coalesce(jsonb_agg(s || '{"done":false}'::jsonb), '[]'::jsonb) from jsonb_array_elements(coalesce(d->'steps','[]'::jsonb)) s),
      'log', jsonb_build_array(jsonb_build_object('at', nowtxt, 'by', 'System', 'n', 'Repeat created from ' || to_char((d->>'due')::date, 'DD/MM/YY')))),
    now());
  update docs set data = data || '{"nextMade":true}'::jsonb, updated_at = now() where col='tasks' and id=p_id;
  return nid;
end $$;

-- daily job: create every repeat whose date has come, even if the earlier one is not done
create or replace function public.fn_generate_repeats() returns int language plpgsql security definer set search_path=public as $$
declare r record; n int := 0; guard int := 0; made boolean;
begin
  loop
    made := false; guard := guard + 1; exit when guard > 400;
    for r in select t.id from docs t
      where t.col='tasks' and coalesce(t.data->>'recur','none') in ('daily','weekly','monthly')
        and not coalesce((t.data->>'nextMade')::boolean,false)
        and coalesce(t.data->>'due','') ~ '^\d{4}-\d{2}-\d{2}$'
        and coalesce((select (p.data->>'active')::boolean from docs p where p.col='people' and p.id=t.data->>'assigneeId'), true)
        and (fn_next_due(t.data)).due <= fn_today()
    loop
      if fn_make_next_repeat(r.id) is not null then n := n + 1; made := true; end if;
    end loop;
    exit when not made;
  end loop;
  return n;
end $$;

-- 5. THE TRIGGER: keeps commitment lines in step with every task save ----------
create or replace function public.tkc_task_lines() returns trigger language plpgsql security definer set search_path=public as $$
declare o jsonb; n jsonb; tid text; po timestamptz; pn timestamptz; ln task_commitments;
        sys boolean := auth.uid() is null;                   -- SQL editor / scheduled job
        own boolean; mode text := coalesce(current_setting('tkc.mode', true), '');
        rsn text := nullif(current_setting('tkc.reason', true), ''); revision boolean := false;
begin
  own := sys or is_owner();
  if TG_OP = 'DELETE' then
    if OLD.col <> 'tasks' then return OLD; end if;
    o := OLD.data;
    if exists (select 1 from task_commitments where task_id = OLD.id and outcome = 'open') then
      if not own and (not can_manage_person(o->>'assigneeId') or coalesce(my_access()->>'personId','') = coalesce(o->>'assigneeId','')) then
        raise exception 'ONLY_HEAD_DELETE'; end if;
      if not own and exists (select 1 from task_commitments where task_id = OLD.id and outcome = 'open' and planned_at <= now()) then
        raise exception 'CANNOT_DELETE_OVERDUE'; end if;
      update task_commitments set outcome = 'void', closed_at = now() where task_id = OLD.id and outcome = 'open';
      perform fn_audit('task_deleted', OLD.id, o->>'assigneeId', jsonb_build_object('title', o->>'title', 'due', o->>'due'), null, rsn);
    end if;
    return OLD;
  end if;

  if NEW.col <> 'tasks' then return NEW; end if;
  tid := NEW.id; n := NEW.data; pn := fn_task_planned(n);

  if TG_OP = 'INSERT' then
    if not fn_task_finished(n) and pn is not null and coalesce(n->>'assigneeId','') <> '' then
      insert into task_commitments(task_id, doer_id, planned_at) values (tid, n->>'assigneeId', pn);
    end if;
    return NEW;
  end if;

  o := OLD.data; po := fn_task_planned(o);

  -- doer changed → open lines move with the task
  if coalesce(o->>'assigneeId','') <> coalesce(n->>'assigneeId','') and coalesce(n->>'assigneeId','') <> '' then
    update task_commitments set doer_id = n->>'assigneeId' where task_id = tid and outcome = 'open';
    if found then perform fn_audit('doer_changed', tid, n->>'assigneeId', jsonb_build_object('from', o->>'assigneeId'), jsonb_build_object('to', n->>'assigneeId'), rsn); end if;
    if not exists (select 1 from task_commitments where task_id = tid) and not fn_task_finished(n) and pn is not null then
      insert into task_commitments(task_id, doer_id, planned_at) values (tid, n->>'assigneeId', pn);
    end if;
  end if;

  if not fn_task_finished(o) and fn_task_finished(n) then
    -- finished: no grace time
    update task_commitments set closed_at = now(), outcome = case when now() <= planned_at then 'on_time' else 'late' end
     where task_id = tid and outcome = 'open';
    if n->>'status' = 'done' and coalesce(n->>'recur','none') in ('daily','weekly','monthly')
       and not coalesce((n->>'nextMade')::boolean,false) then perform fn_make_next_repeat(tid); end if;

  elsif fn_task_finished(o) and not fn_task_finished(n) then
    if o->>'status' = 'review' and coalesce((n->>'revisions')::int,0) > coalesce((o->>'revisions')::int,0) then
      -- reviewer sent it back with a new due date: a new commitment
      revision := true;
      if pn is not null and coalesce(n->>'assigneeId','') <> '' then
        insert into task_commitments(task_id, doer_id, planned_at, kind) values (tid, n->>'assigneeId', pn, 'revision');
      end if;
      perform fn_audit('revision', tid, n->>'assigneeId', jsonb_build_object('due', o->>'due'), jsonb_build_object('due', n->>'due'), rsn);
    else
      if not own then raise exception 'ONLY_OWNER_UNDO'; end if;      -- undo Done: admin only
      select * into ln from task_commitments where task_id = tid and outcome in ('on_time','late') order by closed_at desc limit 1;
      if found then update task_commitments set outcome = 'open', closed_at = null where id = ln.id;
      elsif po is not null and coalesce(n->>'assigneeId','') <> '' then
        insert into task_commitments(task_id, doer_id, planned_at) values (tid, n->>'assigneeId', po);
      end if;
      perform fn_audit('undo_done', tid, n->>'assigneeId', jsonb_build_object('status', o->>'status'), jsonb_build_object('status', n->>'status'), rsn);
      po := coalesce((select planned_at from task_commitments where task_id = tid and outcome = 'open' limit 1), po);
    end if;
  end if;

  -- due date moved on an open task
  if not revision and not fn_task_finished(n) and pn is distinct from po then
    select * into ln from task_commitments where task_id = tid and outcome = 'open' order by id desc limit 1;
    if not found then
      if pn is not null and coalesce(n->>'assigneeId','') <> '' then
        insert into task_commitments(task_id, doer_id, planned_at) values (tid, n->>'assigneeId', pn);
      end if;
    elsif pn is null then
      if not own then raise exception 'USE_MONDAY_RECOMMIT'; end if;
      update task_commitments set outcome = 'void', closed_at = now() where id = ln.id;
    elsif mode = 'recommit' or (own and ln.planned_at <= now()) then
      update task_commitments set outcome = 'missed', closed_at = now() where id = ln.id;
      insert into task_commitments(task_id, doer_id, planned_at, kind) values (tid, ln.doer_id, pn, 'recommit');
      perform fn_audit('replanned', tid, ln.doer_id, to_jsonb(ln.planned_at), to_jsonb(pn), rsn);
    elsif own or (select min(opened_at) from task_commitments where task_id = tid) > now() - interval '30 minutes' then
      -- owner correcting a date that is not yet due, or a fresh assignment being fixed
      update task_commitments set planned_at = pn where id = ln.id;
      perform fn_audit('plan_recalc', tid, ln.doer_id, to_jsonb(ln.planned_at), to_jsonb(pn), rsn);
    else
      raise exception 'USE_MONDAY_RECOMMIT';
    end if;
  end if;
  return NEW;
end $$;

-- a save from a phone with an old copy must not clear "next repeat already made" (would duplicate repeats)
create or replace function public.tkc_task_keep() returns trigger language plpgsql as $$
begin
  if NEW.col = 'tasks' and coalesce((OLD.data->>'nextMade')::boolean,false) then
    NEW.data := NEW.data || '{"nextMade":true}'::jsonb;
  end if;
  return NEW;
end $$;
drop trigger if exists tkc_task_keep on public.docs;
create trigger tkc_task_keep before update on public.docs for each row execute function public.tkc_task_keep();

drop trigger if exists tkc_task_lines on public.docs;
create trigger tkc_task_lines after insert or update or delete on public.docs
  for each row execute function public.tkc_task_lines();

-- 6. Score maths (skill §4.2, unchanged) -------------------------------------
create or replace function public.fn_score_rows(p_users text[], p_from date, p_to date, p_asof timestamptz default now())
returns table (user_id text, total int, on_time int, late int, not_done int, upcoming int,
               pct_not_done numeric, pct_not_on_time numeric, score numeric)
language sql stable security definer set search_path=public as $$
  with l as (
    select c.doer_id, case
             when c.outcome = 'on_time' and c.closed_at <= p_asof then 'on_time'
             when c.outcome = 'late'    and c.closed_at <= p_asof then 'late'
             when c.planned_at > p_asof then 'upcoming'
             else 'not_done' end as k
      from task_commitments c
     where c.outcome <> 'void' and c.doer_id = any (p_users)
       and c.planned_at >= fn_day_start(p_from) and c.planned_at < fn_day_start(p_to + 1)
  ), agg as (
    select doer_id,
           count(*) filter (where k <> 'upcoming')::int total,
           count(*) filter (where k = 'on_time')::int on_time,
           count(*) filter (where k = 'late')::int late,
           count(*) filter (where k = 'not_done')::int not_done,
           count(*) filter (where k = 'upcoming')::int upcoming
      from l group by doer_id)
  select doer_id, total, on_time, late, not_done, upcoming,
         case when total = 0 then 0 else round(100.0*not_done/total, 2) end,
         case when total = 0 then 0 else round(100.0*(late+not_done)/total, 2) end,
         case when total = 0 then 0 else round(-((100.0*not_done/total) + (100.0*(late+not_done)/total))/2, 1) end
    from agg $$;

-- 7. Weekly freeze (Monday 00:05 local) ---------------------------------------
create or replace function public.fn_weekly_snapshot(p_week date) returns int language plpgsql security definer set search_path=public as $$
declare wk date := p_week - (extract(isodow from p_week)::int - 1); n int;
begin
  insert into score_snapshots(week_start, person_id, total, on_time, late, not_done, pct_not_done, pct_not_on_time, score, frozen_at)
  select wk, r.user_id, r.total, r.on_time, r.late, r.not_done, r.pct_not_done, r.pct_not_on_time, r.score, now()
    from fn_score_rows(array(select distinct doer_id from task_commitments), wk, wk + 6, fn_day_start(wk + 7)) r
   where r.total > 0
  on conflict (week_start, person_id) do update set total = excluded.total, on_time = excluded.on_time, late = excluded.late,
     not_done = excluded.not_done, pct_not_done = excluded.pct_not_done, pct_not_on_time = excluded.pct_not_on_time,
     score = excluded.score, frozen_at = excluded.frozen_at;              -- revised_score is kept
  get diagnostics n = row_count; return n;
end $$;

-- 8. Browser-callable functions -------------------------------------------------
create or replace function public.api_score(p_from date, p_to date)
returns table (person_id text, total int, on_time int, late int, not_done int, upcoming int,
               pct_not_done numeric, pct_not_on_time numeric, score numeric)
language sql stable security definer set search_path=public as $$
  select * from fn_score_rows(array(select d.id from docs d where d.col='people' and can_see_person(d.id)), p_from, p_to, now()) $$;

create or replace function public.api_lines(p_person text, p_from date, p_to date)
returns table (id bigint, task_id text, title text, planned_at timestamptz, opened_at timestamptz, closed_at timestamptz,
               outcome text, kind text, state text)
language sql stable security definer set search_path=public as $$
  select c.id, c.task_id, coalesce(t.data->>'title', '(deleted task)'), c.planned_at, c.opened_at, c.closed_at, c.outcome, c.kind,
         case when c.outcome = 'open' and c.planned_at > now() then 'upcoming'
              when c.outcome = 'open' then 'pending' else c.outcome end
    from task_commitments c left join docs t on t.col='tasks' and t.id=c.task_id
   where can_see_person(p_person) and c.doer_id = p_person
     and c.planned_at >= fn_day_start(p_from) and c.planned_at < fn_day_start(p_to + 1)
   order by c.planned_at, c.id $$;

create or replace function public.api_weeks(p_from date, p_to date)
returns table (week_start date, person_id text, total int, on_time int, late int, not_done int, score numeric,
               revised_score numeric, final numeric, revised_by text, revise_reason text, frozen_at timestamptz)
language sql stable security definer set search_path=public as $$
  select s.week_start, s.person_id, s.total, s.on_time, s.late, s.not_done, s.score, s.revised_score,
         coalesce(s.revised_score, s.score), s.revised_by, s.revise_reason, s.frozen_at
    from score_snapshots s
   where s.week_start between p_from and p_to and can_see_person(s.person_id)
   order by s.week_start desc, s.person_id $$;

create or replace function public.api_audit(p_limit int default 200)
returns setof score_audit language sql stable security definer set search_path=public as $$
  select * from score_audit where is_owner() or (person_id is not null and can_see_person(person_id))
   order by at desc limit least(coalesce(p_limit,200), 1000) $$;

-- Monday re-commit (skill §4.3)
create or replace function public.api_recommit(p_task text, p_due date, p_time text, p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare d jsonb; ln task_commitments; newts timestamptz; own boolean := is_owner(); maxd int;
        nowtxt text := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if auth.uid() is null or not has_access() then raise exception 'NOT_ALLOWED'; end if;
  if coalesce(btrim(p_reason),'') = '' then raise exception 'REASON_REQUIRED'; end if;
  select data into d from docs where col='tasks' and id=p_task for update;
  if d is null or fn_task_finished(d) then raise exception 'NOT_PENDING'; end if;
  if not can_manage_person(d->>'assigneeId') then raise exception 'NOT_ALLOWED'; end if;
  select * into ln from task_commitments where task_id = p_task and outcome = 'open' order by id desc limit 1;
  if not found then raise exception 'NOT_PENDING'; end if;
  newts := (p_due + case when coalesce(p_time,'') ~ '^\d{1,2}:\d{2}$' then p_time::time
                         else coalesce((fn_setting('work_end') #>> '{}')::time,'19:00') end) at time zone 'Asia/Kolkata';
  if newts <= now() then raise exception 'MUST_BE_FUTURE'; end if;
  if not own then
    if extract(isodow from now() at time zone 'Asia/Kolkata') <> 1 then raise exception 'ONLY_MONDAY'; end if;
    if ln.planned_at > now() then raise exception 'NOT_OVERDUE'; end if;
    maxd := coalesce((fn_setting('max_extension_days') #>> '{}')::int, 10);
    if p_due > fn_today() + maxd then raise exception 'TOO_FAR: %', maxd; end if;
  end if;
  perform set_config('tkc.mode', 'recommit', true);
  perform set_config('tkc.reason', p_reason, true);
  update docs set updated_at = now(), data = data || jsonb_build_object(
      'due', p_due::text, 'dueTime', case when coalesce(p_time,'') ~ '^\d{1,2}:\d{2}$' then p_time else '' end,
      'updatedAt', nowtxt, '_by', coalesce(my_name(),''), '_at', nowtxt,
      'log', coalesce(data->'log','[]'::jsonb) || jsonb_build_array(jsonb_build_object('at', nowtxt, 'by', coalesce(my_name(),''),
              'n', 'Re-committed to ' || to_char(p_due,'DD/MM/YY') || coalesce(' ' || nullif(p_time,''), '') || ': ' || p_reason)))
   where col='tasks' and id=p_task;
  perform set_config('tkc.mode', '', true);
  perform set_config('tkc.reason', '', true);
end $$;

-- Owner: revise one person's frozen week (mandatory reason)
create or replace function public.api_revise_score(p_week date, p_person text, p_score numeric, p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare s score_snapshots;
begin
  if not is_owner() then raise exception 'NOT_ALLOWED'; end if;
  if coalesce(btrim(p_reason),'') = '' then raise exception 'REASON_REQUIRED'; end if;
  if p_score is not null and (p_score > 0 or p_score < -100) then raise exception 'SCORE_RANGE'; end if;
  select * into s from score_snapshots where week_start = p_week and person_id = p_person for update;
  if not found then raise exception 'WEEK_NOT_FROZEN'; end if;
  update score_snapshots set revised_score = p_score, revised_by = my_name(), revise_reason = p_reason, revised_at = now()
   where week_start = p_week and person_id = p_person;
  perform fn_audit('score_revised', null, p_person, jsonb_build_object('week', p_week, 'score', coalesce(s.revised_score, s.score)),
                   jsonb_build_object('week', p_week, 'score', p_score), p_reason);
end $$;

-- Owner: freeze / re-run a finished week now
create or replace function public.api_rerun_week(p_week date) returns int
language plpgsql security definer set search_path=public as $$
declare n int; wk date := p_week - (extract(isodow from p_week)::int - 1);
begin
  if not is_owner() then raise exception 'NOT_ALLOWED'; end if;
  if wk + 7 > fn_today() then raise exception 'WEEK_NOT_OVER'; end if;
  n := fn_weekly_snapshot(wk);
  perform fn_audit('week_rerun', null, null, null, jsonb_build_object('week', wk, 'rows', n), null);
  return n;
end $$;

-- Owner: change settings
create or replace function public.api_save_score_settings(p jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare k text;
begin
  if not is_owner() then raise exception 'NOT_ALLOWED'; end if;
  for k in select jsonb_object_keys(p) loop
    if k in ('work_start','work_end','weekly_offs','holidays','max_extension_days','score_bands') then
      insert into score_settings(key, value) values (k, p->k) on conflict (key) do update set value = excluded.value;
    end if;
  end loop;
end $$;

-- 9. Permissions: browser may call only api_* and the visibility helpers ------------
revoke execute on function public.fn_make_next_repeat(text), public.fn_generate_repeats(), public.fn_weekly_snapshot(date),
  public.fn_audit(text,text,text,jsonb,jsonb,text), public.fn_score_rows(text[],date,date,timestamptz) from public, anon, authenticated;
revoke execute on function public.api_score(date,date), public.api_lines(text,date,date), public.api_weeks(date,date), public.api_audit(int),
  public.api_recommit(text,date,text,text), public.api_revise_score(date,text,numeric,text), public.api_rerun_week(date),
  public.api_save_score_settings(jsonb) from public, anon;
grant execute on function public.api_score(date,date), public.api_lines(text,date,date), public.api_weeks(date,date), public.api_audit(int),
  public.api_recommit(text,date,text,text), public.api_revise_score(date,text,numeric,text), public.api_rerun_week(date),
  public.api_save_score_settings(jsonb) to authenticated;

-- 10. Backfill: open lines for tasks already pending (done tasks never count — skill §11.4) ----
insert into public.task_commitments(task_id, doer_id, planned_at, kind)
select t.id, t.data->>'assigneeId', fn_task_planned(t.data), 'backfill'
  from public.docs t
 where t.col = 'tasks' and not fn_task_finished(t.data) and fn_task_planned(t.data) is not null
   and coalesce(t.data->>'assigneeId','') <> ''
   and not exists (select 1 from public.task_commitments c where c.task_id = t.id);

-- 11. Jobs (pg_cron; times are UTC = IST − 5:30) ---------------------------------
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname in ('plush_weekly_snapshot','plush_daily_repeats');
  perform cron.schedule('plush_weekly_snapshot', '35 18 * * 0', 'select public.fn_weekly_snapshot(public.fn_today() - 7)');  -- Mon 00:05 IST
  perform cron.schedule('plush_daily_repeats',  '40 18 * * *', 'select public.fn_generate_repeats()');                       -- daily 00:10 IST
exception when others then
  raise notice 'pg_cron not available (%). Turn it on in Database → Extensions, then re-run this file.', sqlerrm;
end $$;
