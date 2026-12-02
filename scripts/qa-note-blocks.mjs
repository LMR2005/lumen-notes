import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const { data: auth, error } = await supabase.auth.signInWithPassword({
  email: "qastudy@euploading.com",
  password: "Lumen-QA-2026!",
});
if (error) throw error;

const noteId = "bd22098e-5df8-4eb5-9e28-cdae10a9365a";
const { data: sections, error: sectionError } = await supabase
  .from("note_sections")
  .select("position, heading, blocks")
  .eq("note_id", noteId)
  .order("position");
if (sectionError) throw sectionError;

for (const section of sections ?? []) {
  const kinds = (section.blocks ?? []).map((b) => b.kind);
  console.log(`${section.position}. ${section.heading} -> ${kinds.join(", ")}`);
}

console.log(JSON.stringify(sections, null, 2).slice(0, 6000));
