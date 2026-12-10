import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { validateBucketName } from "@/lib/validation";
import { MAX_FILE_SIZE_BYTES } from "@/lib/constants";
import type { BucketSummary } from "@/types/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const [bucketsRes, foldersRes, filesRes] = await Promise.all([
      admin.from("buckets").select("id, name, description, created_at").order("created_at", { ascending: true }),
      admin.from("folders").select("id, bucket_id"),
      admin.from("files").select("id, bucket_id, size"),
    ]);

    if (bucketsRes.error) throw new Error(bucketsRes.error.message);
    if (foldersRes.error) throw new Error(foldersRes.error.message);
    if (filesRes.error) throw new Error(filesRes.error.message);

    const folderCountByBucket = new Map<string, number>();
    for (const folder of foldersRes.data ?? []) {
      folderCountByBucket.set(folder.bucket_id, (folderCountByBucket.get(folder.bucket_id) ?? 0) + 1);
    }

    const fileStatsByBucket = new Map<string, { count: number; bytes: number }>();
    for (const file of filesRes.data ?? []) {
      const current = fileStatsByBucket.get(file.bucket_id) ?? { count: 0, bytes: 0 };
      current.count += 1;
      current.bytes += Number(file.size || 0);
      fileStatsByBucket.set(file.bucket_id, current);
    }

    const buckets: BucketSummary[] = (bucketsRes.data ?? []).map((b) => {
      const stats = fileStatsByBucket.get(b.id) ?? { count: 0, bytes: 0 };
      return {
        ...b,
        folderCount: folderCountByBucket.get(b.id) ?? 0,
        fileCount: stats.count,
        totalBytes: stats.bytes,
      };
    });

    return NextResponse.json({ buckets });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat daftar bucket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const name = validateBucketName(body?.name);
    const description =
      typeof body?.description === "string" ? body.description.trim().slice(0, 240) : "";

    const admin = getSupabaseAdmin();

    const { data: existing } = await admin
      .from("buckets")
      .select("id")
      .eq("name", name)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Bucket "${name}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const { error: storageError } = await admin.storage.createBucket(name, {
      public: false,
      fileSizeLimit: MAX_FILE_SIZE_BYTES,
      allowedMimeTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "image/jpeg",
      ],
    });

    if (storageError && !storageError.message.toLowerCase().includes("already exists")) {
      return NextResponse.json(
        { error: `Gagal membuat bucket fisik di Supabase Storage: ${storageError.message}` },
        { status: 500 }
      );
    }

    const { data: created, error: dbError } = await admin
      .from("buckets")
      .insert({ name, description })
      .select("id, name, description, created_at")
      .single();

    if (dbError || !created) {
      // Roll back physical storage bucket if metadata insert fails.
      await admin.storage.deleteBucket(name);
      return NextResponse.json(
        { error: dbError?.message || "Gagal menyimpan metadata bucket." },
        { status: 500 }
      );
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "create_bucket",
      targetType: "bucket",
      targetName: name,
    });

    return NextResponse.json(
      {
        message: `Bucket "${name}" berhasil dibuat di Supabase Storage.`,
        bucket: {
          ...created,
          folderCount: 0,
          fileCount: 0,
          totalBytes: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat bucket.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
