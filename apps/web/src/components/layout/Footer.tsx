import Image from "next/image";
import Link from "next/link";
import { waAdminHref } from "@/config/whatsapp";

/**
 * Footer publik Arah B: bidang hijau pekat solid, identitas PT dan
 * kontak yang sudah berjalan, tautan paket, cara kerja, dan legal.
 * Area layanan dan jam layanan tidak diklaim di sini karena masih
 * menunggu keputusan pemilik.
 */
const FOOTER_GROUPS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: "Layanan",
    links: [
      { href: "/paket", label: "Paket dan Harga" },
      { href: "/cara-kerja", label: "Cara Kerja" },
      { href: "/booking", label: "Pesan Pendamping" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { href: "/tentang", label: "Tentang Kami" },
      {
        href: waAdminHref("Halo Admin Penjaga Hati, saya tertarik bergabung sebagai mitra pendamping."),
        label: "Daftar sebagai Mitra",
        external: true,
      },
      {
        href: waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya tentang layanan pendamping pasien."),
        label: "Hubungi Admin",
        external: true,
      },
      { href: "https://www.instagram.com/penjaga.hati_official", label: "Instagram Penjaga Hati", external: true },
    ],
  },
  {
    title: "Ketentuan",
    links: [
      { href: "/syarat", label: "Syarat Layanan" },
      { href: "/privasi", label: "Kebijakan Privasi" },
      { href: "/refund", label: "Kebijakan Refund" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-brand-deep text-white">
      <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(5,minmax(0,1fr))]">
          <div className="min-w-0 lg:col-span-2">
            <div className="flex items-center gap-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-brand-soft">
                <Image src="/logo.png" alt="" width={32} height={32} />
              </span>
              <span className="text-lg font-extrabold text-white">Penjaga Hati</span>
            </div>
            <p className="mt-3 max-w-sm text-base leading-relaxed text-brand-soft">
              Layanan pendamping pasien nonmedis di rumah sakit oleh PT Penjaga Hati Indonesia.
              Harga tampil sebelum pemesanan, nama mitra dan status pesanan dapat dipantau keluarga.
            </p>
            <address className="mt-4 flex flex-col gap-1 text-base leading-relaxed break-words text-brand-soft not-italic">
              <span>Telepon dan WhatsApp: +62 811 2889 959</span>
              <span>Email: official.penjagahati@gmail.com</span>
              <span>Jl. Yos Sudarso, Gg. 2 0486C RT 02 / Rw 04, Desa Burikan, Kec. Kota, Kab. Kudus</span>
            </address>
          </div>
          {FOOTER_GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title} className="min-w-0">
              <h2 className="text-base font-extrabold text-white">{group.title}</h2>
              <ul className="mt-2 flex flex-col">
                {group.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] items-center text-base font-medium text-brand-soft hover:text-white hover:underline"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="flex min-h-[44px] items-center text-base font-medium text-brand-soft hover:text-white hover:underline"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-8 border-t border-white/25 pt-5 text-base leading-relaxed text-brand-soft">
          © {new Date().getFullYear()} PT Penjaga Hati Indonesia. Area layanan dan jam layanan
          diumumkan sesudah keputusan pemilik, situs ini tidak menjanjikan area dan jam yang belum
          sanggup dilayani.
        </p>
      </div>
    </footer>
  );
}
