-- Anyone may join. Sign-in creates the auth account (access.ts now asks Supabase to create it);
-- this function is the only way a person writes their own profile row, and it writes them in as
-- approved so they appear in the city straight away.
--
-- Why a function and not an insert policy: the publishable key is public. A policy that accepted
-- 'approved' from the browser would let any script post fake residents with no code at all. This
-- keeps the table closed to direct writes and puts the one allowed shape of a self-serve profile
-- in the database, next to the rule that says what a profile is.
--
-- The draft is the same payload() the app already builds for an insert, so nothing else changes.
create or replace function public.self_serve_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    return jsonb_build_object('ok', false, 'error', 'not signed in');
  end if;
  if coalesce(trim(p->>'name'), '') = '' or coalesce(trim(p->>'role'), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'A name and a role are needed to be seen.');
  end if;

  insert into public.profiles (id, name, role, company, location, building, previously,
                               open_to_work, skills, portfolio, linkedin, x, character, spot, status)
  values (me,
          left(trim(p->>'name'), 40),
          left(trim(p->>'role'), 60),
          nullif(left(coalesce(p->>'company',''), 60), ''),
          p->>'location',
          nullif(left(coalesce(p->>'building',''), 80), ''),
          nullif(left(coalesce(p->>'previously',''), 80), ''),
          coalesce((p->>'open_to_work')::boolean, false),
          coalesce((select array_agg(value) from jsonb_array_elements_text(coalesce(p->'skills','[]'::jsonb))), '{}'),
          nullif(p->>'portfolio',''), nullif(p->>'linkedin',''), nullif(p->>'x',''),
          p->>'character', p->>'spot', 'approved')
  on conflict (id) do update set
    name = excluded.name, role = excluded.role, company = excluded.company,
    location = excluded.location, building = excluded.building, previously = excluded.previously,
    open_to_work = excluded.open_to_work, skills = excluded.skills,
    portfolio = excluded.portfolio, linkedin = excluded.linkedin, x = excluded.x,
    character = excluded.character, spot = excluded.spot, status = 'approved';

  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.self_serve_profile(jsonb) to authenticated;
