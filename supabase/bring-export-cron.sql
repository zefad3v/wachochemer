-- Run as the migration owner on the verified project before enabling the export service.
begin;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('wachochemer-purge-bring-exports', '*/5 * * * *',
  'select wachochemer_private.purge_bring_exports()');
grant execute on function wachochemer_private.create_bring_export(uuid,uuid,jsonb), public.create_bring_export(uuid,uuid,jsonb)
  to authenticated;
commit;
