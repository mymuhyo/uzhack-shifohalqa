import type { Metadata } from 'next';
import Link from 'next/link';
import { getT } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'Demo haqida' };

export default async function About() {
  const t = await getT();
  return (
    <main className="frame content" id="content" tabIndex={-1}>
      <h1>{t('Demo haqida')}</h1>
      <div className="ledger">
        <section>
          <h2>{t('Hozir sinab ko‘ring')}</h2>
          <p>{t('Shifokor namuna rejani biriktiradi. Bemor «Icha olmadim»ni ochib, «Dori tugadi» sababini yuboradi. Shifokor shu qaydda «Ko‘rib chiqish»ni ochadi, «Bemorga javob» yozadi va qaydni tasdiqlaydi. Bemor o‘z vazifasida javobni va L4 belgisini ko‘radi.')}</p>
          <p>{t('L4 shifokor aynan shu yozuvni ko‘rganini va tasdiqlaganini bildiradi. Dorining ichilgani yoki muammo hal bo‘lgani alohida tasdiq talab qiladi.')}</p>
          <p>{t('Bemor mashq takrorini qurilmasida sanaydi, haftalik reja ijrosini ko‘radi va «Yaqinim» orqali bugungi qisqa holatni ulashadi.')}</p>
        </section>
        <section>
          <h2>{t('Namuna ma’lumotlar')}</h2>
          <p>{t('Dr. Sardor va Anvar aka sintetik qahramonlar. Bu demo bir brauzer sessiyasi uchun alohida ish joyi ochadi.')}</p>
          <p>{t('CDC mashqi oldindan yozilgan namuna video. Tasdiqlangan video L2, yetarli sifatdagi jonli kamera o‘lchovi L3 sifatida saqlanadi.')}</p>
          <p>{t('Bemor shoshilinch simptom yoki qayta yordam so‘rovini yuborishi mumkin. Shifokor 7 kunlik xulosa va qayta murojaatlar navbatini ko‘radi. Yaqinlari ulashilgan havoladan yordam holatini bildiradi.')}</p>
          <p>{t('DoriMos tayyor sintetik quti rasmini yoki siz olgan quti suratini o‘qiydi. Surat serverga va u yerda sozlangan tashqi AI xizmatiga (Cloudflare, Google Gemini yoki zaxira provayder) yuboriladi. Server suratni saqlamaydi, faqat o‘qilgan nom va kuchni yozadi. O‘qilgan yozuvni bemor tasdiqlaydi. Xira rasmni qayta olish mumkin. Xizmat uzilganda qo‘lda qayd saqlanadi.')}</p>
        </section>
        <section>
          <h2>{t('AI qayerda ishlaydi?')}</h2>
          <p>{t('MediaPipe video kadrlarini brauzerda tahlil qiladi. Cloudflare sozlanganida Clef quti rasmining sifatini tekshiradi va Clairic Flash yozuvini o‘qiydi. Zaxira yo‘lida sifatni Gemini Decisions tekshiradi, yozuvni esa serverda sozlangan AI modeli o‘qiydi. Ommaviy mashq namunasini tahlil qilishda ham serverdagi AI sozlamalari ishlatiladi. Mashq texnikasi bo‘yicha maslahat AI matni emas, dastur qoidalari asosida chiqadi. Moslikni dastur qoidasi tekshiradi va navbatdagi qayd bo‘yicha shifokor qaror qiladi.')}</p>
          <p>{t('Kodlash va sinovlarda Codex, uning subagentlari va hujjat qidiruv vositalari ishlatildi.')}</p>
        </section>
      </div>
      <p className="notice">{t('«Yaqinim» havolasi ochilgan bo‘lsa, eski ish joyidan chiqishdan oldin bemor sahifasida ulashishni o‘chiring. Aks holda havola 24 soatlik muddati tugaguncha ishlaydi.')}</p>
      <div className="role-actions">
        <Link className="text-action" href="/">{t('Demo rollariga qaytish')}</Link>
        <form action="/api/demo/reset" method="post">
          <button className="text-action" type="submit">{t('Yangi demo ish joyini boshlash')}</button>
        </form>
      </div>
    </main>
  );
}
