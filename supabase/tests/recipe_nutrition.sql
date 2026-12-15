begin;
set local plpgsql.check_asserts = on;
insert into auth.users(id,email,email_confirmed_at) values
 ('66000000-0000-4000-8000-000000000001','nutrition-owner@example.test',now()),
 ('66000000-0000-4000-8000-000000000002','nutrition-outsider@example.test',now());
set local role authenticated;
do $$
declare
 target uuid; other_target uuid; rid uuid:=gen_random_uuid(); invalid jsonb;
 legacy jsonb:='{"title":"Pasta","description":"Originalangabe 594 kcal","source":"","baseServings":4,"prepMinutes":null,"cookMinutes":null,"image":"data:image/jpeg;base64,/9j/4AAQ","ingredients":[{"name":"Pasta","quantity":350,"unit":"g","optional":false}],"steps":["Kochen."]}';
 original jsonb:='{"basis":"serving","source":"original","kcal":594,"fatG":18,"carbohydrateG":88,"proteinG":19,"saltG":null,"referenceServings":4}';
 manual jsonb:='{"basis":"recipe","source":"manual","referenceServings":4,"totalWeightG":1500.5,"kcal":2376,"fatG":0,"saltG":1.75,"fiberG":null,"sugarG":0.5,"saturatedFatG":1.25}';
begin
 perform set_config('request.jwt.claims','{"sub":"66000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
 target:=public.create_household('Nährwerte');
 assert public.save_household_recipe(target,rid,0,legacy)=1;
 assert (select r.draft from public.household_recipes r where r.id=rid)=legacy;
 assert public.save_household_recipe(target,rid,1,legacy||jsonb_build_object('nutrition',original))=2;
 assert public.save_household_recipe(target,rid,1,legacy||jsonb_build_object('nutrition',original))=2;
 assert (select r.draft->'nutrition' from public.household_recipes r where r.id=rid)=original;
 begin
  perform public.save_household_recipe(target,rid,1,legacy||jsonb_build_object('nutrition',manual));
  raise exception 'Stale update accepted';
 exception when serialization_failure then null; end;
 -- Old frontends may edit other fields without sending nutrition.
 legacy:=legacy||'{"title":"Pasta mit Rosenkohl"}';
 assert public.save_household_recipe(target,rid,2,legacy)=3;
 assert (select r.draft->'nutrition' from public.household_recipes r where r.id=rid)=original;
 assert public.save_household_recipe(target,rid,3,legacy||jsonb_build_object('nutrition',manual))=4;
 assert (select r.draft from public.household_recipes r where r.id=rid)=legacy||jsonb_build_object('nutrition',manual);
 assert public.household_snapshot(target)->'recipes'->0->>'revision'='4';

 for invalid in select jsonb_array_elements('[
  [], {"basis":"recipe","source":"manual","fatG":"0"},
  {"basis":"plate","source":"manual","fatG":0}, {"basis":"serving","fatG":0},
  {"basis":"serving","source":"estimate","fatG":0}, {"basis":"serving","source":"manual","fatG":null},
  {"basis":"serving","source":"manual","fatG":-0.5}, {"basis":"serving","source":"manual","fatG":1e309},
  {"basis":"serving","source":"manual","fatG":1e-500}, {"basis":"serving","source":"manual","fatG":"NaN"},
  {"basis":"100g","source":"original","fatG":0,"unknown":5},
  {"basis":"recipe","source":"original","fatG":0,"totalWeightG":0},
  {"basis":"recipe","source":"original","fatG":0,"referenceServings":-1}
 ]') loop
  begin
   perform public.save_household_recipe(target,rid,4,legacy||jsonb_build_object('nutrition',invalid));
   raise exception 'Invalid nutrition accepted: %',invalid;
  exception when check_violation then null; end;
 end loop;
 assert (select r.revision from public.household_recipes r where r.id=rid)=4;

 perform set_config('request.jwt.claims','{"sub":"66000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
 other_target:=public.create_household('Anderer Haushalt');
 assert public.save_household_recipe(other_target,rid,0,legacy||'{"nutrition":{"basis":"100g","source":"manual","fatG":0}}')=1;
 assert (select count(*) from public.household_recipes where id=rid)=1;
 assert (select draft->'nutrition'->>'basis' from public.household_recipes where id=rid)='100g';
 begin
  perform public.save_household_recipe(target,rid,4,legacy||'{"nutrition":null}');
  raise exception 'Outsider nutrition write accepted';
 exception when insufficient_privilege then null; end;

 perform set_config('request.jwt.claims','{"sub":"66000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
 assert public.save_household_recipe(target,rid,4,legacy||'{"nutrition":null}')=5;
 assert (select r.draft from public.household_recipes r where r.id=rid)=legacy||'{"nutrition":null}';
end;$$;
rollback;
