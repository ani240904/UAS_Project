import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bucket = await findBucketByIdOrName(id);
    if (!bucket) {
      return NextResponse.json({ error: "Bucket tidak ditemukan." }, { status: 404 });
    }

    const admin = getSupabaseAdmin();
    const [foldersRes, filesRes] = await Promise.all([
      admin
        .from("folders")
        .select("id, bucket_id, parent_id, name, path, created_at")
        .eq("bucket_id", bucket.id)
        .order("name", { ascending: true }),
      admin
        .from("files")
        .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
        .eq("bucket_id", bucket.id)
        .order("uploaded_at", { ascending: false }),
    ]);

    if (foldersRes.error) throw new Error(foldersRes.error.message);
    if (filesRes.error) throw new Error(filesRes.error.message);

    const files = filesRes.data ?? [];
    const totalBytes = files.reduce((acc, f) => acc + Number(f.size || 0), 0);

    return NextResponse.json({
      bucket: {
        ...bucket,
        folderCount: foldersRes.data?.length ?? 0,
        fileCount: files.length,
        totalBytes,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat detail bucket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const bucket = await findBucketByIdOrName(id);
    if (!bucket) {
      return NextResponse.json({ error: "Bucket tidak ditemukan." }, { status: 404 });
    }

    const admin = getSupabaseAdmin();
    const [foldersCountRes, filesCountRes] = await Promise.all([
      admin.from("folders").select("id", { count: "exact", head: true }).eq("bucket_id", bucket.id),
      admin.from("files").select("id", { count: "exact", head: true }).eq("bucket_id", bucket.id),
    ]);

    if ((foldersCountRes.count ?? 0) > 0 || (filesCountRes.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Bucket tidak dapat dihapus karena masih memiliki folder atau file. Kosongkan isi bucket terlebih dahulu.",
        },
        { status: 409 }
      );
    }

    const { data: storageObjects } = await admin.storage.from(bucket.name).list("", { limit: 1 });
    if (storageObjects && storageObjects.length > 0) {
      return NextResponse.json(
        {
          error:
            "Bucket fisik di Supabase Storage masih menyimpan objek. Hapus seluruh objek sebelum menghapus bucket.",
        },
        { status: 409 }
      );
    }

    const { error: storageDeleteError } = await admin.storage.deleteBucket(bucket.name);
    if (storageDeleteError && !storageDeleteError.message.toLowerCase().includes("not found")) {
      return NextResponse.json(
        { error: `Gagal menghapus bucket fisik Supabase Storage: ${storageDeleteError.message}` },
        { status: 500 }
      );
    }

    const { error: dbDeleteError } = await admin.from("buckets").delete().eq("id", bucket.id);
    if (dbDeleteError) {
      return NextResponse.json({ error: dbDeleteError.message }, { status: 500 });
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "delete_bucket",
      targetType: "bucket",
      targetName: bucket.name,
    });

    return NextResponse.json({
      message: `Bucket "${bucket.name}" berhasil dihapus.`,
      deleted: bucket.name,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghapus bucket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
