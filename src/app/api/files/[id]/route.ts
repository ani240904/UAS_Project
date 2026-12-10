import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { getFileExtension } from "@/lib/format";
import { isUuid, sanitizeFileName } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "ID file tidak valid." }, { status: 400 });
    }

    const body = await request.json();
    const rawNewName = typeof body?.name === "string" ? body.name.trim() : "";
    if (!rawNewName) {
      return NextResponse.json({ error: "Nama file baru wajib diisi." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await admin
      .from("files")
      .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }

    const originalExt = getFileExtension(existing.name);
    const hasExtension = Boolean(getFileExtension(rawNewName));
    const candidateName = hasExtension ? rawNewName : `${rawNewName}${originalExt}`;
    const safeNewName = sanitizeFileName(candidateName);

    if (getFileExtension(safeNewName) !== originalExt) {
      return NextResponse.json(
        { error: `Ekstensi file tidak dapat diubah. Pertahankan format ${originalExt.toUpperCase()}.` },
        { status: 400 }
      );
    }

    if (safeNewName === existing.name) {
      return NextResponse.json({
        message: "Nama file tidak berubah.",
        file: existing,
      });
    }

    const [bucketRes, folderRes] = await Promise.all([
      admin.from("buckets").select("id, name").eq("id", existing.bucket_id).single(),
      existing.folder_id
        ? admin.from("folders").select("id, path").eq("id", existing.folder_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (bucketRes.error || !bucketRes.data) {
      return NextResponse.json({ error: "Bucket induk file tidak ditemukan." }, { status: 404 });
    }

    const bucketName = bucketRes.data.name;
    const folderPath = folderRes.data?.path ?? "";
    const newStoragePath = folderPath ? `${folderPath}/${safeNewName}` : safeNewName;

    const { data: collision } = await admin
      .from("files")
      .select("id")
      .eq("bucket_id", existing.bucket_id)
      .eq("storage_path", newStoragePath)
      .maybeSingle();

    if (collision) {
      return NextResponse.json(
        { error: `File "${safeNewName}" sudah ada di folder ini.` },
        { status: 409 }
      );
    }

    const { error: moveErr } = await admin.storage
      .from(bucketName)
      .move(existing.storage_path, newStoragePath);

    if (moveErr) {
      return NextResponse.json(
        { error: `Gagal memindahkan objek di Supabase Storage: ${moveErr.message}` },
        { status: 500 }
      );
    }

    const { data: updated, error: updateErr } = await admin
      .from("files")
      .update({
        name: safeNewName,
        storage_path: newStoragePath,
      })
      .eq("id", existing.id)
      .select("id, bucket_id, folder_id, name, storage_path, mime_type, size, uploaded_at")
      .single();

    if (updateErr || !updated) {
      // Restore original storage path if metadata update fails.
      await admin.storage.from(bucketName).move(newStoragePath, existing.storage_path);
      return NextResponse.json(
        { error: updateErr?.message || "Gagal memperbarui nama file di database." },
        { status: 500 }
      );
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "rename_file",
      targetType: "file",
      targetName: `${bucketName}/${existing.storage_path} -> ${safeNewName}`,
    });

    return NextResponse.json({
      message: `File berhasil diubah nama menjadi "${safeNewName}".`,
      file: {
        ...updated,
        size: Number(updated.size || 0),
        bucket_name: bucketName,
        folder_path: folderPath || null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengubah nama file.";
    return NextResponse.json({ error: message }, { status: 400 });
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
    if (!isUuid(id)) {
      return NextResponse.json({ error: "ID file tidak valid." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await admin
      .from("files")
      .select("id, bucket_id, name, storage_path")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }

    const { data: bucket } = await admin
      .from("buckets")
      .select("name")
      .eq("id", existing.bucket_id)
      .maybeSingle();

    const bucketName = bucket?.name;
    if (bucketName) {
      const { error: storageErr } = await admin.storage
        .from(bucketName)
        .remove([existing.storage_path]);

      if (storageErr && !storageErr.message.toLowerCase().includes("not found")) {
        return NextResponse.json(
          { error: `Gagal menghapus objek di Supabase Storage: ${storageErr.message}` },
          { status: 500 }
        );
      }
    }

    const { error: deleteErr } = await admin.from("files").delete().eq("id", existing.id);
    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "delete_file",
      targetType: "file",
      targetName: `${bucketName ?? existing.bucket_id}/${existing.storage_path}`,
    });

    return NextResponse.json({
      message: `File "${existing.name}" berhasil dihapus.`,
      deleted: existing.storage_path,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghapus file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
