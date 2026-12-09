begin;

create or replace function wachochemer_private.check_meal_recipe() returns trigger
language plpgsql set search_path='' as $$
declare
 parts jsonb := '[]'::jsonb;
 component jsonb;
 quantity numeric;
 recipe_ref text;
begin
 if new.entry ? 'components' then
   parts := new.entry->'components';
   if jsonb_typeof(parts) is distinct from 'array' then
     raise exception 'Meal components must be an array' using errcode='23514';
   end if;
   if jsonb_array_length(parts) > 8 then
     raise exception 'Too many meal components' using errcode='23514';
   end if;
 elsif tg_op = 'UPDATE' then
   if (old.entry ? 'components' and old.entry->'components' <> '[]'::jsonb) or old.entry ? 'shopping' then
     raise exception 'Reload the app before editing a meal with components' using errcode='23514';
   end if;
 end if;

 for component in select value from jsonb_array_elements(parts) loop
   if component->>'type' = 'recipe' then
     if ((component->>'recipeId') ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
       and jsonb_typeof(component->'cookedServings') = 'number') is not true then
       raise exception 'Invalid recipe component' using errcode='23514';
     end if;
     quantity := (component->>'cookedServings')::numeric;
     if quantity <= 0 or quantity > 1000 then
       raise exception 'Invalid recipe component portions' using errcode='23514';
     end if;
   elsif component->>'type' = 'manual' then
     if (jsonb_typeof(component->'title') = 'string'
       and char_length(component->>'title') <= 140 and component->>'title' ~ '[^[:space:]]') is not true then
       raise exception 'Invalid component title' using errcode='23514';
     end if;
   else
     raise exception 'Invalid meal component type' using errcode='23514';
   end if;
 end loop;

 for component in select value from jsonb_array_elements(jsonb_build_array(new.entry) || parts) loop
   if component->>'type' = 'manual' and component ? 'shopping' then
     if (jsonb_typeof(component->'shopping') = 'string'
       and char_length(component->>'shopping') <= 140 and component->>'shopping' ~ '[^[:space:]]') is not true then
       raise exception 'Invalid shopping item' using errcode='23514';
     end if;
   elsif component->>'type' = 'recipe' then
     recipe_ref := component->>'recipeId';
     if recipe_ref like 'haushalt-%' and not exists(
       select 1 from public.household_recipes r where r.household_id=new.household_id and 'haushalt-'||r.id::text=recipe_ref
     ) then
       raise exception 'Haushaltsrezept wurde gelöscht. Bitte ein anderes Rezept wählen.' using errcode='23503';
     end if;
   end if;
 end loop;
 return new;
end;
$$;

create or replace function wachochemer_private.delete_recipe(target uuid, recipe_id uuid, expected integer)
returns void language plpgsql security definer set search_path='' as $$
declare
 current_revision integer;
 recipe_ref text := 'haushalt-'||recipe_id::text;
begin
 perform wachochemer_private.lock_household(target);
 select r.revision into current_revision from public.household_recipes r where r.household_id=target and r.id=recipe_id;
 if not found then return; end if;
 if current_revision is distinct from expected then raise exception 'Recipe changed' using errcode='40001'; end if;
 if exists(
   select 1 from public.household_meals m where m.household_id=target
   and (m.entry->>'recipeId'=recipe_ref or m.entry->'components' @>
     jsonb_build_array(jsonb_build_object('type','recipe','recipeId',recipe_ref)))
 ) then
   raise exception 'Rezept ist im Wochenplan eingetragen. Bitte zuerst diese Einträge entfernen.' using errcode='55006';
 end if;
 delete from public.household_recipes r where r.household_id=target and r.id=recipe_id;
end;
$$;
commit;
