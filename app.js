/**
 * ============================================================================
 * FILE: app.js
 * Mengatur tampilan peta (Leaflet), input klik pengguna, penggambaran garis rute
 * mengikuti jalan raya (OSRM Route API), dan pembaruan teks di sidebar.
 * ============================================================================
 */

// 1. Inisialisasi Peta OpenStreetMap (Fokus awal di area Surabaya Timur / ITS)
const map = L.map("map").setView([-7.282356, 112.794925], 14);

L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 19,
  attribution: "Tiles &copy; Esri",
}).addTo(map);

// 2. State Aplikasi (Array daftar titik & layer peta)
let points = [];       // Array of { name, lat, lng }
let markers = [];      // Marker Leaflet yang tampil di peta
let routeLayers = [];  // Garis rute Leaflet yang tampil di peta

// Palet warna berbeda untuk tiap ruas rute (mirip contoh gambar)
const SEGMENT_COLORS = [
  "#2563eb", // Biru
  "#db2777", // Pink
  "#059669", // Hijau
  "#d97706", // Oranye
  "#7c3aed", // Ungu
  "#dc2626", // Merah
  "#0891b2", // Cyan
];

// Referensi elemen HTML
const pointListEl = document.getElementById("point-list");
const pointCountEl = document.getElementById("point-count");
const emptyHintEl = document.getElementById("empty-hint");
const btnSequential = document.getElementById("btn-sequential");
const btnGreedy = document.getElementById("btn-greedy");
const btnDemo = document.getElementById("btn-demo");
const btnReset = document.getElementById("btn-reset");
const statusMsgEl = document.getElementById("status-msg");
const resultCardEl = document.getElementById("result-card");
const resultTitleEl = document.getElementById("result-title");
const totalDistanceEl = document.getElementById("total-distance");
const visitOrderEl = document.getElementById("visit-order");
const segmentListEl = document.getElementById("segment-list");

// 3. Event: Saat pengguna mengklik peta untuk menambah titik
map.on("click", (e) => {
  const { lat, lng } = e.latlng;
  const isStart = points.length === 0;
  const defaultName = isStart ? "Titik Awal" : `Tujuan ${points.length}`;

  tambahTitik(defaultName, lat, lng);
});

function tambahTitik(name, lat, lng) {
  points.push({ name, lat, lng });
  hapusGarisRute();
  resultCardEl.classList.add("hidden");
  statusMsgEl.textContent = "";
  renderMarkers();
  renderPointList();
}

function hapusTitik(index) {
  points.splice(index, 1);

  // Rapikan nama otomatis jika titik awal terhapus
  if (points.length > 0 && points[0].name.startsWith("Tujuan")) {
    points[0].name = "Titik Awal";
  }

  hapusGarisRute();
  resultCardEl.classList.add("hidden");
  renderMarkers();
  renderPointList();
}

// 4. Menggambar ulang marker di peta
function renderMarkers(customOrder = null) {
  markers.forEach((m) => map.removeLayer(m));
  markers = [];

  points.forEach((pt, idx) => {
    const isStart = idx === 0;
    // Tentukan label di dalam bulatan marker
    let label = isStart ? "A" : `${idx}`;
    if (customOrder) {
      const urutan = customOrder.indexOf(idx);
      label = urutan === 0 ? "A" : `${urutan}`;
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="custom-marker ${isStart ? "marker-start" : "marker-dest"}">${label}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([pt.lat, pt.lng], { icon })
      .addTo(map)
      .bindPopup(`<strong>${pt.name}</strong><br>${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}`);

    markers.push(marker);
  });
}

// 5. Menampilkan daftar titik di sidebar
function renderPointList() {
  pointListEl.innerHTML = "";
  pointCountEl.textContent = points.length;
  emptyHintEl.style.display = points.length === 0 ? "block" : "none";

  // Minimal butuh 1 titik awal + 2 titik tujuan (total 3 titik)
  const siapHitung = points.length >= 2;
  btnSequential.disabled = !siapHitung;
  btnGreedy.disabled = !siapHitung;

  points.forEach((pt, idx) => {
    const isStart = idx === 0;
    const li = document.createElement("li");
    li.className = "point-item";
    li.innerHTML = `
      <div>
        <span class="badge ${isStart ? "badge-start" : "badge-dest"}">
          ${isStart ? "Awal" : `T${idx}`}
        </span>
        <span>${pt.name}</span>
      </div>
      <button class="btn-del" title="Hapus titik">&times;</button>
    `;

    li.querySelector(".btn-del").addEventListener("click", () => hapusTitik(idx));
    pointListEl.appendChild(li);
  });
}

// 6. Menghapus garis rute lama
function hapusGarisRute() {
  routeLayers.forEach((layer) => map.removeLayer(layer));
  routeLayers = [];
}

// 7. Mengambil bentuk garis jalan raya antar 2 titik via OSRM Route API
async function ambilGeometriRuas(p1, p2) {
  const url = `https://router.project-osrm.org/route/v1/driving/${p1.lng},${p1.lat};${p2.lng},${p2.lat}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data.code === "Ok" && data.routes.length > 0) {
      // OSRM mengembalikan [lng, lat], sedangkan Leaflet butuh [lat, lng]
      return data.routes[0].geometry.coordinates.map((c) => [c[1], c[0]]);
    }
  } catch (err) {
    console.warn("Gagal mengambil geometri jalan, pakai garis lurus:", err);
  }
  return [
    [p1.lat, p1.lng],
    [p2.lat, p2.lng],
  ];
}

// 8. Fungsi Utama: Menjalankan algoritma & menggambar rute di peta
async function jalankanNavigasi(mode) {
  statusMsgEl.textContent = "Menghitung jarak & mengambil rute jalan raya...";
  btnSequential.disabled = true;
  btnGreedy.disabled = true;
  hapusGarisRute();

  // Langkah A: Bangun Matriks Jarak (di algorithms.js)
  const { matrix, source } = await bangunMatriksJarak(points);

  // Langkah B: Jalankan Algoritma sesuai pilihan pengguna (di algorithms.js)
  const hasil =
    mode === "sequential"
      ? hitungRuteSesuaiUrutan(points, matrix)
      : hitungRuteGreedy(points, matrix);

  // Langkah C: Perbarui nomor marker sesuai urutan kunjungan
  renderMarkers(hasil.order);

  // Langkah D: Gambar garis rute tiap ruas dengan warna berbeda
  for (let i = 0; i < hasil.segments.length; i++) {
    const seg = hasil.segments[i];
    const p1 = points[seg.fromIdx];
    const p2 = points[seg.toIdx];
    const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];

    const coords = await ambilGeometriRuas(p1, p2);
    const polyline = L.polyline(coords, {
      color: color,
      weight: 5,
      opacity: 0.85,
    })
      .addTo(map)
      .bindTooltip(
        `Ruas ${i + 1}: ${seg.fromName} &rarr; ${seg.toName} (${seg.distanceKm.toFixed(2)} km)`,
        { sticky: true }
      );

    routeLayers.push(polyline);
  }

  // Sesuaikan zoom peta agar seluruh rute terlihat
  const group = L.featureGroup(markers);
  map.fitBounds(group.getBounds().pad(0.2));

  // Langkah E: Tampilkan ringkasan hasil di sidebar
  tampilkanHasil(hasil, source);
  statusMsgEl.textContent = `Selesai (${source})`;
  btnSequential.disabled = false;
  btnGreedy.disabled = false;
}

function tampilkanHasil(hasil, source) {
  resultCardEl.classList.remove("hidden");
  resultTitleEl.textContent = `Hasil: ${hasil.mode}`;
  totalDistanceEl.textContent = `${hasil.totalDistance.toFixed(2)} km`;

  // Urutan kunjungan
  const urutanNama = hasil.order.map((idx) => points[idx].name);
  visitOrderEl.innerHTML = urutanNama.join(" &rarr; ");

  // Jarak tiap ruas
  segmentListEl.innerHTML = "";
  hasil.segments.forEach((seg, i) => {
    const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    const li = document.createElement("li");
    li.className = "segment-item";
    li.style.borderLeftColor = color;
    li.innerHTML = `
      <span>${i + 1}. ${seg.fromName} &rarr; ${seg.toName}</span>
      <strong>${seg.distanceKm.toFixed(2)} km</strong>
    `;
    segmentListEl.appendChild(li);
  });
}

// 9. Event Tombol
btnSequential.addEventListener("click", () => jalankanNavigasi("sequential"));
btnGreedy.addEventListener("click", () => jalankanNavigasi("greedy"));

btnReset.addEventListener("click", () => {
  points = [];
  hapusGarisRute();
  renderMarkers();
  renderPointList();
  resultCardEl.classList.add("hidden");
  statusMsgEl.textContent = "";
});

// Tombol Demo: Memuat 5 contoh titik (1 Awal + 4 Tujuan) agar mudah diuji saat presentasi
btnDemo.addEventListener("click", () => {
  points = [
    { name: "Kampus C Unair (Awal)", lat: -7.2662, lng: 112.7845 },
    { name: "Hang Tuah", lat: -7.2949, lng: 112.7924 },
    { name: "Asrama Haji", lat: -7.2855, lng: 112.7753 },
    { name: "PENS", lat: -7.2758, lng: 112.7938 },
    { name: "Perpustakaan ITS", lat: -7.2816, lng: 112.7955 },
  ];
  hapusGarisRute();
  resultCardEl.classList.add("hidden");
  statusMsgEl.textContent = "Contoh lokasi dimuat. Silakan pilih Mode Rute.";
  renderMarkers();
  renderPointList();

  const group = L.featureGroup(markers);
  map.fitBounds(group.getBounds().pad(0.25));
});