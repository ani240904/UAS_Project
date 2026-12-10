import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = (searchParams.get("action") || "").trim();
    const limitRaw = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 50;

    const admin = getSupabaseAdmin();
    let query = admin
      .from("activity_logs")
      .select("id, user_id, actor_email, action, target_type, target_name, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (action && action !== "all") {
      query = query.eq("action", action);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return NextResponse.json({
      logs: data ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat riwayat aktivitas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
