"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HardDrive, Plus, Trash2, FolderOpen, RotateCw, AlertCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ConfirmDeleteModal, CreateBucketModal } from "@/components/ActionModals";
import { formatBucketLabel, formatBytes, formatDateTime } from "@/lib/format";
import type { BucketSummary } from "@/types/storage";

export default function BucketsPage() {
  const { auth, refreshBuckets, notify } = useApp();
  const [buckets, setBuckets] = useState<BucketSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteBucket, setDeleteBucket] = useState<BucketSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBuckets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/buckets", { cache: "no-store" });
      const data = (await res.json()) as { buckets?: BucketSummary[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal memuat daftar bucket.");
      setBuckets(data.buckets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar bucket.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBuckets();
  }, [loadBuckets]);

  const handleConfirmDelete = async () => {
    if (!deleteBucket) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/buckets/${deleteBucket.id}`, { method: "DELETE" });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal menghapus bucket.");
      notify("success", data.message || `Bucket "${deleteBucket.name}" berhasil dihapus.`);
      setDeleteBucket(null);
      await loadBuckets();
      await refreshBuckets();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Gagal menghapus bucket.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
            Daftar Bucket Vault
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Setiap bucket tersinkron langsung dengan bucket fisik private di Supabase Storage.
          </p>
        </div>
        {auth.authenticated ? (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Buat Bucket</span>
          </button>
        ) : (
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
          >
            Masuk Admin untuk Kelola
          </Link>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Memuat daftar bucket">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-[var(--surface)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[var(--danger-text)]/30 bg-[var(--danger-soft)] p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-[var(--danger-text)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--danger-text)]">{error}</p>
              <button
                type="button"
                onClick={() => void loadBuckets()}
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--danger)] px-4 text-sm font-bold text-[#FFF1F2]"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            </div>
          </div>
        </div>
      ) : buckets.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <p className="text-base font-bold text-[var(--text)]">Belum ada bucket tersedia</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tambahkan bucket baru atau jalankan skrip seed dataset awal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {buckets.map((bucket) => (
            <article
              key={bucket.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <HardDrive className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono-code tabular-nums rounded-md bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    {formatBytes(bucket.totalBytes)}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold text-[var(--text)]">
                  {formatBucketLabel(bucket.name)}
                </h2>
                <p className="font-mono-code text-xs text-[var(--text-muted)]">{bucket.name}</p>
                {bucket.description && (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {bucket.description}
                  </p>
                )}
              </div>

              <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-3">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="tabular-nums">
                    {bucket.folderCount} folder · {bucket.fileCount} file
                  </span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {formatDateTime(bucket.created_at)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/buckets/${encodeURIComponent(bucket.name)}`}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
                  >
                    <FolderOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Buka Bucket</span>
                  </Link>
                  {auth.authenticated && (
                    <button
                      type="button"
                      onClick={() => setDeleteBucket(bucket)}
                      aria-label={`Hapus bucket ${bucket.name}`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--danger-text)]/35 bg-[var(--danger-soft)] text-[var(--danger-text)] hover:opacity-85"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <CreateBucketModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => {
          notify("success", "Bucket baru berhasil dibuat.");
          await loadBuckets();
          await refreshBuckets();
        }}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteBucket)}
        loading={deleting}
        title="Konfirmasi Hapus Bucket"
        message={`Bucket "${deleteBucket?.name ?? ""}" akan dihapus permanen dari Supabase Storage dan database. Penghapusan akan ditolak jika masih berisi folder atau file.`}
        onClose={() => setDeleteBucket(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
