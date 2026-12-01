# Panduan Kontribusi Bilik

Terima kasih telah membantu menjaga kualitas repository Bilik. Agar riwayat Git tetap rapi dan rilis produksi selalu stabil, ikuti konvensi berikut.

## Aturan Branch

- **`main`**: Khusus versi produksi yang siap tayang di `bilik.atnan.my.id`. Jangan melakukan commit langsung ke `main`.
- **`develop`**: Branch integrasi utama. Semua pekerjaan baru dimulai dari sini.
- **`feat/<nama-fitur>`**: Fitur baru (contoh: `feat/core-canvas-engine`, `feat/sticker-decorator`).
- **`fix/<nama-perbaikan>`**: Perbaikan bug (contoh: `fix/ios-safari-share-fallback`).
- **`chore/<nama-tugas>`**: CI, dokumentasi, atau pembaruan konfigurasi.
- **`release/v<major>.<minor>.<patch>`**: Persiapan rilis dari `develop` ke `main`, diikuti tag anotasi `vX.Y.Z`.

## Alur Kerja Pengembangan

1. Ambil pembaruan terbaru dari `develop`:
   ```bash
   git checkout develop
   git pull origin develop
   ```
2. Buat branch fokus untuk tugas yang dikerjakan:
   ```bash
   git checkout -b feat/nama-fitur
   ```
3. Tulis test unit/integrasi terlebih dahulu untuk logika baru atau perbaikan bug.
4. Pastikan seluruh pemeriksaan lokal lulus sebelum membuka Pull Request ke `develop`:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
5. Gunakan format commit yang ringkas dan jelas (Conventional Commits): `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.

## Standar Kualitas

- Pertahankan **0 dependensi runtime** di `package.json` kecuali ada alasan teknis yang kuat.
- Seluruh pengolahan foto harus tetap **100% lokal di browser** tanpa mengirim foto pengguna ke jaringan.
- Uji perubahan antarmuka di viewport Desktop (`1440px`), Tablet (`820px`), dan Mobile (`390px`) dengan aksesibilitas keyboard penuh.
