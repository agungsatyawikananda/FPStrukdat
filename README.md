# Aplikasi Navigasi Multi-Tujuan

Proyek Akhir Mata Kuliah **Struktur Data dan Analisa Algoritma**.  
Aplikasi web navigasi multi-tujuan (serupa fitur *multi-stop* pada Grab atau Gojek) yang memungkinkan pengguna memilih satu titik awal dan beberapa titik tujuan di peta, lalu menampilkan perbandingan rute berdasarkan urutan input pengguna dan algoritma *Greedy*.

**Simulasi Video:** [https://drive.google.com/file/d/1KorCp43I5KgKEtqMwEOP_ZchKKBUJSpO/view?usp=sharing)](https://drive.google.com/file/d/1KorCp43I5KgKEtqMwEOP_ZchKKBUJSpO/view?usp=drive_link)

---

## Tampilan Aplikasi Web
<img width="1917" height="990" alt="Screenshot 2026-12-09 210000" src="https://github.com/user-attachments/assets/87516b4d-c5a4-49bd-b43c-fbe03aa7e5cb" />



---

## Fitur Utama

1. **Pemilihan Titik di Peta**
   - Pengguna dapat memilih 1 titik awal dan beberapa titik tujuan secara langsung di peta (atau menggunakan tombol *Muat Contoh Lokasi*).
   - Titik dapat dihapus satu per satu atau direset seluruhnya.
2. **Mode 1 — Sesuai Urutan (Sequential)**
   - Titik tujuan dikunjungi persis mengikuti urutan yang dimasukkan oleh pengguna.
3. **Mode 2 — Otomatis (Greedy / Nearest Neighbor)**
   - Urutan input pengguna diabaikan. Dari posisi saat ini, aplikasi selalu memilih titik tujuan terdekat yang belum dikunjungi, lalu mengulanginya hingga seluruh titik tujuan selesai dikunjungi.
4. **Output Rute (Kedua Mode)**
   - Garis rute pada peta mengikuti jalan raya asli dengan warna berbeda untuk setiap ruas.
   - Urutan kunjungan titik tujuan (tercermin pada nomor *marker* di peta dan ringkasan di panel).
   - Rincian jarak tiap ruas dan jarak total dalam satuan kilometer.

---

## Struktur Data dan Analisa Algoritma

| Komponen | Implementasi | Kompleksitas |
| :--- | :--- | :--- |
| Daftar Titik | *Array of Objects* (`points`) menyimpan nama dan koordinat `(lat, lng)` | Ruang: $O(N)$ |
| Matriks Jarak | *2D Array* (`distanceMatrix[N][N]`) berisi jarak jalan raya antartitik | Ruang: $O(N^2)$ |
| Sesuai Urutan | Penelusuran linear indeks `0` hingga `N-1` | Waktu: $O(N)$, Ruang: $O(N)$ |
| Otomatis (Greedy) | *Nearest Neighbor* dengan array boolean `visited[N]` | Waktu: $O(N^2)$, Ruang: $O(N)$ |

Perhitungan jarak antartitik diambil sekali di awal melalui OSRM *Table API* sehingga membentuk matriks $N \times N$. Jika server OSRM tidak dapat dijangkau, aplikasi otomatis menggunakan rumus *Haversine* (jarak garis lurus) sebagai cadangan.

---

## Teknologi yang Digunakan

- **HTML, CSS, JavaScript (Vanilla):** Antarmuka dan logika utama aplikasi.
- **Leaflet.js:** Pustaka peta interaktif.
- **Esri World Street Map:** Penyedia *tile* peta.
- **OSRM API:** Pengambilan jarak jalan raya (*Table API*) dan geometri garis rute (*Route API*).

---

## Struktur File

```text
FPStrukdat/
├── index.html       # Kerangka halaman antarmuka dan wadah peta
├── style.css        # Tata letak dan tampilan antarmuka
├── algorithms.js    # Implementasi Haversine, Matriks Jarak, Sequential, dan Greedy
├── app.js           # Pengendali peta Leaflet, input klik, dan penggambaran rute
└── README.md        # Dokumentasi proyek
