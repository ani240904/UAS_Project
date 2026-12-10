import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { requireAdmin } from "@/lib/auth";
import {
  isUuid,
  resolveSafeMimeType,
  sanitizeFileName,
  validateFileSize,
} from "@/lib/validation";

export async function POST(request: Request) {
  const { errorResponse } = await requireAdmin();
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
    const size = validateFileSize(body?.size);
    const mimeType = resolveSafeMimeType(safeName, body?.mimeType);

    const admin = getSupabaseAdmin();

    let folderId: string | null = null;
    let folderPath = "";
    if (folderIdRaw) {
      if (!isUuid(folderIdRaw)) {
        return NextResponse.json({ error: "ID folder tujuan tidak valid." }, { status: 400 });
      }
      const { data: folder, error: folderErr } = await admin
        .from("folders")
        .select("id, bucket_id, path")
        .eq("id", folderIdRaw)
        .maybeSingle();

      if (folderErr || !folder || folder.bucket_id !== bucket.id) {
        return NextResponse.json(
          { error: "Folder tujuan tidak ditemukan pada bucket ini." },
          { status: 404 }
        );
      }
      folderId = folder.id;
      folderPath = folder.path;
    }

    const storagePath = folderPath ? `${folderPath}/${safeName}` : safeName;

    const { data: duplicate } = await admin
      .from("files")
      .select("id")
      .eq("bucket_id", bucket.id)
      .eq("storage_path", storagePath)
      .maybeSingle();

    if (duplicate) {
      return NextResponse.json(
        {
          error: `File "${safeName}" sudah ada di lokasi ini. Ubah nama file atau hapus file lama terlebih dahulu.`,
        },
        { status: 409 }
      );
    }

    const { data: signed, error: signErr } = await admin.storage
      .from(bucket.name)
      .createSignedUploadUrl(storagePath);

    if (signErr || !signed) {
      return NextResponse.json(
        { error: signErr?.message || "Gagal membuat URL unggah terotorisasi." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      bucketId: bucket.id,
      bucketName: bucket.name,
      folderId,
      filename: safeName,
      storagePath,
      mimeType,
      size,
      signedUrl: signed.signedUrl,
      token: signed.token,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Permintaan unggah tidak valid.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
