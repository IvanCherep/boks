\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.login(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p::text, 'role', 'authenticated')::text, true) $$;
create or replace function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$
begin if not coalesce(c, false) then raise exception 'FAILED: %', m; end if; raise notice 'ok: %', m; end $$;

do $$
declare
  v_admin uuid := (select user_id from public.user_profiles where role = 'admin' and banned_at is null limit 1);
  v_reader uuid := (select user_id from public.user_profiles where role <> 'admin' and banned_at is null limit 1);
  v_row public.series;
  v_work public.author_space_works;
  v_reg jsonb; v_shelf jsonb; v_live_ids text[]; v_reg_ids text[];
  v_new uuid; v_failed boolean;
begin
  -- The registry offers nothing the shelf does not show today.
  v_reg := public.get_boks_series_registry();
  v_shelf := public.get_boks_series_shelf_authors();
  select array_agg(x ->> 'bokId') into v_live_ids from jsonb_array_elements(v_shelf) s, jsonb_array_elements(s -> 'pieces') x;
  select array_agg(x ->> 'bokId') into v_reg_ids from jsonb_array_elements(v_reg -> 'pieces') x
    where exists (select 1 from public.series r where r.bok_id = (x ->> 'bokId')::uuid and r.author_space_id is not null);
  perform pg_temp.ok(coalesce(v_reg_ids, '{}') <@ coalesce(v_live_ids, '{}'),
    format('registry author pieces (%s) are all on the authors'' shelf (%s)', cardinality(v_reg_ids), cardinality(v_live_ids)));
  perform pg_temp.ok(jsonb_array_length(v_reg -> 'hidden') = 0, 'nothing hidden yet');

  -- A reader cannot list or hide.
  perform pg_temp.login(v_reader);
  begin perform public.boks_admin_series(); v_failed := false; exception when others then v_failed := true; end;
  perform pg_temp.ok(v_failed, 'a reader cannot list Series');
  select * into v_row from public.series where state = 'published' and author_space_id is not null limit 1;
  begin perform public.boks_admin_set_series_state(v_row.id, 'hidden'); v_failed := false; exception when others then v_failed := true; end;
  perform pg_temp.ok(v_failed, 'a reader cannot hide a Series');

  -- The admin hides one: gone from the authors' shelf and from the registry's pieces, listed as hidden.
  perform pg_temp.login(v_admin);
  perform pg_temp.ok(jsonb_array_length(public.boks_admin_series()) = (select count(*) from public.series), 'the admin sees every Series');
  perform public.boks_admin_set_series_state(v_row.id, 'hidden');
  v_reg := public.get_boks_series_registry();
  perform pg_temp.ok(v_reg -> 'hidden' ? v_row.bok_id::text, 'hidden is listed');
  perform pg_temp.ok(not exists (select 1 from jsonb_array_elements(v_reg -> 'pieces') x where x ->> 'bokId' = v_row.bok_id::text), 'hidden is not offered');
  perform pg_temp.ok(not exists (select 1 from jsonb_array_elements(public.get_boks_series_shelf_authors()) s, jsonb_array_elements(s -> 'pieces') x
    where x ->> 'bokId' = v_row.bok_id::text), 'hidden leaves the author''s section');
  perform pg_temp.ok((select state_changed_by from public.series where id = v_row.id) = v_admin, 'who hid it is kept');
  begin perform public.boks_admin_set_series_state(v_row.id, 'withdrawn'); v_failed := false; exception when others then v_failed := true; end;
  perform pg_temp.ok(v_failed, 'Studio cannot withdraw');

  -- The author edits the work: the team's decision stands.
  update public.author_space_works set series_card = coalesce(series_card, '{}') || '{"seconds": 99}'
   where series_piece = v_row.storage_key;
  perform pg_temp.ok((select state from public.series where id = v_row.id) = 'hidden', 'an author''s edit keeps it hidden');
  perform pg_temp.ok((select duration_seconds from public.series where id = v_row.id) = 99, 'the card follows the page');

  perform public.boks_admin_set_series_state(v_row.id, 'published');
  perform pg_temp.ok(exists (select 1 from jsonb_array_elements(public.get_boks_series_shelf_authors()) s, jsonb_array_elements(s -> 'pieces') x
    where x ->> 'bokId' = v_row.bok_id::text), 'shown again, back in the section');

  -- A re-recording: the work gets a new folder. The old Series is withdrawn and points at the new one.
  update public.author_space_works set series_piece = 'NewTakeAbcdefghijklmnop' where series_piece = v_row.storage_key;
  select id into v_new from public.series where storage_key = 'NewTakeAbcdefghijklmnop';
  perform pg_temp.ok(v_new is not null, 'a new folder is registered by itself');
  perform pg_temp.ok((select state from public.series where id = v_new) = 'published', 'and is published, as its work is');
  perform pg_temp.ok((select state = 'withdrawn' and replaced_by = v_new from public.series where id = v_row.id), 'the old one is withdrawn, replaced by the new');

  -- The shelf's order: a reader cannot touch it; the admin moves a section and the registry follows.
  perform pg_temp.login(v_reader);
  begin perform public.boks_admin_set_series_section_order(array['halloween']); v_failed := false; exception when others then v_failed := true; end;
  perform pg_temp.ok(v_failed, 'a reader cannot reorder the shelf');
  begin perform public.boks_admin_series_sections(); v_failed := false; exception when others then v_failed := true; end;
  perform pg_temp.ok(v_failed, 'a reader cannot list the sections');
  perform pg_temp.login(v_admin);
  declare
    v_ids text[];
    v_order text[];
  begin
    select array_agg(x ->> 'id' order by ord) into v_ids from jsonb_array_elements(public.boks_admin_series_sections()) with ordinality as e(x, ord);
    perform pg_temp.ok(cardinality(v_ids) >= 2, format('the admin sees the sections (%s)', cardinality(v_ids)));
    v_ids := array[v_ids[cardinality(v_ids)]] || v_ids[1:cardinality(v_ids) - 1];
    perform public.boks_admin_set_series_section_order(v_ids);
    select array_agg(x ->> 'id' order by (x ->> 'position')::int) into v_order
      from jsonb_array_elements(public.get_boks_series_registry() -> 'sections') x where x ->> 'position' is not null;
    perform pg_temp.ok(v_order = v_ids, 'the last section moved to the top, the registry says so');
  end;

  -- A work that only gets ready: by its link only.
  select * into v_work from public.author_space_works where series_piece is null limit 1;
  if v_work.id is not null then
    update public.author_space_works set series_piece = 'ReadyTakeAbcdefghijklmn', status = 'ready' where id = v_work.id;
    perform pg_temp.ok((select state from public.series where storage_key = 'ReadyTakeAbcdefghijklmn') = 'link', 'a ready work opens by its link only');
  end if;
end $$;
rollback;
