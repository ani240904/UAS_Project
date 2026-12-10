import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findBucketByIdOrName } from "@/lib/bucketLookup";
import { requireAdmin } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { isUuid, normalizeFolderPath, validateFolderName } from "@/lib/validation";
import type { FolderRecord, FolderSummary } from "@/types/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bucketParam = searchParams.get("bucketId") || searchParams.get("bucket") || "";
    const parentIdParam = searchParams.get("parentId");
    const pathParam = searchParams.get("path");

    const admin = getSupabaseAdmin();

    let resolvedBucketId: string | null = null;
    if (bucketParam) {
      const bucket = await findBucketByIdOrName(bucketParam);
      if (!bucket) {
        return NextResponse.json({ error: "Bucket tidak ditemukan." }, { status: 404 });
      }
      resolvedBucketId = bucket.id;
    }

    let foldersQuery = admin
      .from("folders")
      .select("id, bucket_id, parent_id, name, path, created_at")
      .order("name", { ascending: true });

    if (resolvedBucketId) {
      foldersQuery = foldersQuery.eq("bucket_id", resolvedBucketId);
    }

    const { data: allFoldersRaw, error: foldersError } = await foldersQuery;
    if (foldersError) throw new Error(foldersError.message);

    const allFolders = (allFoldersRaw ?? []) as FolderRecord[];

    let filesQuery = admin.from("files").select("id, bucket_id, folder_id, size");
    if (resolvedBucketId) {
      filesQuery = filesQuery.eq("bucket_id", resolvedBucketId);
    }
    const { data: allFilesRaw, error: filesError } = await filesQuery;
    if (filesError) throw new Error(filesError.message);
    const allFiles = allFilesRaw ?? [];

    let currentFolder: FolderRecord | null = null;
    if (pathParam && resolvedBucketId) {
      const normalized = normalizeFolderPath(pathParam);
      if (normalized) {
        currentFolder = allFolders.find((f) => f.path === normalized) ?? null;
        if (!currentFolder) {
          return NextResponse.json({ error: "Folder tidak ditemukan." }, { status: 404 });
        }
      }
    }

    let targetParentId: string | null | undefined = undefined;
    if (currentFolder) {
      targetParentId = currentFolder.id;
    } else if (parentIdParam === "root") {
      targetParentId = null;
    } else if (parentIdParam && isUuid(parentIdParam)) {
      targetParentId = parentIdParam;
    }

    const visibleFolders =
      targetParentId === undefined
        ? allFolders
        : allFolders.filter((f) => f.parent_id === targetParentId);

    const folderById = new Map(allFolders.map((f) => [f.id, f]));

    const summaries: FolderSummary[] = visibleFolders.map((folder) => {
      const prefix = `${folder.path}/`;
      const descendantFolderIds = new Set<string>([folder.id]);
      let subfolderCount = 0;

      for (const candidate of allFolders) {
        if (candidate.bucket_id === folder.bucket_id && candidate.path.startsWith(prefix)) {
          descendantFolderIds.add(candidate.id);
          if (candidate.parent_id === folder.id) {
            subfolderCount += 1;
          }
        }
      }

      let fileCount = 0;
      let totalBytes = 0;
      for (const file of allFiles) {
        if (file.folder_id && descendantFolderIds.has(file.folder_id)) {
          fileCount += 1;
          totalBytes += Number(file.size || 0);
        }
      }

      return {
        ...folder,
        fileCount,
        subfolderCount,
        totalBytes,
      };
    });

    const breadcrumbs: FolderRecord[] = [];
    let cursor = currentFolder;
    while (cursor) {
      breadcrumbs.unshift(cursor);
      cursor = cursor.parent_id ? folderById.get(cursor.parent_id) ?? null : null;
    }

    return NextResponse.json({
      folders: summaries,
      currentFolder,
      breadcrumbs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat daftar folder.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const bucketParam = typeof body?.bucketId === "string" ? body.bucketId : "";
    const parentIdRaw = typeof body?.parentId === "string" && body.parentId.trim() ? body.parentId.trim() : null;
    const name = validateFolderName(body?.name);

    const bucket = await findBucketByIdOrName(bucketParam);
    if (!bucket) {
      return NextResponse.json({ error: "Bucket tujuan tidak ditemukan." }, { status: 404 });
    }

    const admin = getSupabaseAdmin();

    let parentPath = "";
    let parentId: string | null = null;
    if (parentIdRaw) {
      if (!isUuid(parentIdRaw)) {
        return NextResponse.json({ error: "ID folder induk tidak valid." }, { status: 400 });
      }
      const { data: parentFolder, error: parentErr } = await admin
        .from("folders")
        .select("id, bucket_id, path")
        .eq("id", parentIdRaw)
        .maybeSingle();

      if (parentErr || !parentFolder || parentFolder.bucket_id !== bucket.id) {
        return NextResponse.json(
          { error: "Folder induk tidak ditemukan pada bucket ini." },
          { status: 404 }
        );
      }
      parentId = parentFolder.id;
      parentPath = parentFolder.path;
    }

    const fullPath = parentPath ? `${parentPath}/${name}` : name;

    const { data: duplicate } = await admin
      .from("folders")
      .select("id")
      .eq("bucket_id", bucket.id)
      .eq("path", fullPath)
      .maybeSingle();

    if (duplicate) {
      return NextResponse.json(
        { error: `Folder "${name}" sudah ada di lokasi ini.` },
        { status: 409 }
      );
    }

    const { data: created, error: insertError } = await admin
      .from("folders")
      .insert({
        bucket_id: bucket.id,
        parent_id: parentId,
        name,
        path: fullPath,
      })
      .select("id, bucket_id, parent_id, name, path, created_at")
      .single();

    if (insertError || !created) {
      return NextResponse.json(
        { error: insertError?.message || "Gagal membuat folder." },
        { status: 500 }
      );
    }

    await recordActivity({
      userId: user.id,
      actorEmail: user.email,
      action: "create_folder",
      targetType: "folder",
      targetName: `${bucket.name}/${fullPath}`,
    });

    return NextResponse.json(
      {
        message: `Folder "${name}" berhasil dibuat.`,
        folder: {
          ...created,
          fileCount: 0,
          subfolderCount: 0,
          totalBytes: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat folder.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
