import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { isUuid } from "@/lib/validation";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "ID folder tidak valid." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: folder, error: folderErr } = await admin
      .from("folders")
      .select("id, bucket_id, name, path")
      .eq("id", id)
      .maybeSingle();

    if (folderErr || !folder) {
      return NextResponse.json({ error: "Folder tidak ditemukan." }, { status: 404 });
    }

    const [childFoldersRes, childFilesRes, bucketRes] = await Promise.all([
      admin.from("folders").select("id", { count: "exact", head: true }).eq("parent_id", folder.id),
      admin.from("files").select("id", { count: "exact", head: true }).eq("folder_id", folder.id),
      admin.from("buckets").select("name").eq("id", folder.bucket_id).maybeSingle(),
    ]);

    if ((childFoldersRes.count ?? 0) > 0 || (childFilesRes.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Folder tidak dapat dihapus karena masih memiliki file atau subfolder. Kosongkan isi folder terlebih dahulu.",
        },
        { status: 409 }
      );
    }

    const { error: deleteErr } = await admin.from("folders").delete().eq("id", folder.id);
    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    const bucketName = bucketRes.data?.name ?? folder.bucket_id;
    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "delete_folder",
      targetType: "folder",
      targetName: `${bucketName}/${folder.path}`,
    });

    return NextResponse.json({
      message: `Folder "${folder.name}" berhasil dihapus.`,
      deleted: folder.path,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghapus folder.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
