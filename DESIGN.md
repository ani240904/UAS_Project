# DESIGN.md: Pedoman Desain ClyverVault

## 1. Design Read dan Dials
Reading this as: Aplikasi vault penyimpanan cloud akademik premium untuk Universitas Pamulang (Regfran Clyverth Riry, NIM 241011701363), dalam bahasa visual Nordic-editorial terang hangat dan midnight slate-teal rendah silau dengan Dual Mode, dial ENERGY 2 / RHYTHM 3 / MOTION 1.

- **ENERGY 2 (Balanced)**: Tenang namun tegas, mengedepankan kenyamanan baca jangka panjang tanpa efek neon atau gradien ramai.
- **RHYTHM 3 (Asymmetric, mixed compositions)**: Komposisi bervariasi sengaja antarbagian, yaitu panel hero asimetris (ringkasan kapasitas + bilah distribusi format bersegmen), rak bucket horizontal berjenjang, lalu tata letak 2 kolom bawah (Dokumen Terbaru di kiri dan Aktivitas Terkini di kanan).
- **MOTION 1 (Hover states and crisp transitions only)**: Transisi halus `150ms` pada pergantian tema, hover, focus, drawer mobile, dan modal; nol animasi berulang/pulse, serta menghormati `prefers-reduced-motion: reduce`.

## 2. Identitas visual dan alasan setiap keputusan (R-31)
- **Palet Dual Mode anti-lelah mata**: Mode Terang memakai **Warm Ivory** (`#F6F4EF`) dengan permukaan putih bersih (`#FFFFFF`) dan aksen **Deep Spruce Teal** (`#0F766E`) untuk mengurangi silau cahaya biru dibanding abu-abu dingin. Mode Gelap memakai **Soft Midnight Slate** (`#0F1417`, bukan hitam pekat `#000`) dengan permukaan `#161E22` dan aksen **Mint Teal** (`#2DD4BF`) berteks gelap `#082220` agar nyaman digunakan di ruangan redup.
- **Tipografi**: `Manrope` dipilih karena karakter geometris lembut yang rapi untuk antarmuka berbahasa Indonesia, dipadukan `Source Code Pro` pada ukuran kecil (`12px`) khusus untuk slug bucket, path folder, dan angka byte tabular.
- **Ikon**: `lucide-react` digunakan terbatas pada konsep penyimpanan nyata (vault, folder, format berkas, unggah, unduh, pratinjau, cari, ganti tema) dengan `aria-hidden="true"`.
- **Motif identitas**: Bilah komposisi format bersegmen (PDF crimson, DOCX biru, XLSX hijau, JPG amber) serta aksen lekuk border tipis bernuansa kertas hangat / slate lembut.
- **Radius dan elevasi**: Radius `14px` untuk panel utama dan dialog, `10px` untuk tombol/input, `6px` untuk lencana format; elevasi mengandalkan garis tepi tipis dan bayangan halus khusus pada modal/drawer.
- **Tema Dual Mode terverifikasi (R-21 & R-34)**: Tombol ganti tema (`Terang` / `Gelap`) tersimpan di `localStorage`, mengikuti `prefers-color-scheme` saat kunjungan pertama, dilengkapi skrip inisialisasi sebelum hidrasi agar bebas kedipan tema, dan seluruh 26 pasangan warna (13 terang + 13 gelap) lulus WCAG AA.
- **Aset visual (R-23)**: Monogram geometris kubah/lapisan ClyverVault + wordmark teks dan inisial email administrator; nol foto stok atau avatar fiktif.

## 3. Verifikasi kontras WCAG AA (26/26 PASS, 0 FAIL)
Seluruh pasangan teks dan latar pada kedua mode telah diverifikasi menggunakan `contrast-check.py`:
- **Mode Terang**: `#16211F` on `#F6F4EF` (`15.03:1`), `#FFFFFF` on `#0F766E` (`5.47:1`), `#115E59` on `#E6F4F1` (`6.71:1`), `#FFFFFF` on `#BE123C` (`6.29:1`), `#9F1239` on `#FFF1F2` (`7.30:1`), `#15803D` on `#ECFDF3` (`4.76:1`).
- **Mode Gelap**: `#EEF3F2` on `#0F1417` (`16.54:1`), `#B3C2C0` on `#161E22` (`9.17:1`), `#082220` on `#2DD4BF` (`8.95:1`), `#2DD4BF` on `#161E22` (`9.08:1`), `#5EEAD4` on `#133434` (`9.05:1`), `#FDA4AF` on `#35141C` (`8.76:1`), `#4ADE80` on `#112D1E` (`8.50:1`).
