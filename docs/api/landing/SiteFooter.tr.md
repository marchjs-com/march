`SiteFooter`, bir web sitesinin sonudur. İnsanların sayfanın altında aradığı şeyleri toplar: marka ve ürün hakkında kısa
bir satır, bağlantı sütunları, sosyal ikonlar, isteğe bağlı bülten kaydı ve telif, yasal bağlantılar (gizlilik,
koşullar) ile "yukarı çık" düğmesinin olduğu alt sıra. İsteğe bağlı çok büyük bir yazı (wordmark) tasarım dokunuşu olarak
son satırı doldurabilir. Bağlantı sütunları tablette satır başına ikiye iner, telefonda alt alta dizilir.

## Ne zaman kullanılır

- Tanıtım ya da ürün sitesinin son elemanı: **SiteFooter**.
- Aynı marka ve bağlantılarla üstteki çubuk: **SiteNav**.
- Bir uygulama ekranının ya da tablonun alt bilgisi (site değil): kendi işaretlemenle kur.
- Yalnız bülten formu: **Newsletter** (SiteFooter bunu `newsletter` ile gömer).

## Nasıl çalışır

Üst alanı ve alt sırası olan bir `<footer>` çizer; her şey bir kez kurulan statik işaretlemedir, yalnız erişimci olarak
verilen metin prop'ları canlı kalır (`about`, `copyright`, "yukarı çık" etiketi).

- **Marka.** `brand` bir `Brand` prop nesnesi (`{ name, mark?, sub?, href?, size? }`), yalnız ad metni ya da kendi
  kurduğun herhangi bir düğümdür.
- **Sütunlar.** Her sütun, başlığı metinse onunla adlandırılan, bir `<h3>` ve bağlantı listesi içeren bir `<nav>`'dır.
- **Sosyal.** Her öğe yalnız ikonlu, yuvarlak bir IconButton bağlantısıdır; `label` erişilebilir addır (zorunlu) ve
  bağlantılar `rel="noopener"` ile açılır.
- **Bülten.** `newsletter` `Newsletter` prop'larını (en az `onSubmit`) alır ve formu üst alanda, `layout` vermezsen
  yığılı düzende çizer.
- **Alt sıra.** `copyright` varsayılan olarak "© <geçerli yıl> <marka adı>"dır (`brand` düğümse ad boştur); `false`
  satırı kaldırır. Ardından `legal` bağlantıları gelir. Yukarı çık düğmesi yumuşak kaydırır (azaltılmış harekette anında).
- **Wordmark.** `wordmark` altta büyük çizilir ve ekran okuyuculardan gizlenir (`aria-hidden`).

## Prop'lar

- `brand` — zorunlu: Brand prop'ları, metin ya da düğüm.
- `about` — markanın altındaki kısa satır (metin ya da erişimci).
- `columns` — `{ title, links: { label, href }[] }[]`.
- `social` — `{ label, href, icon }[]`.
- `newsletter` — Newsletter prop'ları.
- `copyright` — metin / erişimci ya da `false`.
- `legal` — `{ label, href }[]`.
- `wordmark` — metin ya da düğüm.
- `toTop` — `false` yukarı çık düğmesini kaldırır (varsayılan gösterilir). `toTopIcon` — ikonu; `toTopLabel` —
  erişilebilir adı (varsayılan "Back to top", çevrilir).
- `class` — footer'a ek sınıf.

## Örnek

```tsx
import { SiteFooter } from "march/landing";
import { mail } from "march/icons";

function Footer() {
  return <SiteFooter
    brand={{ name: "HADİ", href: "/" }}
    about="Tools for people who build the web."
    columns={[
      { title: "Product", links: [{ label: "Pricing", href: "/pricing" }, { label: "Changelog", href: "/changelog" }] },
      { title: "Company", links: [{ label: "About", href: "/about" }, { label: "Contact", href: "/contact" }] },
    ]}
    social={[{ label: "Email us", href: "mailto:hello@example.com", icon: mail }]}
    newsletter={{ title: "Stay in the loop", onSubmit: async (email) => { await fetch("/api/subscribe", { method: "POST", body: email }); } }}
    legal={[{ label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" }]}
    wordmark="HADİ"
  />;
}
```

## Erişilebilirlik ve klavye

Footer bir `<footer>` landmark'ıdır; her bağlantı sütunu etiketli bir `<nav>`'dır. Sosyal bağlantılar `label` ile
adlandırılır. Yukarı çık denetimi Tab ile erişilen, `toTopLabel` adlı gerçek bir düğmedir. Wordmark dekoratiftir.

## Sık yapılan hatalar

- Sosyal öğeye anlamlı `label` vermemek: yalnız ikonun ekran okuyucu için adı yoktur.
- `brand`'e düğüm verip varsayılan telifin adı içermesini beklemek: `copyright`'ı kendin yaz.
- `columns` içindeki bağlantılar düz `<a>`'dır: yönlendirici bağlantıları yakalamıyorsa tam sayfa yüklemesi olur; tam yol
  kullan ve gezinmeyi yönlendiricinin bağlantı yakalamasıyla ya da tam yükleme olarak ele al.
