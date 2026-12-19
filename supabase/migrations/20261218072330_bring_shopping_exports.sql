begin;

create table wachochemer_private.bring_shopping_exports (
  nonce text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  request_id uuid not null,
  items jsonb not null,
  expires_at timestamptz not null,
  unique (household_id, user_id, request_id)
);
create index bring_shopping_exports_expiry on wachochemer_private.bring_shopping_exports (expires_at);
create index bring_shopping_exports_by_actor on wachochemer_private.bring_shopping_exports (user_id, expires_at);
alter table wachochemer_private.bring_shopping_exports enable row level security;
revoke all on wachochemer_private.bring_shopping_exports from public, anon, authenticated, service_role;

create function wachochemer_private.create_bring_export(target uuid, attempt uuid, ingredients jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := wachochemer_private.actor_id();
  cutoff timestamptz;
  ingredient jsonb;
  export_row wachochemer_private.bring_shopping_exports;
begin
  if actor is null or not wachochemer_private.is_member(target) then
    raise exception 'Household access denied' using errcode = '42501';
  end if;
  -- Serialize each user's quota across households and each household's quota across users.
  perform pg_advisory_xact_lock(hashtextextended('bring-export:' || actor::text, 0));
  perform wachochemer_private.lock_household(target);
  cutoff := clock_timestamp();

  if attempt is null or jsonb_typeof(ingredients) is distinct from 'array'
    or octet_length(ingredients::text) > 64000 then
    raise exception 'Export size or format is invalid' using errcode = 'PT413';
  end if;
  if jsonb_array_length(ingredients) not between 1 and 300 then
    raise exception 'Export size is invalid' using errcode = 'PT413';
  end if;
  for ingredient in select value from jsonb_array_elements(ingredients) loop
    if jsonb_typeof(ingredient) is distinct from 'object' then
      raise exception 'Invalid ingredient' using errcode = '22023';
    end if;
    if (ingredient - array['name','unit','quantity','quantityMax','optional'] = '{}'::jsonb
      and jsonb_typeof(ingredient->'name') = 'string'
      and char_length(btrim(ingredient->>'name')) between 1 and 200
      and ingredient->>'name' !~ '[[:cntrl:]]'
      and jsonb_typeof(ingredient->'optional') = 'boolean'
      and (case
        when ingredient->>'unit' in ('to_taste','unspecified') then
          ingredient->'quantity' = 'null'::jsonb and ingredient->'quantityMax' = 'null'::jsonb
        when ingredient->>'unit' in ('g','kg','ml','l','piece','tbsp','tsp','pinch','bunch','can') then
          case when jsonb_typeof(ingredient->'quantity') = 'number' then
            (ingredient->>'quantity')::numeric > 0 and (ingredient->>'quantity')::numeric <= 1e15
            and case when jsonb_typeof(ingredient->'quantityMax') = 'number' then
              (ingredient->>'quantityMax')::numeric >= (ingredient->>'quantity')::numeric
              and (ingredient->>'quantityMax')::numeric <= 1e15
            else ingredient->'quantityMax' = 'null'::jsonb end
          else false end
        else false
      end)) is not true then
      raise exception 'Invalid ingredient' using errcode = '22023';
    end if;
  end loop;

  select e.* into export_row from wachochemer_private.bring_shopping_exports e
  where e.household_id = target and e.user_id = actor and e.request_id = attempt;
  if found then
    if export_row.expires_at <= cutoff or export_row.items <> ingredients then
      raise exception 'Start a new export' using errcode = 'PT409';
    end if;
  else
    if (select count(*) from wachochemer_private.bring_shopping_exports e where e.expires_at > cutoff and e.user_id = actor) >= 10
      or (select count(*) from wachochemer_private.bring_shopping_exports e where e.expires_at > cutoff and e.household_id = target) >= 20 then
      raise exception 'Export rate limit' using errcode = 'PT429';
    end if;
    insert into wachochemer_private.bring_shopping_exports (household_id,user_id,request_id,items,expires_at)
    values (target,actor,attempt,ingredients,clock_timestamp() + interval '60 minutes')
    returning * into export_row;
  end if;
  return jsonb_build_object('nonce',export_row.nonce,'expiresAt',export_row.expires_at);
end;
$$;

create function public.create_bring_export(target uuid, attempt uuid, ingredients jsonb)
returns jsonb language sql set search_path = '' as $$
  select wachochemer_private.create_bring_export(target,attempt,ingredients);
$$;

create function wachochemer_private.read_bring_export(export_nonce text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select e.items from wachochemer_private.bring_shopping_exports e
  where e.nonce = export_nonce and e.expires_at > statement_timestamp();
$$;

create function public.read_bring_export(export_nonce text) returns jsonb
language sql stable set search_path = '' as $$
  select wachochemer_private.read_bring_export(export_nonce);
$$;

create function wachochemer_private.purge_bring_exports() returns void
language sql set search_path = '' as $$
  delete from wachochemer_private.bring_shopping_exports where expires_at <= statement_timestamp();
$$;

revoke all on function wachochemer_private.create_bring_export(uuid,uuid,jsonb), public.create_bring_export(uuid,uuid,jsonb),
  wachochemer_private.read_bring_export(text), public.read_bring_export(text), wachochemer_private.purge_bring_exports()
  from public, anon, authenticated, service_role;
grant usage on schema wachochemer_private to service_role;
grant execute on function wachochemer_private.read_bring_export(text), public.read_bring_export(text) to service_role;

commit;
