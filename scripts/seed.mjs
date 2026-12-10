import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import {
  createValidDocxBuffer,
  createValidJpgBuffer,
  createValidPdfBuffer,
  createValidXlsxBuffer,
} from "./fileGenerators.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(PROJECT_ROOT, ".env.local"));
loadEnvFile(path.join(PROJECT_ROOT, ".env"));

const BUCKET_BLUEPRINT = [
  {
    name: "bucket-akademik",
    description: "Penyimpanan data mahasiswa, nilai, KRS, dan transkrip akademik.",
    folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
    files: [
      {
        folder: "Data_Mahasiswa",
        name: "Data_Mahasiswa.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        build: () =>
          createValidXlsxBuffer("Data Mahasiswa", [
            ["NIM Simulasi", "Nama Simulasi", "Program Studi", "Semester", "Status"],
            ["2026050001", "Mahasiswa Simulasi 01", "Sistem Informasi S-1", 5, "Aktif"],
            ["2026050002", "Mahasiswa Simulasi 02", "Sistem Informasi S-1", 5, "Aktif"],
            ["2026050003", "Mahasiswa Simulasi 03", "Sistem Informasi S-1", 5, "Aktif"],
            ["2026050004", "Mahasiswa Simulasi 04", "Sistem Informasi S-1", 5, "Aktif"],
          ]),
      },
      {
        folder: "Data_Nilai",
        name: "Rekap_Nilai.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        build: () =>
          createValidXlsxBuffer("Rekap Nilai", [
            ["Kode MK", "Mata Kuliah", "Peserta Simulasi", "Rata-rata", "Status"],
            ["SI501", "Cloud Computing", 36, 86, "Terverifikasi"],
            ["SI502", "Basis Data Lanjut", 36, 84, "Terverifikasi"],
            ["SI503", "Pemrograman Web", 36, 88, "Terverifikasi"],
          ]),
      },
      {
        folder: "Kartu_Rencana_Studi",
        name: "KRS_Mahasiswa.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Kartu Rencana Studi (Simulasi)", [
            "Tahun Akademik : 2026/2027 (Semester Gasal)",
            "Program Studi  : Sistem Informasi S-1",
            "Identitas      : Mahasiswa Simulasi 01 (NIM 2026050001)",
            "1. SI501 Cloud Computing (3 SKS)",
            "2. SI502 Basis Data Lanjut (3 SKS)",
            "3. SI503 Pemrograman Web (3 SKS)",
            "Catatan: Dokumen simulasi untuk pengujian ClyverVault.",
          ]),
      },
    ],
  },
  {
    name: "bucket-dosen",
    description: "Penyimpanan data dosen, RPS, dan materi pengajaran.",
    folders: ["Data_Dosen", "RPS", "Materi_Pengajaran"],
    files: [
      {
        folder: "Data_Dosen",
        name: "Data_Dosen.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        build: () =>
          createValidXlsxBuffer("Data Dosen", [
            ["Kode Dosen", "Nama Simulasi", "Bidang Keahlian", "Status"],
            ["DS-001", "Dosen Simulasi A", "Cloud Computing", "Aktif"],
            ["DS-002", "Dosen Simulasi B", "Arsitektur Sistem", "Aktif"],
            ["DS-003", "Dosen Simulasi C", "Basis Data Terdistribusi", "Aktif"],
          ]),
      },
      {
        folder: "RPS",
        name: "RPS_Cloud_Computing.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Rencana Pembelajaran Semester: Cloud Computing", [
            "Institusi      : Universitas Pamulang (Simulasi RPS)",
            "Bobot SKS      : 3 SKS",
            "Minggu 1-4     : Konsep Cloud, Virtualisasi, dan Model Layanan",
            "Minggu 5-8     : Object Storage, Bucket Policy, dan Keamanan Akses",
            "Minggu 9-14    : Deployment Aplikasi Cloud, CI/CD, dan Monitoring",
            "Evaluasi Akhir : Proyek Implementasi Bucket Storage Publik",
          ]),
      },
      {
        folder: "Materi_Pengajaran",
        name: "Materi_Pengajaran.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        build: () =>
          createValidDocxBuffer("Panduan Materi Pengajaran Cloud Computing", [
            "Dokumen simulasi bahan ajar untuk praktikum manajemen object storage.",
            "Topik 1: Pemisahan object storage (Supabase Storage) dan metadata relasional (PostgreSQL).",
            "Topik 2: Keamanan akses menggunakan bucket private dan signed URL berumur pendek.",
            "Topik 3: Pengujian unggah, pratinjau, pencarian lintas bucket, dan deployment Vercel.",
          ]),
      },
    ],
  },
  {
    name: "bucket-materi",
    description: "Penyimpanan modul perkuliahan, presentasi, dan tugas kuliah.",
    folders: ["Modul_Perkuliahan", "Presentasi", "Tugas_Kuliah"],
    files: [
      {
        folder: "Modul_Perkuliahan",
        name: "Modul_Cloud_Computing.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Modul 01: Arsitektur Cloud & Object Storage", [
            "Ringkasan Materi:",
            "1. Object storage menyimpan file sebagai objek di dalam bucket terisolasi.",
            "2. Metadata disimpan terpisah di PostgreSQL untuk pencarian cepat dan audit.",
            "3. Signed upload URL memungkinkan browser mengunggah langsung tanpa membebani server.",
            "Dokumen simulasi tanpa data pribadi nyata.",
          ]),
      },
      {
        folder: "Presentasi",
        name: "Materi_Virtualisasi.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Ringkasan Presentasi: Virtualisasi & Container", [
            "Slide 1: Hypervisor Tipe 1 vs Tipe 2",
            "Slide 2: Isolasi Proses pada Container vs Virtual Machine",
            "Slide 3: Serverless Functions pada Cloud Platform Modern",
            "Slide 4: Studi Kasus Arsitektur ClyverVault",
          ]),
      },
      {
        folder: "Tugas_Kuliah",
        name: "Tugas_Cloud_Computing.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        build: () =>
          createValidDocxBuffer("Lembar Tugas Praktikum Cloud Computing", [
            "Instruksi Simulasi:",
            "1. Buat lima bucket akademik pada layanan object storage cloud.",
            "2. Susun struktur folder sesuai kebutuhan tiap unit akademik.",
            "3. Uji unggah dokumen PDF, DOCX, XLSX, dan JPG serta pencarian lintas bucket.",
          ]),
      },
    ],
  },
  {
    name: "bucket-administrasi",
    description: "Penyimpanan surat masuk, surat keluar, dan rekap dokumen administrasi.",
    folders: ["Surat_Masuk", "Surat_Keluar", "Dokumen_Administrasi"],
    files: [
      {
        folder: "Surat_Masuk",
        name: "Surat_Masuk.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Dokumen Simulasi: Surat Masuk Akademik", [
            "Nomor Surat    : 012/SIM-AKD/2026",
            "Perihal        : Pemberitahuan Jadwal Evaluasi Proyek Cloud Computing",
            "Tujuan         : Unit Pengelola Sistem Informasi (Simulasi)",
            "Status         : Tercatat dan diarsipkan di bucket-administrasi.",
          ]),
      },
      {
        folder: "Surat_Keluar",
        name: "Surat_Keluar.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        build: () =>
          createValidDocxBuffer("Dokumen Simulasi: Surat Keluar Pengumuman Praktikum", [
            "Nomor Surat: 025/SIM-OUT/2026",
            "Isi ringkas: Konfirmasi kesiapan lingkungan praktikum cloud dan pedoman unggah dokumen.",
            "Dokumen ini merupakan berkas simulasi untuk verifikasi unduh DOCX.",
          ]),
      },
      {
        folder: "Dokumen_Administrasi",
        name: "Rekap_Administrasi.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        build: () =>
          createValidXlsxBuffer("Rekap Administrasi", [
            ["Kode Dokumen", "Kategori", "Periode", "Jumlah Berkas"],
            ["ADM-01", "Surat Masuk", "2026/2027", 12],
            ["ADM-02", "Surat Keluar", "2026/2027", 9],
            ["ADM-03", "Berita Acara", "2026/2027", 6],
          ]),
      },
    ],
  },
  {
    name: "bucket-arsip",
    description: "Penyimpanan arsip mahasiswa, arsip dosen, dan dokumentasi tahunan.",
    folders: ["Arsip_Mahasiswa", "Arsip_Dosen", "Arsip_Tahunan"],
    files: [
      {
        folder: "Arsip_Mahasiswa",
        name: "Arsip_Mahasiswa.pdf",
        mimeType: "application/pdf",
        build: () =>
          createValidPdfBuffer("Arsip Akademik Mahasiswa (Simulasi)", [
            "Periode Arsip  : Tahun Akademik 2026/2027",
            "Cakupan        : Rekap registrasi dan kehadiran simulasi",
            "Retensi        : Penyimpanan arsip digital jangka panjang pada bucket-arsip.",
          ]),
      },
      {
        folder: "Arsip_Dosen",
        name: "Arsip_Dosen.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        build: () =>
          createValidDocxBuffer("Arsip Evaluasi Pengajaran Dosen (Simulasi)", [
            "Ringkasan arsip kegiatan pengajaran dan evaluasi semester.",
            "Seluruh entri bersifat simulasi dan bebas dari data pribadi nyata.",
          ]),
      },
      {
        folder: "Arsip_Tahunan",
        name: "Dokumentasi_Akademik.jpg",
        mimeType: "image/jpeg",
        build: () => createValidJpgBuffer(480, 272),
      },
    ],
  },
];

function exportLocalSampleDataset() {
  const sampleRoot = path.join(PROJECT_ROOT, "sample-dataset");
  let count = 0;
  for (const bucket of BUCKET_BLUEPRINT) {
    for (const folder of bucket.folders) {
      fs.mkdirSync(path.join(sampleRoot, bucket.name, folder), { recursive: true });
    }
    for (const file of bucket.files) {
      const target = path.join(sampleRoot, bucket.name, file.folder, file.name);
      const buf = file.build();
      fs.writeFileSync(target, buf);
      count += 1;
    }
  }
  console.log(`Dataset simulasi lokal berhasil dibuat: ${count} file di ${sampleRoot}`);
}

async function seedSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminEmail = process.env.ADMIN_EMAIL || "admin@clyvervault.unpam.ac.id";
  const adminPassword = process.env.ADMIN_PASSWORD || "";

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local sebelum menjalankan seed Supabase."
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let adminUserId = null;
  if (adminPassword) {
    const { data: usersList } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existingAdmin = usersList?.users?.find(
      (u) => u.email?.toLowerCase() === adminEmail.toLowerCase()
    );

    if (existingAdmin) {
      adminUserId = existingAdmin.id;
      console.log(`Akun administrator sudah tersedia: ${adminEmail}`);
    } else {
      const { data: createdUser, error: userErr } = await supabase.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
      });
      if (userErr) {
        throw new Error(`Gagal membuat akun administrator: ${userErr.message}`);
      }
      adminUserId = createdUser.user?.id ?? null;
      console.log(`Akun administrator baru dibuat: ${adminEmail}`);
    }
  }

  let totalBuckets = 0;
  let totalFolders = 0;
  let totalFiles = 0;

  for (const bucketSpec of BUCKET_BLUEPRINT) {
    const { error: storageBucketErr } = await supabase.storage.createBucket(bucketSpec.name, {
      public: false,
      fileSizeLimit: 10 * 1024 * 1024,
      allowedMimeTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "image/jpeg",
      ],
    });

    if (storageBucketErr && !storageBucketErr.message.toLowerCase().includes("already exists")) {
      throw new Error(
        `Gagal membuat bucket fisik "${bucketSpec.name}": ${storageBucketErr.message}`
      );
    }

    const { data: bucketRow, error: bucketDbErr } = await supabase
      .from("buckets")
      .upsert(
        { name: bucketSpec.name, description: bucketSpec.description },
        { onConflict: "name" }
      )
      .select("id, name")
      .single();

    if (bucketDbErr || !bucketRow) {
      throw new Error(
        `Gagal menyimpan metadata bucket "${bucketSpec.name}": ${bucketDbErr?.message}`
      );
    }
    totalBuckets += 1;

    const folderIdMap = new Map();
    for (const folderName of bucketSpec.folders) {
      const { data: folderRow, error: folderErr } = await supabase
        .from("folders")
        .upsert(
          {
            bucket_id: bucketRow.id,
            parent_id: null,
            name: folderName,
            path: folderName,
          },
          { onConflict: "bucket_id,path" }
        )
        .select("id, path")
        .single();

      if (folderErr || !folderRow) {
        throw new Error(
          `Gagal membuat folder "${bucketSpec.name}/${folderName}": ${folderErr?.message}`
        );
      }
      folderIdMap.set(folderName, folderRow.id);
      totalFolders += 1;
    }

    for (const fileSpec of bucketSpec.files) {
      const folderId = folderIdMap.get(fileSpec.folder);
      const storagePath = `${fileSpec.folder}/${fileSpec.name}`;
      const buffer = fileSpec.build();

      const { error: uploadErr } = await supabase.storage
        .from(bucketSpec.name)
        .upload(storagePath, buffer, {
          contentType: fileSpec.mimeType,
          upsert: true,
        });

      if (uploadErr) {
        throw new Error(
          `Gagal mengunggah "${bucketSpec.name}/${storagePath}": ${uploadErr.message}`
        );
      }

      const { error: fileDbErr } = await supabase.from("files").upsert(
        {
          bucket_id: bucketRow.id,
          folder_id: folderId,
          name: fileSpec.name,
          storage_path: storagePath,
          mime_type: fileSpec.mimeType,
          size: buffer.length,
        },
        { onConflict: "bucket_id,storage_path" }
      );

      if (fileDbErr) {
        throw new Error(
          `Gagal menyimpan metadata file "${bucketSpec.name}/${storagePath}": ${fileDbErr.message}`
        );
      }
      totalFiles += 1;
    }
  }

  await supabase.from("activity_logs").insert({
    user_id: adminUserId,
    actor_email: adminPassword ? adminEmail : "Sistem Seeder",
    action: "seed_data",
    target_type: "system",
    target_name: `${totalBuckets} bucket, ${totalFolders} folder, ${totalFiles} file simulasi`,
  });

  console.log(
    `Seeding Supabase selesai: ${totalBuckets} bucket fisik, ${totalFolders} folder, ${totalFiles} file valid.`
  );
}

const localOnly = process.argv.includes("--local-only");
exportLocalSampleDataset();

if (!localOnly) {
  seedSupabase().catch((err) => {
    console.error("Error seeding Supabase:", err.message);
    process.exit(1);
  });
}
