begin;

-- Serialize source checks with recipe writes in the same household.
create function wachochemer_private.save_recipe_confirming_duplicates(
  target uuid, recipe_id uuid, expected integer, draft jsonb, confirmed_duplicates uuid[]
) returns integer language plpgsql security definer set search_path='' as $$
declare source_url text := draft->>'source';
begin
  perform wachochemer_private.lock_household(target);
  if source_url <> '' and not exists (
    select 1 from public.household_recipes r
    where r.household_id=target and r.id=recipe_id and r.draft->>'source'=source_url
  ) and exists (
    select 1 from public.household_recipes r
    where r.household_id=target and r.id<>recipe_id and r.draft->>'source'=source_url
      and not (r.id = any(coalesce(array_remove(confirmed_duplicates,null), '{}'::uuid[])))
  ) then
    raise exception 'Recipe source already exists' using errcode='23505';
  end if;
  return wachochemer_private.save_recipe(target,recipe_id,expected,draft);
end;
$$;

-- Keep the original RPC signature for existing browser sessions.
create or replace function public.save_household_recipe(target uuid, recipe_id uuid, expected integer, draft jsonb)
returns integer language sql set search_path='' as $$
  select wachochemer_private.save_recipe_confirming_duplicates(target,recipe_id,expected,draft,'{}'::uuid[]);
$$;

create function public.save_household_recipe(
  target uuid, recipe_id uuid, expected integer, draft jsonb, confirmed_duplicates uuid[]
) returns integer language sql set search_path='' as $$
  select wachochemer_private.save_recipe_confirming_duplicates(target,recipe_id,expected,draft,confirmed_duplicates);
$$;

revoke all on function wachochemer_private.save_recipe(uuid,uuid,integer,jsonb),
  wachochemer_private.save_recipe_confirming_duplicates(uuid,uuid,integer,jsonb,uuid[]),
  public.save_household_recipe(uuid,uuid,integer,jsonb,uuid[]) from public,anon,authenticated;
grant execute on function wachochemer_private.save_recipe_confirming_duplicates(uuid,uuid,integer,jsonb,uuid[]),
  public.save_household_recipe(uuid,uuid,integer,jsonb,uuid[]) to authenticated;

drop index public.household_recipe_source;
commit;
