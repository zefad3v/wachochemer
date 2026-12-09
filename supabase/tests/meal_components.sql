begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at)
values('20000000-0000-4000-8000-000000000012','components@example.test',now());
set local role authenticated;
do $$
declare
 target uuid;
 rid uuid:=gen_random_uuid();
 saved_revision bigint;
 draft jsonb:='{"title":"Quarkspätzli","description":"","source":"","baseServings":2,"prepMinutes":null,"cookMinutes":null,"ingredients":[{"name":"Salz","quantity":null,"unit":"unspecified","optional":false}],"steps":["Mischen."]}';
 meal jsonb;
 invalid jsonb;
begin
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000012","aal":"aal1"}',true);
 target:=public.create_household('Bestandteile');
 perform public.save_household_recipe(target,rid,0,draft);
 meal:=jsonb_build_object('type','manual','title','Panierte Schnitzel','components',jsonb_build_array(
   jsonb_build_object('type','recipe','recipeId','haushalt-'||rid::text,'cookedServings',2.5),
   '{"type":"manual","title":"Rüebli","shopping":"500 g Rüebli"}'::jsonb
 ));
 saved_revision:=public.save_household_meal(target,'2026-12-09','dinner',0,meal);
 assert (select entry from public.household_meals where household_id=target)=meal;

 begin
   perform public.delete_household_recipe(target,rid,1);
   raise exception 'Planned component deletion accepted';
 exception when object_in_use then null;
 end;
 begin
   perform public.save_household_meal(target,'2026-12-09','dinner',saved_revision,meal-'components');
   raise exception 'Legacy write removed components';
 exception when check_violation then null;
 end;
 for invalid in select value from jsonb_array_elements('[
   {"components":{}}, {"components":[{"type":"recipe","recipeId":"valid","cookedServings":0}]},
   {"components":[{"type":"recipe","recipeId":"valid","cookedServings":"2"}]},
   {"components":[{"type":"manual","title":" "}]},
   {"components":[{"type":"manual","title":"Rüebli","shopping":17}]}
 ]'::jsonb) loop
   begin
     perform public.save_household_meal(target,'2026-12-09','dinner',saved_revision,meal||invalid);
     raise exception 'Invalid component accepted';
   exception when check_violation then null;
   end;
 end loop;

 perform public.save_household_meal(target,'2026-12-09','dinner',saved_revision,meal||'{"components":[]}'::jsonb);
 perform public.delete_household_recipe(target,rid,1);
 begin
   perform public.save_household_meal(target,'2026-12-10','dinner',0,meal);
   raise exception 'Deleted component reference accepted';
 exception when foreign_key_violation then null;
 end;
end;
$$;
rollback;
