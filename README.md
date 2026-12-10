# ClyverVault: Penyimpanan Cloud Akademik Dual-Mode

Proyek UAS Cloud Computing Program Studi Sistem Informasi S-1, Universitas Pamulang (Tahun Akademik 2026/2027).  
Disusun oleh **Regfran Clyverth Riry (NIM: 241011701363)**, Dosen Pengampu **Subarkah Abdullah, S.Kom., M.Kom.**

## Fitur Utama
- **Dual Mode Nyaman di Mata**: Pilihan tema **Warm Ivory** (terang hangat anti-silau) dan **Soft Midnight Teal** (gelap lembut anti-lelah mata) yang seluruh 26 pasangan warnanya lulus WCAG AA.
- **Dashboard Vault Asimetris (`/`)**: Ringkasan kapasitas aktual, bilah distribusi format dokumen bersegmen (PDF, DOCX, XLSX, JPG), rak 5 bucket fisik, dokumen terbaru, dan feed aktivitas langsung dari PostgreSQL.
- **Manajemen Bucket & Folder Bersarang (`/buckets`, `/buckets/[id]`, `/buckets/[id]/[...path]`)**: Buat dan hapus bucket/folder kosong dengan proteksi integritas `ON DELETE RESTRICT` dan dialog konfirmasi.
- **Unggah Direct Signed URL & Pratinjau Aman**: Mendukung tombol pilih file dan drag-and-drop (PDF, DOCX, XLSX, JPG hingga 10 MB), verifikasi fisik objek, pratinjau PDF/JPG via signed URL 120 detik, unduh, serta ubah nama file tersinkron.
- **Pencarian Lintas Bucket (`/search`), Semua File (`/files`), & Aktivitas (`/activity`)**: Highlight kata kunci, filter format/bucket, pengurutan, toggle List/Grid, dan audit log nyata.
- **Autentikasi Administrator (`/login`)**: Supabase Auth cookie HttpOnly; publik mendapat akses baca aman, sementara mutasi data dilindungi autentikasi `401` dan RLS PostgreSQL.

## Menjalankan Secara Lokal
1. Instal dependensi: `npm install`
2. Salin `.env.example` menjadi `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
3. Jalankan `supabase/schema.sql` di **SQL Editor** Supabase.
4. Jalankan seeding dataset awal (5 bucket fisik, 16 folder, 15 file valid, akun admin): `npm run seed`
5. Jalankan aplikasi: `npm run dev` dan buka `http://localhost:3000`.
