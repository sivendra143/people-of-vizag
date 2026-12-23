-- People of Vizag — a profile that arrives without a neighbourhood or a spot should land on
-- RK Beach, not in Koramangala. The form sets both from the district's own spot list; these
-- defaults only matter for a row created any other way.
--
-- Safe to re-run.

alter table public.profiles alter column location set default 'RK Beach';
alter table public.profiles alter column spot set default 'rk-promenade';
