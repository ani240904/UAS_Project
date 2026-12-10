import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { SIGNED_URL_TTL_SECONDS } from "@/lib/constants";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) {
      return NextResponse.json({ error: "ID file tidak valid." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const inline = searchParams.get("inline") === "1";
    const mode = searchParams.get("mode") || "json";

    const admin = getSupabaseAdmin();
    const { data: file, error: fileErr } = await admin
      .from("files")
      .select("id, bucket_id, name, storage_path, mime_type, size")
      .eq("id", id)
      .maybeSingle();

    if (fileErr || !file) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }

    const { data: bucket, error: bucketErr } = await admin
      .from("buckets")
      .select("name")
      .eq("id", file.bucket_id)
      .single();

    if (bucketErr || !bucket) {
      return NextResponse.json({ error: "Bucket induk file tidak ditemukan." }, { status: 404 });
    }

    const { data: signed, error: signErr } = await admin.storage
      .from(bucket.name)
      .createSignedUrl(
        file.storage_path,
        SIGNED_URL_TTL_SECONDS,
        inline ? undefined : { download: file.name }
      );

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signErr?.message || "Gagal membuat tautan unduh aman." },
        { status: 500 }
      );
    }

    if (mode === "redirect") {
      return NextResponse.redirect(signed.signedUrl);
    }

    return NextResponse.json({
      url: signed.signedUrl,
      filename: file.name,
      mimeType: file.mime_type,
      size: Number(file.size || 0),
      expiresIn: SIGNED_URL_TTL_SECONDS,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memproses unduhan file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
