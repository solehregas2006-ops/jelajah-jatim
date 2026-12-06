# Jelajah Jatim

Katalog dan rekomendasi destinasi wisata Jawa Timur berbasis HTML, CSS, dan JavaScript untuk hosting statis GitHub Pages. Tidak memakai backend atau API key berbayar.

## Dataset

`js/data.js` memuat 179 destinasi: 104 record lama dengan ID 1–104 yang dipertahankan, ditambah 75 record dari `data-sumber/wisata jatim akhir2.csv` dengan ID 105–179. Tiga baris CSV yang pencocokannya ambigu tidak dimasukkan. Untuk 28 destinasi yang cocok, atribut lama tetap disimpan; observasi rating CSV dicatat terpisah dalam `aggregateRating` dan `catalogRatingObservations`.

Atribut yang memang tidak ada dalam CSV (misalnya harga, deskripsi, fasilitas, jam, durasi, access score, dan koordinat) dibiarkan `null`/kosong serta ditandai parsial. Koordinat 75 tambahan belum berhasil diverifikasi dan karena itu belum memiliki marker peta. Rating agregat CSV ditampilkan terpisah dari rating pribadi Local Storage; sumber CSV tidak mencantumkan tanggal pengambilan, jadi nilainya bukan jaminan rating terkini.

## Foto

Foto katalog lokal tercatat pada `data/photo-manifest.json`. Ada **91 foto lokal** dari 179 destinasi saat paket ini disusun: 56 foto yang sudah ada dan 35 foto Commons baru. Foto Commons menyimpan sumber, fotografer, lisensi, dan atribusi pada record destinasi; salinan disimpan sebagai WebP 1200×675. **88 destinasi masih memakai placeholder** dan dicatat `needs_manual_search` di manifest karena hasil yang tersisa belum cukup meyakinkan atau dibatasi respons Wikimedia. Jangan menganggap placeholder sebagai foto destinasi.

## Menjalankan

- Buka `index.html` langsung untuk katalog dan pencarian.
- Untuk memuat `data/interactions.json` dan peta dengan konsisten, jalankan situs melalui server statis lokal (misalnya ekstensi Live Server di VS Code). GitHub Pages menyediakan HTTPS dan mendukung pemuatan JSON.
- Peta memakai Leaflet dari CDN dan tile OpenStreetMap, jadi membutuhkan koneksi internet. Font juga dimuat dari Google Fonts.

## Rekomendasi

- CBF: TF-IDF (term frequency logaritmik × smoothed inverse document frequency) dan cosine similarity atas nama, kategori, lokasi, deskripsi, fasilitas, serta tag. Kemiripan akses numerik digabungkan sebesar 10% bila kedua destinasi mempunyai `accessScore`. Preferensi dan rating pengguna ikut memberi sinyal; rating 4–5 positif, 1–2 negatif, dan 3 netral.
- Item-CF: cosine similarity antar-item dari deviasi rating terhadap nilai netral 3, hanya memakai pasangan dengan sedikitnya 2 co-rater. CF aktif hanya ketika ada minimal 5 pengguna, 20 rating valid, dan pasangan item yang lolos. `data/interactions.json` berisi 8 pengguna simulasi/29 interaksi contoh; ini **bukan** rating wisatawan nyata.
- Hybrid: bobot dasar CBF 60% dan CF 40%; kontribusi CF disusutkan oleh jumlah riwayat pribadi dan kematangan data contoh. Skor yang tidak tersedia tidak dianggap nol. Rating agregat menjadi komponen ranking 15% setelah Bayesian smoothing dengan prior rerata katalog dan median jumlah ulasan; bila datanya tak tersedia, komponen tersebut dilewati.
- “Rekomendasi Berdasarkan Rating Terakhirmu” dipicu rating terbaru. Rating tinggi mengangkat kategori/konten serupa; rating rendah memberi penalti pada kemiripan berlebih; rating 3 bersifat netral. Semua destinasi yang pernah dinilai dan pemicu dikecualikan dari personal recommendation.

Interaksi CF hanyalah data demonstrasi statis. Akun, avatar, preferensi, dan rating yang dibuat pengguna hanya tersimpan pada Local Storage browser/perangkat tersebut, tidak tersinkronisasi ke pengguna lain atau perangkat lain. Login Local Storage bukan autentikasi aman dan data CF tidak berubah dari rating pengguna situs.

## Menerbitkan di GitHub Pages

1. Unggah isi repository ini ke branch `main`.
2. Buka **Settings → Pages**.
3. Pilih **Deploy from a branch**, branch `main`, folder `/(root)`, lalu simpan.
4. Buka URL Pages yang ditampilkan GitHub. Path aset situs menggunakan path relatif.

## Berkas utama

```text
index.html
css/style.css
css/account.css
js/data.js
js/app.js
js/recommendation.js
data/interactions.json
data/photo-manifest.json
assets/images/
README.md
```

## Katalog, favorit, dan akun lokal

Katalog menyediakan pencarian serta filter kategori, kabupaten/kota, harga, dan ambang rating (filter harga/rating hanya memakai nilai yang tersedia), disertai pengurutan nama, rating, jumlah ulasan, atau rekomendasi. Kartu dan halaman detail memiliki tautan pencarian lokasi Google Maps; destinasi tanpa koordinat dicari memakai nama dan alamat yang tercatat. Destinasi bisa disimpan ke bagian **Suka**, terpisah per akun pada browser ini.

Bagian profil menampilkan identitas dan ringkasan lokal, menyediakan pengelolaan preferensi, serta formulir ganti kata sandi. Tombol mata hanya mengubah visibilitas input. Kata sandi tidak disimpan sebagai teks; pembaruan memperbarui salt dan hash PBKDF2 di Local Storage. Ini tetap bukan autentikasi aman: data akun, foto/avatar, preferensi, rating, dan favorit hanya berada pada browser/perangkat masing-masing dan tidak tersinkronisasi antarperangkat.
