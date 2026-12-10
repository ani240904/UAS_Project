import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import {
  isUuid,
  resolveSafeMimeType,
  sanitizeFileName,
  validateFileSize,
} from "@/lib/validation";

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const bucketParam = typeof body?.bucketId === "string" ? body.bucketId : "";
    const folderIdRaw =
      typeof body?.folderId === "string" && body.folderId.trim() ? body.folderId.trim() : null;

    const bucket = await findBucketByIdOrName(bucketParam);
    if (!bucket) {
      return NextResponse.json({ error: "Bucket tujuan tidak ditemukan." }, { status: 404 });
    }

    const safeName = sanitizeFileName(body?.filename);
    const validatedSize = validateFileSize(body?.size);
    const mimeType = resolveSafeMimeType(safeName, body?.mimeType);

    const admin = getSupabaseAdmin();

    let folderId: string | null = null;
    let folderPath = "";
    if (folderIdRaw) {
      if (!isUuid(folderIdRaw)) {
        return NextResponse.json({ error: "ID folder tidak valid." }, { status: 400 });
      }
      const { data: folder, error: folderErr } = await admin
        .from("folders")
        .select("id, bucket_id, path")
        .eq("id", folderIdRaw)
        .maybeSingle();

      if (folderErr || !folder || folder.bucket_id !== bucket.id) {
        return NextResponse.json(
          { error: "Folder tujuan tidak sesuai dengan bucket." },
          { status: 404 }
        );
      }
      folderId = folder.id;
      folderPath = folder.path;
    }

    const storagePath = folderPath ? `${folderPath}/${safeName}` : safeName;

    // Verify object physically landed in Supabase Storage before recording metadata.
    const { data: listed, error: listErr } = await admin.storage
      .from(bucket.name)
      .list(folderPath, { search: safeName, limit: 10 });

    if (listErr) {
      return NextResponse.json(
        { error: `Gagal memverifikasi objek di Supabase Storage: ${listErr.message}` },
        { status: 500 }
      );
    }

    const matchedObject = (listed ?? []).find((item) => item.name === safeName);
    if (!matchedObject) {
      return NextResponse.json(
        { error: "Objek file tidak ditemukan di Supabase Storage. Ulangi proses unggah." },
        { status: 404 }
      );
    }

    const storageMetadataSize = Number(
      (matchedObject.metadata as { size?: number } | null)?.size ?? 0
    );
    const finalSize = storageMetadataSize > 0 ? storageMetadataSize : validatedSize;

    const { data: created, error: insertErr } = await admin
      .from("files")
      .insert({
        bucket_id: bucket.id,
        folder_id: folderId,
        name: safeName,
        storage_path: storagePath,
        mime_type: mimeType,
        size: finalSize,
      })
      .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
      .single();

    if (insertErr || !created) {
      // Compensate by removing orphan storage object when metadata persistence fails.
      await admin.storage.from(bucket.name).remove([storagePath]);
      return NextResponse.json(
        { error: insertErr?.message || "Gagal menyimpan metadata file." },
        { status: 500 }
      );
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "upload_file",
      targetType: "file",
      targetName: `${bucket.name}/${storagePath}`,
    });

    return NextResponse.json(
      {
        message: `File "${safeName}" berhasil diunggah.`,
        file: {
          ...created,
          size: Number(created.size || 0),
          bucket_name: bucket.name,
          folder_path: folderPath || null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyelesaikan proses unggah.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
