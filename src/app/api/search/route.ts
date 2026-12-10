import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { getFileBadgeKind } from "@/lib/format";
import type { FileRecord } from "@/types/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const bucketParam = (searchParams.get("bucketId") || searchParams.get("bucket") || "").trim();
    const typeFilter = (searchParams.get("type") || "all").toLowerCase();

    const admin = getSupabaseAdmin();

    let resolvedBucketId: string | null = null;
    if (bucketParam && bucketParam !== "all") {
      const bucket = await findBucketByIdOrName(bucketParam);
      if (!bucket) {
        return NextResponse.json({ error: "Bucket filter tidak ditemukan." }, { status: 404 });
      }
      resolvedBucketId = bucket.id;
    }

    const [bucketsRes, foldersRes] = await Promise.all([
      admin.from("buckets").select("id, name"),
      admin.from("folders").select("id, path"),
    ]);

    if (bucketsRes.error) throw new Error(bucketsRes.error.message);
    if (foldersRes.error) throw new Error(foldersRes.error.message);

    const bucketMap = new Map((bucketsRes.data ?? []).map((b) => [b.id, b.name]));
    const folderMap = new Map((foldersRes.data ?? []).map((f) => [f.id, f.path]));

    let query = admin
      .from("files")
      .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
      .order("uploaded_at", { ascending: false });

    if (resolvedBucketId) {
      query = query.eq("bucket_id", resolvedBucketId);
    }

    if (q) {
      const escaped = q.replace(/[%_]/g, "\\$&");
      query = query.ilike("name", `%${escaped}%`);
    }

    const { data, error } = await query.limit(100);
    if (error) throw new Error(error.message);

    let results: FileRecord[] = (data ?? []).map((row) => ({
      ...row,
      size: Number(row.size || 0),
      bucket_name: bucketMap.get(row.bucket_id) ?? "",
      folder_path: row.folder_id ? folderMap.get(row.folder_id) ?? null : null,
    }));

    if (typeFilter && typeFilter !== "all") {
      results = results.filter((item) => getFileBadgeKind(item.name, item.mime_type) === typeFilter);
    }

    return NextResponse.json({
      query: q,
      total: results.length,
      results,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal melakukan pencarian file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
