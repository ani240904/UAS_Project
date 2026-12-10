import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { MAX_FILE_SIZE_BYTES } from "@/lib/constants";
import { getFileBadgeKind } from "@/lib/format";
import type { BucketSummary, FileRecord, StorageStats } from "@/types/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const [bucketsRes, foldersRes, filesRes] = await Promise.all([
      admin
        .from("buckets")
        .select("id, name, description, created_at")
        .order("created_at", { ascending: true }),
      admin.from("folders").select("id, bucket_id, path"),
      admin
        .from("files")
        .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
        .order("uploaded_at", { ascending: false }),
    ]);

    if (bucketsRes.error) throw new Error(bucketsRes.error.message);
    if (foldersRes.error) throw new Error(foldersRes.error.message);
    if (filesRes.error) throw new Error(filesRes.error.message);

    const bucketRows = bucketsRes.data ?? [];
    const folderRows = foldersRes.data ?? [];
    const fileRows = filesRes.data ?? [];

    const bucketNameMap = new Map(bucketRows.map((b) => [b.id, b.name]));
    const folderPathMap = new Map(folderRows.map((f) => [f.id, f.path]));

    const folderCountByBucket = new Map<string, number>();
    for (const folder of folderRows) {
      folderCountByBucket.set(folder.bucket_id, (folderCountByBucket.get(folder.bucket_id) ?? 0) + 1);
    }

    const fileStatsByBucket = new Map<string, { count: number; bytes: number }>();
    const typeBreakdown = { pdf: 0, docx: 0, xlsx: 0, jpg: 0, other: 0 };
    let totalBytes = 0;

    for (const file of fileRows) {
      const size = Number(file.size || 0);
      totalBytes += size;
      const bucketStat = fileStatsByBucket.get(file.bucket_id) ?? { count: 0, bytes: 0 };
      bucketStat.count += 1;
      bucketStat.bytes += size;
      fileStatsByBucket.set(file.bucket_id, bucketStat);

      const kind = getFileBadgeKind(file.name, file.mime_type);
      typeBreakdown[kind] += 1;
    }

    const buckets: BucketSummary[] = bucketRows.map((bucket) => {
      const stats = fileStatsByBucket.get(bucket.id) ?? { count: 0, bytes: 0 };
      return {
        ...bucket,
        folderCount: folderCountByBucket.get(bucket.id) ?? 0,
        fileCount: stats.count,
        totalBytes: stats.bytes,
      };
    });

    const recentFiles: FileRecord[] = fileRows.slice(0, 8).map((file) => ({
      ...file,
      size: Number(file.size || 0),
      bucket_name: bucketNameMap.get(file.bucket_id) ?? "",
      folder_path: file.folder_id ? folderPathMap.get(file.folder_id) ?? null : null,
    }));

    const payload: StorageStats = {
      bucketCount: bucketRows.length,
      folderCount: folderRows.length,
      fileCount: fileRows.length,
      totalBytes,
      maxFileSizeBytes: MAX_FILE_SIZE_BYTES,
      buckets,
      typeBreakdown,
      recentFiles,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat statistik penyimpanan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
