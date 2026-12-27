import { createBringExportHandler } from "./handler.mjs";

Deno.serve(createBringExportHandler({
  projectUrl: Deno.env.get("SUPABASE_URL"),
  publishableKey: Deno.env.get("SUPABASE_ANON_KEY"),
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  publicUrl: Deno.env.get("BRING_EXPORT_PUBLIC_URL"),
  signingKey: Deno.env.get("BRING_EXPORT_SIGNING_KEY"),
}));
