begin;

-- Serialize the one-time cleanup with writes from active clients.
lock table public.viewings, public.films in share row exclusive mode;

create or replace function public.prune_film_after_last_viewing()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  -- A new viewing must obtain a foreign-key lock on this same film.
  perform 1 from public.films
    where owner_id = old.owner_id and id = old.film_id for update;
  delete from public.films f
    where f.owner_id = old.owner_id and f.id = old.film_id
      and not exists (select 1 from public.viewings v
                      where v.owner_id = f.owner_id and v.film_id = f.id);
  return null;
end;
$$;

drop trigger if exists prune_last_viewing on public.viewings;
create trigger prune_last_viewing after delete on public.viewings
for each row execute function public.prune_film_after_last_viewing();

-- Repair the same condition for entries deleted before this migration.
delete from public.films f
where not exists (select 1 from public.viewings v
                  where v.owner_id = f.owner_id and v.film_id = f.id);
commit;
