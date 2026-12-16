# Panduan Menjalankan Proyek di Visual Studio Code

**Proyek:** O'Mac Jajan & PACE PS BOX (Vite + React + TypeScript + Tailwind CSS)

---

## 1. Prasyarat Awal
Pastikan komputer Anda sudah terpasang:
1. **Node.js** (disarankan versi **20 LTS** atau **22 LTS**).
2. **Visual Studio Code (VS Code)**.

Untuk mengecek apakah Node.js dan npm sudah terpasang, jalankan di terminal/CMD:
```cmd
node -v
npm -v
```
Jika belum terpasang, unduh dan instal terlebih dahulu dari situs resmi [nodejs.org](https://nodejs.org).

---

## 2. Buka Folder Proyek di VS Code
1. Buka aplikasi **Visual Studio Code**.
2. Klik menu **File > Open Folder...**.
3. Pilih folder proyek Anda (folder yang di dalamnya berisi file `package.json`, misalnya `remix-o-mac-jajan-pace-ps-box-...`).

---

## 3. Buka Terminal CMD di VS Code
1. Tekan **`Ctrl + ` `** (atau klik menu **Terminal > New Terminal**).
2. Di sisi kanan panel terminal, pastikan profil yang aktif adalah **`cmd`** (Command Prompt).
   * *Jika masih PowerShell, klik tanda panah kecil di sebelah ikon `+`, lalu pilih **Command Prompt**.*
3. Pastikan alamat direktori pada terminal sudah berada di dalam folder proyek.

---

## 4. Install Dependencies
Pada proyek ini terdapat perbedaan versi *peer dependency* antara `vite` (`^8.3.0`) dan `esbuild` (`^0.25.0`) di dalam `package.json`. Agar instalasi berjalan lancar tanpa error `ERESOLVE`, jalankan perintah berikut:

```cmd
npm install --legacy-peer-deps
```

Tunggu hingga proses selesai dan muncul folder `node_modules` di proyek Anda.

> **Catatan Alternatif:** Jika Anda ingin menjalankan `npm install` biasa tanpa flag tambahan, buka `package.json`, ubah `"esbuild": "^0.25.0"` menjadi `"esbuild": "^0.28.0"`, simpan (`Ctrl + S`), lalu jalankan `npm install`.

---

## 5. Jalankan Server Development
Setelah instalasi selesai, jalankan perintah:
```cmd
npm run dev
```

Jika berhasil, terminal akan menampilkan pesan bahwa server aktif pada:
```text
Local:   http://localhost:3000/
```

---

## 6. Buka Aplikasi di Browser
1. Buka browser (Chrome / Microsoft Edge).
2. Akses alamat:
   ```text
   http://localhost:3000
   ```
   *(Atau tahan tombol `Ctrl` lalu klik langsung tautan `http://localhost:3000/` di terminal VS Code).*

---

## 7. Perintah Tambahan & Troubleshooting

### Menghentikan & Menjalankan Ulang Server
* **Menghentikan server:** Klik di terminal VS Code lalu tekan **`Ctrl + C`**. Jika muncul pertanyaan `Terminate batch job (Y/N)?`, ketik `Y` lalu tekan `Enter`.
* **Menjalankan ulang lain waktu:** Buka folder di VS Code, buka terminal `cmd`, lalu langsung ketik `npm run dev` (tidak perlu `npm install` ulang).

### Jika Port `3000` Sudah Dipakai Aplikasi Lain
Jalankan di port alternatif, misalnya `5173`:
```cmd
npx vite --port=5173
```
Lalu buka `http://localhost:5173` di browser.

### Perintah Lain yang Tersedia di `package.json`
| Perintah | Fungsi |
| :--- | :--- |
| `npm run lint` | Memeriksa kesalahan tipe TypeScript (`tsc --noEmit`) |
| `npm run build` | Mem-build aplikasi siap produksi ke folder `dist` |
| `npm run preview` | Menjalankan pratinjau hasil build produksi |
