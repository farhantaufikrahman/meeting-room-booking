# Bookr — Frontend

Web app untuk sistem meeting room booking, bertema space & planets. Dibangun dengan
Next.js 16 (App Router, Cache Components), React 19, dan Tailwind CSS 4.

## Menjalankan

1. Jalankan backend (dari root repo): `docker compose up -d`, API ada di `http://localhost:8080`.
2. Salin konfigurasi: `cp .env.example .env.local`, sesuaikan `BACKEND_URL` bila perlu.
3. `npm install`, lalu `npm run dev` dan buka http://localhost:3000.

Build produksi: `npm run build && npm start`.

## Arsitektur

- **BFF (Backend for Frontend)**: browser tidak pernah memanggil backend Go langsung.
  - `POST /api/auth/login` meneruskan login ke backend lalu menyimpan JWT di cookie
    `bookr_session` (httpOnly, SameSite=Lax, Secure di produksi). Browser tidak bisa membaca token.
  - `POST /api/auth/register`, `POST /api/auth/logout`.
  - `/api/v1/*` meneruskan request ke backend dengan header `Authorization: Bearer <token>`
    dari cookie. Karena itu backend tidak perlu CORS. Request yang mengubah data dari
    origin lain ditolak (403). Respons 401 otomatis menghapus cookie.
- **`src/proxy.ts`** (pengganti middleware di Next 16): redirect optimistis ke `/login`
  bila belum ada cookie sesi. Validasi token tetap dilakukan backend.
- Rate limit backend memakai IP client. Agar IP asli pengguna terbaca (bukan IP server
  Next), daftarkan alamat server Next di `TRUSTED_PROXIES` backend.

## Halaman

| Route            | Fitur                                                                                  | Endpoint backend |
| ---------------- | -------------------------------------------------------------------------------------- | ---------------- |
| `/login`, `/register` | Masuk & daftar akun                                                              | `auth/login`, `auth/register` |
| `/`              | Dashboard: cari ruangan, ringkasan, ruangan kosong slot berikutnya, jadwal hari ini, aktivitas terbaru | `bookings`, `rooms/available`, `notifications` |
| `/book`          | Cek ketersediaan, pilih ruangan, booking sekali atau berulang (harian/mingguan, 2–30 kali) | `rooms/available`, `bookings`, `recurring-bookings` |
| `/bookings`      | Tabel Upcoming & History (filter ruangan), check-in, edit, cancel / end now, cancel series, panel *New booking* (sekali atau berulang). Admin melihat semua booking | `bookings`, `bookings/history`, `bookings/:id/*`, `recurring-bookings`, `recurring-bookings/:id/cancel` |
| `/check-in`      | Booking hari ini yang siap check-in, yang akan dibuka, dan yang sudah check-in          | `bookings/:id/check-in` |
| `/rooms`         | Daftar ruangan per lantai. Admin: tambah, edit, nonaktifkan, aktifkan kembali           | `rooms`, `rooms/inactive`, `rooms/:id/activate` |
| `/admin/rooms`   | Khusus admin: statistik ruangan, tab All/Active/Inactive, cari, jumlah booking mendatang, panel tambah/edit, nonaktifkan/aktifkan | `rooms`, `rooms/inactive`, `rooms/:id`, `rooms/:id/activate`, `bookings` |
| `/notifications` | Semua/belum dibaca, tandai dibaca, tandai semua dibaca                                  | `notifications`, `notifications/:id/read` |
| `/profile`       | Data akun (nama, email, peran) & sign out                                               | `auth/me` |

## Aturan yang dicerminkan dari backend

Tombol hanya muncul bila aksinya diizinkan backend (`src/lib/booking-rules.ts`):

- Check-in dibuka 15 menit sebelum mulai dan ditutup 15 menit setelah mulai (atau saat selesai).
- Edit hanya untuk booking `confirmed` yang belum dimulai.
- Booking yang sudah check-in dan sedang berjalan tidak dibatalkan, melainkan diakhiri (`End now`).
- Durasi maksimal 8 jam, waktu mulai harus di masa depan.

Semua waktu ditampilkan dan diinput dalam WIB (Asia/Jakarta), sama dengan pesan notifikasi backend.

## Tampilan

Desain mengikuti Figma *Bookr – Meeting Room Booking*: latar foto luar angkasa penuh layar,
semua permukaan (sidebar, kartu, tabel, modal, toast, menu) berupa kaca gelap dengan
`backdrop-filter`, dan violet sebagai warna aksi. Tiap jenis permukaan punya animasi kaca
sendiri (lihat komentar "Animasi 1–12" di `src/app/globals.css`), mis. *frost-in* saat muncul,
tepi *aurora* berputar, kilau *sheen* di sidebar, kemiringan 3D di kartu statistik, dan sorotan
yang mengikuti kursor (`src/components/GlassFX.tsx`). Semua animasi mati bila sistem meminta
*reduced motion*.

### Gambar dari Figma

Ekspor gambar berikut dari Figma ke `public/space/` (nama file huruf kecil):

| File | Isi |
| ---- | --- |
| `background.jpg` | Latar luar angkasa (Bima Sakti + cakrawala Bumi) |
| `mercury.png`, `venus.png`, `earth.png`, `mars.png`, `jupiter.png`, `saturn.png`, `uranus.png`, `neptune.png`, `pluto.png`, `ceres.png`, `eris.png`, `haumea.png` | Foto planet di atas latar hitam (latar hitam diubah menjadi transparan) |

Selama file belum ada, latar memakai gradien CSS dan planet memakai ilustrasi SVG
(`src/components/Planet.tsx`) yang digambar dari nama ruangan. Ruangan dengan nama selain
planet di atas selalu memakai SVG dengan warna yang konsisten dari namanya.
