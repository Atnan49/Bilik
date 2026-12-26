# Bilik

**Photobooth 4R langsung di browser (`bilik.atnan.my.id`).**

Bilik mengubah browser iPhone, Android, tablet, atau desktop menjadi photobox retro-modern bergaya cetak 4R Indonesia tanpa backend, tanpa akun, dan tanpa mengunggah foto ke server mana pun. Seluruh pengolahan foto, filter piksel, bingkai, stiker, hingga ekspor PNG 300 DPI berjalan 100% lokal di perangkat pengguna.

## Fitur Utama

- **6 Format Layout Cetak (300 DPI):**
  - `Double Strip 4R (8 Foto)` (`1200 x 1800 px`, 8 pose unik dengan pita judul di tengah)
  - `Double Strip 4 Kembar` (`1200 x 1800 px`, 4 pose diduplikat kiri-kanan untuk dipotong dua)
  - `Single Strip 4-Cut` (`600 x 1800 px`, 4 pose klasik)
  - `Single Strip 3-Cut` (`600 x 1800 px`, 3 pose lebih tinggi)
  - `Grid 2x2 Kartu 4R` (`1200 x 1800 px`, 4 foto besar gaya kartu pos)
  - `Grid 2x3 Kartu 4R` (`1200 x 1800 px`, 6 pose rapi dalam satu lembar 4R)
- **Kamera Langsung & Unggah Galeri (Bisa Dicampur):**
  - Hitung mundur (`3 dtk`, `5 dtk`, `Langsung`), sesi foto otomatis dengan jeda pose minimal `1.5 dtk` dan opsi batal (`Batalkan Sesi` / `Esc`), kamera otomatis menyala ulang saat kembali ke tab, mirror WYSIWYG (otomatis nonaktif saat kamera belakang), screen flash, serta kontrol `Ulangi`, `Ganti`, `Tukar` urutan slot, dan `Hapus` per slot.
  - Unggah banyak foto sekaligus (drag-and-drop atau pemilih galeri) dengan validasi format gambar & batas `20 MB` per file.
- **16 Template Bingkai Kreatif + Atur Posisi Crop + Pratinjau Geser Kanan-Kiri:**
  - `Love Letter` (amplop airmail, segel lilin & prangko), `Berry Coquette` (renda mutiara, pita satin & ceri), `Doodle Diary` (coretan spidol, washi tape & klip), `Y2K Chrome Pop` (foil holo & kupu krom), `Kodak 35mm` (grain analog & halation), `Sweet Bakery` (kafe karamel & tiket), `Kiss & Cherries` (cap lipstik & prangko), `Pop-Art Zine` (halftone & burst komik), `Pressed Garden` (bunga kering botani), `Vogue Editorial` (sampul majalah mode), `Pixel OS 98` (jendela 3D & pixel art), `Tokyo Ticket` (tiket sobek & barcode), `Disco Fever` (bola disko faset & bokeh), `Denim Patch` (twill indigo & patch bordir), `Retro Diner` (catur 50an & marquee neon), dan `Celestial Tarot` (lengkung emas & fase bulan).
  - Pengguna dapat langsung **menggeser kanan/kiri pada pratinjau hasil foto** dengan sentuh jari di HP maupun gestur dua jari di trackpad laptop (dengan bingkai sebelum/sesudah ikut mengintip, tanpa tombol panah) maupun melompat cepat lewat daftar tema, lengkap dengan sakelar garis bantu potong (`x = 600`), judul pita yang dapat diedit, sakelar cap tanggal (`DD.MM.YY`), serta tab `Posisi` untuk menggeser crop tiap foto (anti kepala terpotong) dan menukar urutan slot.
- **4 Filter Foto Berbasis Piksel (`ImageData`):**
  - `Original`, `Flash Photobox` (default), `Film Hangat`, dan `Hitam Putih`, konsisten di Safari iOS, Safari macOS, Chrome, dan Firefox tanpa bergantung pada `ctx.filter`.
- **60 Stiker Emoji Terkurasi & Input Emoji Keyboard:**
  - 5 kategori emoji (`Populer`, `Lucu`, `Gaya`, `Cinta`, `Pesta`) dengan 12 pilihan per kategori, ditambah input emoji/teks singkat langsung dari keyboard HP atau laptop.
  - Mendukung geser sentuh/tetikus (`Pointer Events`), ubah ukuran, putar, duplikat, hapus, geser halus dengan tombol panah keyboard, serta opsi `Duplikat stiker ke 2 strip` pada layout `Double Strip 4 Kembar`.
- **Kompatibel Apple WebKit / iOS Safari & Installable PWA (Offline Ready):**
  - `<video playsinline muted autoplay>`, tata letak `100dvh` + `env(safe-area-inset-bottom)`, ekspor PNG atau JPG 300 DPI (termasuk unduh **1 Strip Tunggal 600 x 1800** dari Double Strip), `navigator.share({ files })` untuk simpan langsung ke iPhone Photos (dengan fallback salin ke clipboard di desktop), Service Worker offline cache, dan pembersihan memori `ImageBitmap.close()` / `URL.revokeObjectURL()`.

## Arsitektur & Stack

- **Runtime Dependencies:** `0` (nol dependensi runtime, bundle gzip ~31 kB)
- **Tooling:** Vite 6, TypeScript 5 (`strict: true`), Vitest 3 + jsdom, GitHub Actions CI
- **Hosting:** Static build (`dist/`) siap deploy di Vercel

| File | Tanggung Jawab |
| --- | --- |
| `src/types.ts` | Definisi tipe domain bersama (`LayoutSpec`, `TemplateSpec`, `StickerItem`, `AppState`) |
| `src/layouts.ts` | Geometri 300 DPI untuk 6 layout dan kalkulasi cover-crop anti-distorsi |
| `src/filters.ts` | Transformasi piksel `ImageData` deterministik untuk 4 filter + parameter vignette |
| `src/templates.ts`, `src/template-art.ts`, `src/template-textures.ts` | Pelukis ilustrasi, tekstur material, dan 16 bingkai 300 DPI + garis potong 4R |
| `src/stickers.ts` | 60 stiker emoji 5 kategori, render 300 DPI, hit-testing, clamp, dan twin-mirror |
| `src/renderer.ts` | Kompositor cetak 300 DPI, thumbnail filter langsung, dan strip demo prosedural |
| `src/state.ts` | Mesin status sesi murni (pindah layout aman, cursor slot wrap-around, CRUD stiker) |
| `src/media.ts` | Validasi file gambar (`<= 20 MB`), dekoder EXIF-safe, dan pelepasan resource |
| `src/camera.ts` | Siklus hidup `getUserMedia` ramah iOS Safari, mirror capture, dan audio shutter |
| `src/exporter.ts` | Generator nama file, ekspor PNG/JPG 300 DPI, Web Share API, dan fallback clipboard |
| `src/carousel-gestures.ts` | Pengendali gestur usap carousel (wheel, touch, pointer) & seret stiker |
| `src/views/landing.ts` | Tampilan beranda Editorial Atelier, vitrine 5 cetak, dan kontrol jeda animasi |
| `src/app.ts`, `src/styles/main.css` | Pengendali UI 3 langkah bergaya iOS Retro Moderen & responsif 3 breakpoint |

## Menjalankan Secara Lokal

Prasyarat: Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Perintah verifikasi:

```bash
npm run typecheck   # Cek tipe TypeScript ketat
npm test            # Jalankan seluruh test Vitest
npm run build       # Build produksi ke dist/
npm run preview     # Pratinjau lokal hasil build dist/
```

## Strategi Branch & Deployment (Vercel)

Repository ini memisahkan rilis produksi dari pekerjaan aktif:

- **`main` (Production Only):** Hanya menerima merge rilis terverifikasi (`release/vX.Y.Z` atau hotfix teruji). Terhubung ke Production Deployment Vercel (`bilik.atnan.my.id`).
- **`develop` (Integration / Preview):** Branch integrasi harian untuk menggabungkan fitur yang sudah lulus `typecheck`, `test`, dan `build`. Vercel otomatis membuat Preview Deployment untuk `develop` dan setiap Pull Request.
- **`feat/*`, `fix/*`, `chore/*`:** Branch kerja singkat yang selalu bercabang dari `develop` dan digabungkan kembali ke `develop` melalui Pull Request / `--no-ff`.

Panduan lengkap alur kontribusi tersedia di [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE).
