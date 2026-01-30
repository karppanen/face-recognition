import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const anonKey =
  process.env.SUPABASE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_KEY;

if (!supabaseUrl || (!serviceRole && !anonKey)) {
  throw new Error("Missing Supabase service role or anon key");
}

export const supabase = createClient(supabaseUrl, serviceRole ?? anonKey, {
  auth: { persistSession: false },
});
