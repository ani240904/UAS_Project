# Product Requirements Document (PRD): ClyverVault

| Informasi | Keterangan |
|---|---|
| Nama produk | ClyverVault |
| Mahasiswa | Regfran Clyverth Riry (NIM: 241011701363) |
| Mata Kuliah | Cloud Computing (3 SKS) |
| Institusi | Universitas Pamulang, Fakultas Ilmu Komputer, Sistem Informasi S-1 |
| Dosen Pengampu | Subarkah Abdullah, S.Kom., M.Kom. |
| Tahun Akademik | 2026/2027 |
| Stack | Next.js 15, TypeScript, Tailwind CSS v4, Supabase Cloud, Vercel |
| Tema Visual | Dual Mode: Warm Ivory (Terang) & Soft Midnight Teal (Gelap) |

## 1. Tujuan dan Kriteria UAS
- **Pembuatan Bucket (15%)**: 5 bucket fisik private di Supabase Storage (`bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`) + buat dan hapus bucket kosong.
- **Struktur Folder (20%)**: 16 folder awal, navigasi folder bersarang multi-level, breadcrumb, buat folder/subfolder, dan hapus folder kosong.
- **Upload & Manajemen File (15%)**: 15 file simulasi valid (3 per bucket), unggah tombol & drag-and-drop via signed upload URL (batas 10 MB), pratinjau PDF/JPG, unduh aman, ubah nama, dan hapus dengan konfirmasi.
- **Pencarian (20%)**: Pencarian nama file real-time lintas seluruh bucket atau per bucket dengan highlight kata kunci dan filter tipe dokumen.
- **Deployment Publik (30%)**: Aktif publik di Vercel terhubung penuh dengan Supabase Cloud dan source code di GitHub.
