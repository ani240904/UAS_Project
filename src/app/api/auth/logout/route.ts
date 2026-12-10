import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return NextResponse.json({ authenticated: false, user: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal keluar dari sesi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
