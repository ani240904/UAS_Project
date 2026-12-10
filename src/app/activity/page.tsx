"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, RotateCw, AlertCircle } from "lucide-react";
import { ACTION_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { ActivityLogRecord } from "@/types/storage";

export default function ActivityPage() {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [actionFilter, setActionFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (actionFilter !== "all") params.set("action", actionFilter);
      const res = await fetch(`/api/activity?${params.toString()}`, { cache: "no-store" });
      const data = (await res.json()) as { logs?: ActivityLogRecord[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal memuat riwayat aktivitas.");
      setLogs(data.logs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat riwayat aktivitas.");
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
            Riwayat Aktivitas Vault
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Catatan operasi nyata pada bucket, folder, dan dokumen dari tabel activity_logs PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="activity-action-filter" className="sr-only">Filter jenis aktivitas</label>
          <select
            id="activity-action-filter"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="all">Semua Aktivitas</option>
            <option value="create_bucket">Buat bucket</option>
            <option value="delete_bucket">Hapus bucket</option>
            <option value="create_folder">Buat folder</option>
            <option value="delete_folder">Hapus folder</option>
            <option value="upload_file">Unggah file</option>
            <option value="rename_file">Ubah nama file</option>
            <option value="delete_file">Hapus file</option>
            <option value="seed_data">Inisialisasi dataset</option>
          </select>

          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-secondary)]">
          Memuat catatan aktivitas...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[var(--danger-text)]/30 bg-[var(--danger-soft)] p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-[var(--danger-text)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--danger-text)]">{error}</p>
              <button
                type="button"
                onClick={() => void loadLogs()}
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--danger)] px-4 text-sm font-bold text-[#FFF1F2]"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            </div>
          </div>
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <Activity className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-[var(--text)]">
            Belum ada riwayat aktivitas tercatat
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Setiap aksi pembuatan bucket, folder, unggahan, ubah nama, atau penghapusan oleh administrator muncul di sini.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <ul className="divide-y divide-[var(--border)]">
            {logs.map((log) => {
              const isDestructive = log.action.startsWith("delete_");
              const badgeClass = isDestructive
                ? "bg-[var(--danger-soft)] text-[var(--danger-text)]"
                : "bg-[var(--primary-soft)] text-[var(--primary-hover)]";
              return (
                <li
                  key={log.id}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
                        {ACTION_LABELS[log.action] ?? log.action}
                      </span>
                      <span className="font-mono-code rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                        {log.target_type}
                      </span>
                    </div>
                    <p className="font-mono-code break-all text-sm font-semibold text-[var(--text)]">
                      {log.target_name}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Pelaku: {log.actor_email || "Sistem Seeder"}
                    </p>
                  </div>
                  <p className="tabular-nums shrink-0 text-xs font-medium text-[var(--text-muted)]">
                    {formatDateTime(log.created_at)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
