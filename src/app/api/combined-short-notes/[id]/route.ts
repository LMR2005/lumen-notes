import { NextResponse } from "next/server";
import { SHORT_NOTE_IMAGE_BUCKET } from "@/lib/poster-image";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to delete a combined note." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("combined_short_notes")
      .select("id, image_path")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new Error(error.message);

    const row = data as { id: string; image_path: string } | null;
    if (!row) {
      return NextResponse.json({ error: "Combined note not found." }, { status: 404 });
    }

    await supabase.storage.from(SHORT_NOTE_IMAGE_BUCKET).remove([row.image_path]);

    const { error: deleteError } = await supabase
      .from("combined_short_notes")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (deleteError) throw new Error(deleteError.message);

    return NextResponse.json({ ok: true });
  } catch (caught) {
    console.error("[lumen] combined delete error:", caught);
    return NextResponse.json(
      { error: caught instanceof Error ? caught.message : "Could not delete the combined note." },
      { status: 500 }
    );
  }
}
