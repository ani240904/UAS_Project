import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        status: "unconfigured",
        service: "ClyverVault - Universitas Pamulang",
        supabaseConnected: false,
        message: "Environment variables Supabase belum diatur.",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  try {
    const admin = getSupabaseAdmin();
    const [bucketsRes, foldersRes, filesRes] = await Promise.all([
      admin.from("buckets").select("id", { count: "exact", head: true }),
      admin.from("folders").select("id", { count: "exact", head: true }),
      admin.from("files").select("size"),
    ]);

    if (bucketsRes.error || foldersRes.error || filesRes.error) {
      throw new Error(
        bucketsRes.error?.message ||
          foldersRes.error?.message ||
          filesRes.error?.message ||
          "Gagal mengakses database Supabase."
      );
    }

    const files = filesRes.data ?? [];
    const totalBytes = files.reduce((acc, row) => acc + Number(row.size || 0), 0);

    return NextResponse.json({
      status: "ok",
      service: "ClyverVault - Universitas Pamulang",
      supabaseConnected: true,
      summary: {
        bucketCount: bucketsRes.count ?? 0,
        folderCount: foldersRes.count ?? 0,
        fileCount: files.length,
        totalBytes,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memeriksa status layanan.";
    return NextResponse.json(
      {
        status: "error",
        service: "ClyverVault - Universitas Pamulang",
        supabaseConnected: false,
        error: message,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
