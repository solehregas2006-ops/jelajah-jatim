# Jelajah Jatim

Website katalog dan rekomendasi wisata Jawa Timur berbasis HTML, CSS, dan JavaScript murni. Tidak membutuhkan backend atau API key. Harga adalah referensi awal dan dapat berubah; cek informasi pengelola sebelum berkunjung.

## Menjalankan

- Cara termudah: buka `index.html` langsung di browser.
- Untuk pengalaman lokal yang lebih konsisten, jalankan server statis (misalnya ekstensi Live Server di VS Code), lalu buka alamat lokal yang diberikan.
- Peta Leaflet/OpenStreetMap, font, dan foto memerlukan koneksi internet. Tanpa koneksi, konten utama tetap tersedia, sementara peta/foto eksternal mungkin tidak tampil.

## Fitur

- 30+ destinasi Jawa Timur dengan kategori, wilayah, deskripsi, koordinat, rating, serta referensi harga.
- Cari, filter kategori, dan pengurutan destinasi.
- Detail destinasi, rating pengguna, profil, minat, dan preferensi tersimpan melalui Local Storage.
- Rekomendasi Content-Based menggunakan TF-IDF dan cosine similarity. Fitur kata berasal dari nama, lokasi, kategori, tag, dan deskripsi.
- Collaborative Filtering berbasis tetangga pengguna dari interaksi contoh di `js/recommendation.js`; kemiripan dihitung dari rating pada destinasi yang sama. Nilai contoh hanya untuk demonstrasi, bukan hasil penelitian.
- Skor hybrid menggabungkan CBF 65% dan CF 35% setelah ada rating pengguna; tanpa rating, urutan memakai CBF.
- Peta Leaflet dengan tile OpenStreetMap dan marker destinasi.

## Menerbitkan lewat GitHub Pages

1. Buat repository GitHub dan unggah seluruh isi folder ini ke branch `main`.
2. Buka **Settings → Pages** pada repository.
3. Pada **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/(root)`, lalu **Save**.
4. Tunggu proses publikasi selesai dan buka URL yang ditampilkan GitHub Pages. Path CSS/JavaScript pada website sudah relatif sehingga dapat digunakan pada project Pages.

## Struktur

```text
index.html
css/style.css
js/data.js
js/app.js
js/recommendation.js
assets/images/
README.md
```

Foto saat ini dimuat dari Unsplash Source URL. Folder `assets/images/` disediakan untuk foto lokal jika ingin mengganti foto eksternal dan membuat gambar tersedia offline.
