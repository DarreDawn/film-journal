begin;
alter table public.films add column countries text[] not null default '{}';
create or replace function public.read_journal() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'films', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'title', original_title, 'chinese', coalesce(chinese_title,''),
      'year', coalesce(release_year::text,''), 'director', array_to_string(directors, '、'),
      'genres', array_to_string(genres, '、'), 'poster', coalesce(poster_url,''),
      'tmdbId',tmdb_id, 'english',coalesce(english_title,''),'releaseDate',coalesce(release_date::text,''),
      'runtime',coalesce(runtime::text,''),'language',coalesce(original_language,''),'countries',array_to_string(countries,'、'),
      'favorite', is_favorite) order by created_at,id) from public.films), '[]'::jsonb),
    'viewings', coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'filmId',film_id,'date',watched_date,'review',review_content,'cinema',in_cinema)
      order by created_at,id) from public.viewings),'[]'::jsonb),
    'posts', coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'viewingId',viewing_id,'date',postscript_date,'content',content)
      order by created_at,id) from public.postscripts),'[]'::jsonb))
$$;

-- Each save checks the exact rows the editor saw, then changes them in one transaction.
create function public.save_journal_v2(changes jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  snapshot jsonb;
  change jsonb;
  previous jsonb;
  item jsonb;
  existing jsonb;
  collection text;
  row_id uuid;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  snapshot := public.read_journal();
  for change in select value from jsonb_array_elements(changes) loop
    previous := nullif(change->'before','null'::jsonb);
    item := nullif(change->'after','null'::jsonb);
    collection := change->>'collection';
    row_id := coalesce(item->>'id',previous->>'id')::uuid;
    if row_id is null or collection is null or collection not in ('films','viewings','posts')
       or (previous is not null and item is not null and previous->>'id' <> item->>'id') then
      raise exception 'Invalid journal change';
    end if;
    select value into existing from jsonb_array_elements(snapshot->collection) where value->>'id'=row_id::text;
    if previous is distinct from existing then raise exception 'journal_conflict'; end if;

    if item is null then
      case collection
        when 'posts' then delete from public.postscripts where id=row_id;
        when 'viewings' then
          -- A postscript added on another device must survive a stale deletion request.
          if exists(select from public.postscripts where viewing_id=row_id) then raise exception 'journal_conflict'; end if;
          delete from public.viewings where id=row_id;
        else raise exception 'Film deletion is not supported here';
      end case;
    elsif collection='films' then
      if previous is null then
        insert into public.films(id,original_title) values(row_id,item->>'title');
      end if;
      update public.films set original_title=item->>'title', chinese_title=item->>'chinese',
        release_year=nullif(item->>'year','')::int, poster_url=item->>'poster',
        directors=string_to_array(item->>'director','、'), genres=string_to_array(item->>'genres','、'),
        tmdb_id=nullif(item->>'tmdbId','')::bigint, english_title=item->>'english',
        original_language=item->>'language',runtime=nullif(item->>'runtime','')::integer,
        release_date=nullif(item->>'releaseDate','')::date,countries=string_to_array(coalesce(item->>'countries',''),'、'),
        is_favorite=(item->>'favorite')::boolean where id=row_id;
    elsif collection='viewings' then
      if previous is null then
        insert into public.viewings(id,film_id,watched_date,review_content,in_cinema)
        values(row_id,(item->>'filmId')::uuid,(item->>'date')::date,item->>'review',(item->>'cinema')::boolean);
      else
        update public.viewings set watched_date=(item->>'date')::date, review_content=item->>'review',
          in_cinema=(item->>'cinema')::boolean where id=row_id;
      end if;
    else
      if previous is null then
        insert into public.postscripts(id,viewing_id,postscript_date,content)
        values(row_id,(item->>'viewingId')::uuid,(item->>'date')::date,item->>'content');
      else
        update public.postscripts set postscript_date=(item->>'date')::date,content=item->>'content' where id=row_id;
      end if;
    end if;
  end loop;
  return public.read_journal();
end;
$$;
revoke all on function public.read_journal(), public.save_journal_v2(jsonb) from public, anon;
grant execute on function public.read_journal(), public.save_journal_v2(jsonb) to authenticated;
commit;
