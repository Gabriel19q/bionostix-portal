import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Opens a stored document with a fresh, short-lived link at the moment of the click.
// Links created when a page loads expired after 10 minutes ("InvalidJWT ... exp").
// The signed link is created with the visitor's own session, so the storage rules decide
// exactly as before who may open which file.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const path = searchParams.get("path") ?? "";
  if (!path || path.includes("..")) return new NextResponse("Document not found.", { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return NextResponse.redirect(`${origin}/login`);

  const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) return new NextResponse("Document not found or no access.", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
