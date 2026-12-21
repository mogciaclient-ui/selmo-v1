import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient(workspace?: "sales" | "axcel") {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) throw new Error("Supabaseのサーバー環境変数が設定されていません。");
  return createClient(url, secretKey, { global: workspace ? { headers: { "x-selmo-workspace": workspace } } : undefined, auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
}
