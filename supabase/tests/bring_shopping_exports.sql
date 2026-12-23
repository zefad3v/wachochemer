begin;
set local plpgsql.check_asserts = on;
do $$ begin
 assert not has_function_privilege('authenticated','public.create_bring_export(uuid,uuid,jsonb)','EXECUTE');
end; $$;
-- Emulate the grant that is applied atomically with the production cron schedule.
grant execute on function wachochemer_private.create_bring_export(uuid,uuid,jsonb), public.create_bring_export(uuid,uuid,jsonb)
 to authenticated;
insert into auth.users(id,email,email_confirmed_at) values
 ('13000000-0000-4000-8000-000000000001','bring@example.test',now()),
 ('13000000-0000-4000-8000-000000000002','other@example.test',now()),
 ('13000000-0000-4000-8000-000000000003','unconfirmed@example.test',null);
insert into auth.mfa_factors values
 (gen_random_uuid(),'13000000-0000-4000-8000-000000000001','totp','verified',now(),now());

set local role authenticated;
do $$
declare
 target uuid;
 attempt uuid := gen_random_uuid();
 ingredients jsonb := '[{"name":"Reis","unit":"g","quantity":250,"quantityMax":null,"optional":false},
   {"name":"Limette","unit":"piece","quantity":0.5,"quantityMax":0.75,"optional":true}]';
 created jsonb;
begin
 assert not has_function_privilege('anon','public.create_bring_export(uuid,uuid,jsonb)','EXECUTE');
 assert not has_function_privilege('authenticated','public.read_bring_export(text)','EXECUTE');
 assert not has_function_privilege('anon','public.read_bring_export(text)','EXECUTE');
 assert not has_table_privilege('authenticated','wachochemer_private.bring_shopping_exports','SELECT');
 assert not has_table_privilege('service_role','wachochemer_private.bring_shopping_exports','SELECT');

 perform set_config('request.jwt.claims','{"sub":"13000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
 target := public.create_household('Synthetischer Exporttest');
 created := public.create_bring_export(target,attempt,ingredients);
 assert created->>'nonce' ~ '^[0-9a-f]{64}$';
 assert (created->>'expiresAt')::timestamptz > clock_timestamp() + interval '59 minutes';
 assert (created->>'expiresAt')::timestamptz <= clock_timestamp() + interval '60 minutes';
 assert public.create_bring_export(target,attempt,ingredients) = created;

 begin
   perform public.create_bring_export(target,attempt,ingredients->0 || '[]'::jsonb);
   raise exception 'A changed retry succeeded';
 exception when sqlstate 'PT409' then null; end;
 begin
   perform public.create_bring_export(target,gen_random_uuid(),jsonb_set(ingredients,'{0,email}','"example@example.test"'));
   raise exception 'Extra metadata accepted';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.create_bring_export(target,gen_random_uuid(),
     (select jsonb_agg(ingredients->0) from generate_series(1,301)));
   raise exception 'Oversized array accepted';
 exception when sqlstate 'PT413' then null; end;

 for i in 1..9 loop
   assert public.create_bring_export(target,gen_random_uuid(),ingredients)->>'nonce' <> created->>'nonce';
 end loop;
 begin
   perform public.create_bring_export(target,gen_random_uuid(),ingredients);
   raise exception 'Account limit exceeded';
 exception when sqlstate 'PT429' then null; end;
 assert public.create_bring_export(target,attempt,ingredients) = created;

 perform set_config('request.jwt.claims','{"sub":"13000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
 begin
   perform public.create_bring_export(target,attempt,ingredients);
   raise exception 'AAL1 returned a prior export';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims','{"sub":"13000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
 begin
   perform public.create_bring_export(target,gen_random_uuid(),ingredients);
   raise exception 'Non-member export accepted';
 exception when insufficient_privilege then null; end;

 perform set_config('wachochemer.test_bring_target',target::text,true);
 perform set_config('wachochemer.test_bring_attempt',attempt::text,true);
 perform set_config('wachochemer.test_bring_nonce',created->>'nonce',true);
 perform set_config('wachochemer.test_bring_items',ingredients::text,true);
end; $$;
reset role;
insert into public.household_members values
 (current_setting('wachochemer.test_bring_target')::uuid,'13000000-0000-4000-8000-000000000003');
set local role authenticated;
do $$ begin
 perform set_config('request.jwt.claims','{"sub":"13000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
 begin
   perform public.create_bring_export(current_setting('wachochemer.test_bring_target')::uuid,gen_random_uuid(),
     current_setting('wachochemer.test_bring_items')::jsonb);
   raise exception 'Unconfirmed member was allowed';
 exception when insufficient_privilege then null; end;
end; $$;

set local role service_role;
do $$ begin
 assert public.read_bring_export(repeat('0',64)) is null;
 for i in 1..2 loop
   assert public.read_bring_export(current_setting('wachochemer.test_bring_nonce')) =
     current_setting('wachochemer.test_bring_items')::jsonb;
 end loop;
end; $$;

reset role;
update wachochemer_private.bring_shopping_exports set expires_at = statement_timestamp()
 where nonce = current_setting('wachochemer.test_bring_nonce');
set local role service_role;
do $$ begin
 assert public.read_bring_export(current_setting('wachochemer.test_bring_nonce')) is null;
end; $$;

reset role;
do $$ begin
 assert exists(select from wachochemer_private.bring_shopping_exports where nonce = current_setting('wachochemer.test_bring_nonce'));
 perform wachochemer_private.purge_bring_exports();
 assert not exists(select from wachochemer_private.bring_shopping_exports where nonce = current_setting('wachochemer.test_bring_nonce'));
 assert (select count(*) from wachochemer_private.bring_shopping_exports) = 9;
end; $$;

set local role authenticated;
do $$ declare fresh jsonb; begin
 perform set_config('request.jwt.claims','{"sub":"13000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
 fresh := public.create_bring_export(current_setting('wachochemer.test_bring_target')::uuid,
   current_setting('wachochemer.test_bring_attempt')::uuid,current_setting('wachochemer.test_bring_items')::jsonb);
 assert fresh->>'nonce' <> current_setting('wachochemer.test_bring_nonce');
end; $$;
rollback;
