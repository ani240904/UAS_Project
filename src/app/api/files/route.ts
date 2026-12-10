import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { getFileBadgeKind } from "@/lib/format";
import { isUuid } from "@/lib/validation";
import type { FileRecord } from "@/types/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bucketParam = searchParams.get("bucketId") || searchParams.get("bucket") || "";
    const folderIdParam = searchParams.get("folderId");
    const typeFilter = (searchParams.get("type") || "all").toLowerCase();
    const sortBy = (searchParams.get("sort") || "uploaded_at").toLowerCase();
    const order = (searchParams.get("order") || "desc").toLowerCase() === "asc";
    const limitParam = Number(searchParams.get("limit") || "0");

    const admin = getSupabaseAdmin();

    let resolvedBucketId: string | null = null;
    if (bucketParam) {
      const bucket = await findBucketByIdOrName(bucketParam);
      if (!bucket) {
        return NextResponse.json({ error: "Bucket tidak ditemukan." }, { status: 404 });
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

    const validSortColumns = new Set(["name", "size", "uploaded_at"]);
    const sortColumn = validSortColumns.has(sortBy) ? sortBy : "uploaded_at";

    let query = admin
      .from("files")
      .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
      .order(sortColumn, { ascending: order });

    if (resolvedBucketId) {
      query = query.eq("bucket_id", resolvedBucketId);
    }

    if (folderIdParam === "root") {
      query = query.is("folder_id", null);
    } else if (folderIdParam && isUuid(folderIdParam)) {
      query = query.eq("folder_id", folderIdParam);
    }

    if (Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 200) {
      query = query.limit(limitParam);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    let files: FileRecord[] = (data ?? []).map((row) => ({
      ...row,
      size: Number(row.size || 0),
      bucket_name: bucketMap.get(row.bucket_id) ?? "",
      folder_path: row.folder_id ? folderMap.get(row.folder_id) ?? null : null,
    }));

    if (typeFilter && typeFilter !== "all") {
      files = files.filter((f) => getFileBadgeKind(f.name, f.mime_type) === typeFilter);
    }

    return NextResponse.json({ files });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat daftar file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
