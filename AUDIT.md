# Pemeriksaan aplikasi Siwkolan Amis

Tanggal: 6 Oktober 2026. Materi berasal dari
[kamus ILRDF yang diberikan pengguna](https://e-dictionary.ilrdf.org.tw/singleSearch?tribeId=e68273b9-1f2b-4c42-8d95-f52189ab24b7&tribeName=%E9%98%BF%E7%BE%8E%E8%AA%9E),
dengan dialek **秀姑巒阿美語**.

## Hasil sumber dan rekaman

- 502 kata serta arti latihan sama persis dengan entri dan ID arti resmi.
- Seluruh 999 definisi tambahan/utama dipertahankan dari respons kamus.
- 454 contoh asli dan terjemahan Mandarin cocok dengan kalimat resmi; setiap
  contoh memakai ID arti yang sama dengan arti latihan kata tersebut.
- Seluruh 956 rekaman cocok dengan ID audio dan ID berkas pada respons resmi,
  URL penyimpanan resmi, serta hash SHA-256 berkas unduhan.
- Rekaman dalam HTML identik dengan berkas asli; tidak dikompresi ulang,
  dipotong, diganti pelafalannya, atau memakai suara sintetis.
- 951 MP3 benar-benar didekode dengan libsndfile 1.2.2; semuanya memiliki frame,
  durasi, dan sinyal suara yang tidak kosong.
- Lima rekaman berisi WebM/Opus, meskipun server menyebutnya MP3. MIME dalam
  aplikasi diperbaiki menjadi audio/webm; byte dan hash asli dipertahankan.
  Kelimanya diputar melalui UI browser, mencapai readyState 4 dan status playing
  tanpa error: kata `satahaf`, kata `tokar`, contoh `satahaf`, contoh `tokar`,
  dan contoh `romadiw`.

Kamus menyediakan 521 entri berlabel sumber pembelajaran dengan rekaman kata,
namun 19 rekaman kata berisi hanya byte nol. Termasuk `nanom`; tidak ditemukan
rekaman alternatif untuk entri/dialek yang sama. Sebanyak 21 berkas kosong
(19 kata dan dua contoh) telah diambil ulang dari URL resmi dan hasilnya tetap
sama. Kesembilan contoh yang terkait dengan kata yang dikeluarkan juga tidak
dimasukkan ke kurikulum. Aplikasi menggunakan 502 kata yang rekamannya dapat
diputar. Entri rusak dicatat, tanpa substitusi dialek atau suara buatan.

Bukti tersimpan di `dictionary-cache/details/`, `dictionary-cache/audio/`,
`dictionary-manifest.json`, `dictionary-exclusions.json`,
`dictionary-decoder.json`, `dictionary-audit.json`, dan `audit-language.json`.
`dictionary_audit.py` memeriksa hasil terhadap respons mentah kamus;
`audit-built.py` memeriksa HTML final, seluruh data, unit, dan rekaman tertanam.

## Hasil fungsi

`test-engine.cjs` dan `audit-built.py` lulus pada build petualangan final. Pemeriksaan mencakup
142 unit / 1.136 jawaban latihan, seluruh kata terjangkau di jalur pelajaran,
opsi jawaban tidak ambigu, pemilihan/pengetikan/mendengarkan, koreksi dan hasil,
lanjut sesi, pengulangan, pasangan kata, duel lokal, hadiah, aksesori, validasi
cadangan, penyimpanan, escaping data sumber, animasi, dan siklus media.

Tes browser langsung menyelesaikan delapan soal unit pertama dengan benar,
menampilkan +40 XP dan +60 koin (hadiah unit dan harian), membuka unit kedua,
serta mempertahankan hasil setelah reload. Audio MP3 kata dan contoh serta
kelima WebM diuji melalui tombol aplikasi. Pencarian, dialog definisi asli,
contoh kalimat, dan tata letak ponsel diperiksa pada lebar 375 dan 320 piksel.
Pengujian browser memakai origin localhost terpisah dari data belajar pengguna.

Tes mikrofon memeriksa alur izin, perekaman, penghentian, playback, dan cleanup
dengan media mock. Akses mikrofon perangkat tetap bergantung pada browser,
MediaRecorder, dan izin yang diberikan pengguna. Ini bukan penilaian pelafalan
otomatis. Duel berlangsung bergiliran pada satu perangkat.

## Progres dan cakupan

Materi/audio/percakapan Nanshi telah dikeluarkan dari aplikasi aktif. Versi lama
diarsipkan dalam `_archive/nanshi-2026-10-06/`. Progres Nanshi dalam browser
dipertahankan dengan kunci terpisah dan dapat diekspor; XP, koin, dan jawaban
lama tidak dialihkan menjadi penyelesaian Siwkolan. Migrasi nama/preferensi,
penolakan cadangan dialek lama, dan ekspor mentah telah diuji.

Kesesuaian yang diperiksa adalah kesetiaan materi terpilih kepada kamus resmi.
Kurikulum tidak mencakup seluruh kamus, semua contoh tiap entri, seluruh tata
bahasa, atau seluruh dialek Amis. Ketepatan setiap bentuk terhadap penggunaan
komunitas tetap mengikuti sumber resmi; audit ini bukan penilaian linguistik
independen oleh penutur asli.

Atribusi dan
[ketentuan hak cipta ILRDF](https://e-dictionary.ilrdf.org.tw/about?id=6c987092-47c7-ef11-bd58-00155db40116)
dicantumkan. Materi digunakan untuk pembelajaran pribadi nonkomersial,
tanpa klaim lisensi Creative Commons atau izin distribusi ulang tanpa batas.
