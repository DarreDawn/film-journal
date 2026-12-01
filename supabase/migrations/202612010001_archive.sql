begin;

create table public.films (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  tmdb_id bigint,
  original_title text not null check (length(trim(original_title)) > 0),
  chinese_title text, english_title text, release_date date, release_year integer,
  original_language text, runtime integer check (runtime >= 0),
  poster_url text, poster_storage_path text, is_favorite boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (owner_id,id), unique (owner_id,tmdb_id)
);

create table public.viewings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  film_id uuid not null, watched_date date not null, in_cinema boolean not null default false,
  review_content text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(owner_id,id),
  foreign key(owner_id,film_id) references public.films(owner_id,id) on delete cascade
);
create index viewings_timeline on public.viewings(owner_id,watched_date desc);
create index viewings_by_film on public.viewings(owner_id,film_id,watched_date);

create table public.postscripts (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid(),
  viewing_id uuid not null, postscript_date date not null, content text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(owner_id,viewing_id) references public.viewings(owner_id,id) on delete cascade
);
create index postscripts_by_viewing on public.postscripts(owner_id,viewing_id,postscript_date);

create function public.film_journal_stamp_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array['films','viewings','postscripts'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select,insert,update,delete on public.%I to authenticated', table_name);
    execute format('create policy owned_rows on public.%I for all to authenticated
      using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', table_name);
    execute format('create trigger stamp_update before update on public.%I for each row
      execute function public.film_journal_stamp_update()', table_name);
  end loop;
end;
$$;
commit;
