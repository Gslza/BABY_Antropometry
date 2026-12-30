# PeduliAnak — Sistem Monitoring Deteksi Dini Risiko Stunting Berbasis IoT

**PeduliAnak** adalah aplikasi web *dashboard* pemantauan antropometri bayi dan balita berbasis IoT untuk membantu tenaga kesehatan (seperti di Posyandu/Puskesmas) melakukan deteksi dini risiko stunting secara *real-time*. Sistem ini mengintegrasikan pembacaan sensor berat dan panjang badan (ESP32), kalkulasi Z-Score berdasarkan standar WHO (Lampiran Permenkes 2020), pembuatan laporan PDF otomatis, serta pengiriman laporan langsung ke WhatsApp orang tua melalui API Fonnte.

---

## Fitur Utama

- **Monitoring Live Sensor (IoT):** Menerima data berat badan (`kg`) dan panjang badan (`cm`) dari perangkat ESP32 melalui HTTP POST dan menampilkannya secara langsung di dashboard (*polling* setiap 1 detik dengan indikator status aktif/offline).
- **Kalkulasi Z-Score & Klasifikasi Stunting Otomatis:** Menghitung Z-Score Panjang Badan menurut Usia (PB/U) menggunakan metode simpangan baku asimetris berbasis tabel referensi WHO (`who_pbu` untuk usia 0–24 bulan) dan mengklasifikasikan status menjadi:
  - `Normal` (`Z-Score >= -2.00`)
  - `Stunted` (`-3.00 <= Z-Score < -2.00`)
  - `Severely Stunted` (`Z-Score < -3.00`)
- **Dashboard & Visualisasi Data:**
  - Ringkasan jumlah bayi terdaftar dan distribusi status gizi (Normal, Stunted, Severely Stunted) dengan grafik donat interaktif (Chart.js).
  - Grafik garis riwayat perkembangan Z-Score per bayi dari waktu ke waktu.
  - Pencarian data berdasarkan nama bayi atau nama orang tua serta dukungan mode **Dark / Light Theme**.
- **Pembuatan Laporan PDF Otomatis:** Menghasilkan dokumen laporan antropometri ukuran A4 menggunakan `pdfkit` lengkap dengan skala Z-Score visual dan rekomendasi tindak lanjut.
- **Notifikasi WhatsApp (Fonnte):** Mengirimkan file laporan PDF dan ringkasan hasil pengukuran langsung ke nomor WhatsApp orang tua.
- **Export Data CSV:** Mengunduh seluruh data bayi dan riwayat pengukuran ke format `.csv` yang kompatibel dengan Excel.

---

## Arsitektur & Teknologi

| Komponen | Teknologi |
| :--- | :--- |
| **Backend** | Node.js, Express (`^5.2.1`) |
| **Database** | MySQL (`mysql2` `^3.23.1`) |
| **PDF Generator** | `pdfkit` (`^0.14.0`) |
| **HTTP Client & Upload** | `axios` (`^1.6.0`), `form-data` (`^4.0.0`) |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Chart.js (CDN) |
| **Perangkat IoT / Firmware** | Arduino / ESP32 (`ESP32-code.ino`, `Adafruit_NeoPixel` pada `esp32_firmware.ino`) |
| **WhatsApp Gateway** | Fonnte API (`https://api.fonnte.com/send`) |

---

## Struktur Proyek

```text
BABY_Antropometry/
├── data/
│   └── who_standards.json         # Data standar referensi WHO (BB/U, PB/U, IMT/U, BB/PB)
├── ESP32-code/
│   └── ESP32-code.ino             # Simulator serial ESP32 pembacaan sensor berat & panjang
├── esp32_firmware/
│   └── esp32_firmware.ino         # Kode indikator LED NeoPixel (pin 6, 30 LED)
├── public/
│   ├── css/
│   │   ├── components.css
│   │   ├── sensor.css
│   │   └── style.css              # Stylesheet utama dashboard (Dark & Light mode)
│   ├── js/
│   │   └── app.js                 # Logika frontend, polling sensor, grafik, modal, & API calls
│   ├── laporan/                   # Direktori penyimpanan file PDF hasil generate
│   └── index.html                 # Antarmuka utama dashboard PeduliAnak
├── package.json                   # Daftar dependensi Node.js
├── pdf_generator.js               # Modul pembuat laporan PDF A4 dengan skala Z-Score
├── server.js                      # Server Express, REST API, & integrasi Fonnte
├── setup_db.js                    # Skrip inisialisasi database & tabel utama (bayi, pengukuran)
├── setup_who_db.js                # Skrip import tabel referensi WHO dari who_standards.json
└── zscore_calculator.js           # Modul perhitungan Z-Score asimetris
```

---

## Prasyarat

Pastikan perangkat Anda telah terpasang:
1. **Node.js** (disarankan v18+) dan **npm**
2. **MySQL / MariaDB** (misalnya melalui XAMPP, Laragon, atau MySQL Server lokal)
3. *(Opsional)* **Arduino IDE** jika ingin mengunggah kode ke papan ESP32/Arduino
4. *(Opsional)* Akun & Token **Fonnte** untuk mengaktifkan fitur pengiriman laporan via WhatsApp

---

## Panduan Instalasi & Menjalankan

### 1. Instalasi Dependensi
Masuk ke direktori proyek lalu instal seluruh paket Node.js:
```bash
npm install
```

### 2. Konfigurasi Database & Server
Pastikan layanan MySQL berjalan, lalu periksa konfigurasi koneksi di `setup_db.js`, `setup_who_db.js`, dan `server.js` (pengaturan default):
- **Host:** `localhost`
- **User:** `root`
- **Password:** *(kosong)*
- **Database:** `db_stunting`

Di dalam `server.js`, konfigurasi berikut membaca *environment variable* (dengan nilai fallback default):
- `BASE_URL` (default: `http://localhost:3000`)
- `TOKEN_FONNTE` (token API Fonnte untuk fitur pengiriman laporan WhatsApp)

Anda dapat membuat file `.env` di root proyek:
```env
BASE_URL=http://localhost:3000
TOKEN_FONNTE=token_fonnte_anda
```

### 3. Inisialisasi Database & Data Referensi WHO
Jalankan kedua skrip setup secara berurutan:
```bash
node setup_db.js
node setup_who_db.js
```
- `setup_db.js` akan membuat database `db_stunting`, tabel `bayi`, `who_pbu_lms`, `pengukuran`, serta data sampel awal.
- `setup_who_db.js` akan membaca `data/who_standards.json` dan mengisi tabel `who_bbu`, `who_pbu`, `who_imtu`, dan `who_bbpb`.
- Tabel `laporan_pdf` akan dibuat otomatis saat `server.js` dijalankan.

### 4. Menjalankan Server
```bash
node --env-file=.env server.js
```
*(Atau `node server.js` jika `TOKEN_FONNTE` tidak digunakan atau sudah diatur pada environment sistem.)*

Server akan berjalan di `http://localhost:3000`. Buka URL tersebut di browser untuk mengakses dashboard **PeduliAnak**.

---

## Daftar Endpoint API

### Sensor IoT
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/sensor/data` | Menerima data sensor (`berat_kg`, `panjang_cm`) dari ESP32 |
| `GET` | `/api/sensor/data` | Mengambil data sensor terbaru beserta waktu pembaruan (`last_update`) |

Contoh payload `POST /api/sensor/data`:
```json
{
  "berat_kg": 4.25,
  "panjang_cm": 56.4
}
```
*(Mendukung `application/json` maupun `application/x-www-form-urlencoded`)*

### Manajemen Bayi
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/bayi/list` | Mengambil daftar ringkas seluruh bayi |
| `POST` | `/api/bayi` | Mendaftarkan bayi baru (`nama`, `tanggal_lahir`, `jenis_kelamin`, `nama_ortu`, `no_wa_ortu`) |
| `DELETE` | `/api/bayi/:id` | Menghapus data bayi beserta riwayat pengukurannya |
| `GET` | `/api/bayi/:id/riwayat` | Mengambil profil bayi dan seluruh riwayat pengukuran serta tautan PDF |

### Pengukuran, Laporan PDF & WhatsApp
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/pengukuran` | Menyimpan pengukuran (`id_bayi`, `berat_kg`, `panjang_cm`), menghitung Z-Score PB/U, menentukan status stunting, dan membuat file PDF |
| `POST` | `/api/pengukuran/:id/kirim-wa` | Mengirimkan laporan PDF hasil pengukuran ke WhatsApp orang tua melalui API Fonnte |

> **Catatan:** Perhitungan Z-Score pada `POST /api/pengukuran` menggunakan tabel `who_pbu` yang saat ini memuat referensi untuk usia **0–24 bulan** (`L` dan `P`).

### Dashboard & Export
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard/bayi` | Mengambil daftar bayi beserta pengukuran terakhirnya |
| `GET` | `/api/dashboard/stats` | Mengambil total bayi terdaftar dan distribusi status stunting terkini |
| `GET` | `/api/export/csv` | Mengunduh seluruh data bayi dan pengukuran dalam format `data_stunting.csv` |

---

## Catatan Firmware Perangkat Keras

- `ESP32-code/ESP32-code.ino`: Saat ini berfungsi sebagai simulator pembacaan sensor mentah (`berat_kg` acak `2.50–6.00 kg` dan `panjang_cm` acak `45.0–65.0 cm`) melalui Serial Monitor dengan format parameter `application/x-www-form-urlencoded`. Untuk koneksi WiFi dan pengiriman HTTP langsung dari ESP32, tambahkan library `WiFi.h` dan `HTTPClient.h` yang mengarah ke `POST http://<IP_SERVER>:3000/api/sensor/data`.
- `esp32_firmware/esp32_firmware.ino`: Skrip uji coba strip LED **NeoPixel** (`Adafruit_NeoPixel`, 30 LED pada pin `6`).
