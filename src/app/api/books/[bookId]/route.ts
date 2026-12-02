import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/queries";

function fail(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  let user;

  try {
    user = await getCurrentUser();
  } catch {
    return fail(500, "Lumen could not read your session. Refresh and try again.");
  }

  if (!user) {
    return fail(401, "Sign in again before removing a book.");
  }

  const { bookId } = await context.params;
  if (!bookId || bookId.length > 64) {
    return fail(400, "Invalid book.");
  }

  const supabase = await createClient();

  const { data: book, error: bookError } = await supabase
    .from("refer_books")
    .select("id, module_id, file_path, text_path")
    .eq("id", bookId)
    .maybeSingle<{
      id: string;
      module_id: string;
      file_path: string | null;
      text_path: string | null;
    }>();

  if (bookError) {
    console.error(`[lumen] book lookup failed: ${bookError.message}`);
    return fail(500, "Lumen could not load this book.");
  }
  if (!book) {
    return fail(404, "That book was not found.");
  }

  const { data: moduleRow } = await supabase
    .from("modules")
    .select("id")
    .eq("id", book.module_id)
    .eq("user_id", user.id)
    .maybeSingle<{ id: string }>();

  if (!moduleRow) {
    return fail(404, "That book was not found.");
  }

  const { error: deleteError } = await supabase
    .from("refer_books")
    .delete()
    .eq("id", book.id)
    .eq("module_id", book.module_id);

  if (deleteError) {
    console.error(`[lumen] book delete failed: ${deleteError.message}`);
    return fail(500, "Lumen could not remove this book. Try again.");
  }

  // The database row is the source of truth. Storage cleanup is best-effort:
  // an orphaned file is less harmful than a failed deletion the user must retry.
  const paths = Array.from(
    new Set(
      [book.file_path, book.text_path].filter(
        (path): path is string => Boolean(path)
      )
    )
  );

  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from("reference-books")
      .remove(paths);

    if (storageError) {
      console.error(
        `[lumen] book storage cleanup failed for ${book.id}: ${storageError.message}`
      );
    }
  }

  return NextResponse.json({ ok: true });
}
