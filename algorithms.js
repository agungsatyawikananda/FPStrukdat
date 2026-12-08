/**
 * ============================================================================
 * FILE: algorithms.js
 * Berisi seluruh Struktur Data dan Algoritma Pencarian Rute:
 * 1. Rumus Haversine (jarak garis lurus di permukaan bumi - sebagai fallback)
 * 2. Matriks Jarak 2D (Adjacency / Distance Matrix) menggunakan OSRM API
 * 3. Algoritma Mode 1: Sesuai Urutan (Sequential Traversal) - O(N)
 * 4. Algoritma Mode 2: Otomatis (Greedy / Nearest Neighbor) - O(N^2)
 * ============================================================================
 */

/**
 * Menghitung jarak garis lurus antar dua koordinat (dalam kilometer)
 * menggunakan rumus Haversine. Dipakai sebagai cadangan jika server OSRM sibuk.
 */
function hitungJarakHaversine(p1, p2) {
  const R = 6371; // Jari-jari bumi dalam km
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(p2.lat - p1.lat);
  const dLng = toRad(p2.lng - p1.lng);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(p1.lat)) *
      Math.cos(toRad(p2.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Membangun Matriks Jarak (2D Array berukuran N x N) antar semua titik.
 * matrix[i][j] menyimpan jarak jalan raya (dalam km) dari titik i ke titik j.
 */
async function bangunMatriksJarak(points) {
  const n = points.length;
  // Inisialisasi matriks N x N dengan nilai 0
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));

  // Format koordinat untuk OSRM Table API: "lng1,lat1;lng2,lat2;..."
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/table/v1/driving/${coords}?annotations=distance`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.code === "Ok" && data.distances) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const distMeter = data.distances[i][j];
          // Konversi meter ke kilometer; jika null pakai Haversine
          matrix[i][j] =
            distMeter !== null
              ? distMeter / 1000
              : hitungJarakHaversine(points[i], points[j]);
        }
      }
      return { matrix, source: "OSRM (Jalan Raya)" };
    }
  } catch (err) {
    console.warn("OSRM Table API gagal, beralih ke Haversine:", err);
  }

  // Fallback: isi matriks menggunakan jarak Haversine
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      matrix[i][j] = i === j ? 0 : hitungJarakHaversine(points[i], points[j]);
    }
  }
  return { matrix, source: "Haversine (Garis Lurus)" };
}

/**
 * ============================================================================
 * MODE 1: SESUAI URUTAN (Sequential)
 * Kompleksitas Waktu : O(N)
 * Kompleksitas Ruang : O(N)
 * Cara kerja: Mengunjungi titik dari indeks 0 -> 1 -> 2 -> ... -> N-1 secara berurutan.
 * ============================================================================
 */
function hitungRuteSesuaiUrutan(points, distanceMatrix) {
  const n = points.length;
  const order = [];       // Menyimpan urutan indeks kunjungan
  const segments = [];    // Menyimpan detail tiap ruas perjalanan
  let totalDistance = 0;

  for (let i = 0; i < n; i++) {
    order.push(i);

    if (i < n - 1) {
      const fromIdx = i;
      const toIdx = i + 1;
      const dist = distanceMatrix[fromIdx][toIdx];

      segments.push({
        fromIdx,
        toIdx,
        fromName: points[fromIdx].name,
        toName: points[toIdx].name,
        distanceKm: dist,
      });

      totalDistance += dist;
    }
  }

  return {
    mode: "Sesuai Urutan",
    order,
    segments,
    totalDistance,
  };
}

/**
 * ============================================================================
 * MODE 2: OTOMATIS (Greedy Algorithm — Nearest Neighbor)
 * Kompleksitas Waktu : O(N^2)
 * Kompleksitas Ruang : O(N)
 * Cara kerja:
 * 1. Mulai dari titik awal (indeks 0), tandai sudah dikunjungi.
 * 2. Cari titik yang BELUM dikunjungi dengan jarak paling kecil dari posisi saat ini.
 * 3. Pindah ke titik tersebut, tandai sudah dikunjungi, tambahkan jaraknya.
 * 4. Ulangi sampai semua titik dikunjungi.
 * ============================================================================
 */
function hitungRuteGreedy(points, distanceMatrix) {
  const n = points.length;
  const visited = new Array(n).fill(false); // Array penanda kunjungan
  const order = [0];                        // Mulai dari titik awal (indeks 0)
  const segments = [];
  let totalDistance = 0;

  let current = 0;
  visited[current] = true;

  // Ulangi sebanyak N - 1 kali untuk mengunjungi seluruh titik tujuan
  for (let step = 0; step < n - 1; step++) {
    let nearestIdx = -1;
    let minDistance = Infinity;

    // Cari tetangga terdekat yang belum dikunjungi (pilihan Greedy)
    for (let candidate = 0; candidate < n; candidate++) {
      if (!visited[candidate]) {
        const dist = distanceMatrix[current][candidate];
        if (dist < minDistance) {
          minDistance = dist;
          nearestIdx = candidate;
        }
      }
    }

    // Pindah ke titik terdekat yang ditemukan
    visited[nearestIdx] = true;
    order.push(nearestIdx);

    segments.push({
      fromIdx: current,
      toIdx: nearestIdx,
      fromName: points[current].name,
      toName: points[nearestIdx].name,
      distanceKm: minDistance,
    });

    totalDistance += minDistance;
    current = nearestIdx;
  }

  return {
    mode: "Otomatis (Greedy)",
    order,
    segments,
    totalDistance,
  };
}