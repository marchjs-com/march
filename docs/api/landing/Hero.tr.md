`Hero`, bir sitenin ilk ekranıdır: ziyaretçinin kaydırmadan önce gördüğü blok. Sabit bir yapısı var (başlığın üstünde küçük
bir hap, büyük bir başlık, bir alt metin, bir ya da birkaç düğme, küçük bir not) ve bu metnin arkasında ya da yanında
`variant` ile seçtiğiniz yedi sahne. Siz sözleri, bazı görünümlerde de bir görsel, video ya da katmanlar verirsiniz;
yerleşimi, giriş animasyonunu, telefonda alt alta dizilmeyi ve süs arka planlarını bileşen halleder.

## Ne zaman kullanılır

- Bir açılış sayfasının, ürün sayfasının ya da dokümantasyon ana sayfasının üstü: **Hero**.
- Sahnesiz, alttaki bir bölümün başlığı (başlık, alt metin, düğmeler): **SectionHead** (bir `SiteSection` içinde).
- Sayfa sonuna yakın "başlamaya hazır mısın?" paneli: **CtaBand**.
- Hero yapısı olmadan, üstünde kendi içeriğiniz olan tam genişlikte video: **VideoBackground**.

## Nasıl çalışır

`Hero` bir kez çalışır ve bir `<section class="m-hero">` döndürür. Metin kısmı en büyük boyutta bir `SectionHead`'dir;
başlık, alt metin, eylemler ve not her yerdeki kurallara uyar. Metinler (`title`, `lead`, `note`, `eyebrow`) değer ya da
erişimci alır ve canlı kalır.

`variant` sahneyi seçer:

- `centered` (varsayılan): sönük bir ızgara ve yumuşak bir ışık üstünde sakin, ortalı metin.
- `split`: metin başta, `media` sonda; telefonda alt alta dizilir. Metin varsayılan olarak başa hizalanır.
- `video`: metnin arkasında bir `VideoBackground` (koyu ton); `video` prop'u gerekir. Verilmezse yalnız metin çıkar.
- `mesh`: işaretçi ışığı, ızgara ve gren ile renk geçişli bir ağ.
- `aurora`: süzülen renk lekeleri (`march/fx` içindeki `Aurora`) ve gren; `colors` marka renklerini değiştirir.
- `product`: metin, ardından `media` bir pencere benzeri çerçevede (cam katman, üç noktalı isteğe bağlı çubuk); çerçeve 3B
  eğik başlar, görünüme kaydırdıkça düzleşir. `tilt={false}` düz tutar, `frameBar={false}` noktaları kaldırır.
- `parallax`: `layers` metnin arkasında farklı hızlarda kayar ve işaretçiyi izler; bkz. `Parallax`.

Metin bir `Reveal` ile girer (`reveal`, varsayılan `"up"`, ardışık); `reveal="none"` hemen gösterir. Hero medyası ilk
ekranda olduğundan hemen yüklenir ve boyutu ayrılır (`HeroImage`: `alt`, `width`, `height` zorunlu): yerleşim
kaymaz. Azaltılmış harekette ürün çerçevesi düz kalır.

## Prop'lar

- `title` (zorunlu) — başlık; metin, düğüm ya da erişimci. `h1` olarak çizilir (bkz. `level`).
- `highlight` — `title` bu metni içeren bir string ise, ilk geçtiği yer marka renk geçişiyle çizilir.
- `eyebrow` — başlığın üstündeki hap ("Yeni: v2"). `eyebrowHref` onu bağlantı yapar; `eyebrowArrow` bağlantılı etiketin
  okunu belirler (`true` "→", `false` gizler, bir düğüm yerine geçer).
- `lead` — başlığın altındaki paragraf. `note` — düğmelerin altındaki küçük yazı ("Kart gerekmez"). `children` — notun
  altına ek içerik.
- `actions` — `{ label, href, onClick, variant, icon, iconEnd }` nesneleri ya da düğümler; ilki birincildir (bkz.
  `actionButtons`).
- `variant` — sahne (yukarıda). `align` — `center` ya da `start` (varsayılan görünüme göre: `split` için `start`).
- `size` — `md`, `lg` (varsayılan) ya da `screen` (görüntü alanının yüksekliğini doldurur).
- `level` — `1` (varsayılan, sayfa başlığı) ya da hero sayfanın en üstü değilse `2`.
- `media` — `split` ve `product`: bir `HeroImage` (`{ src, alt, width, height, … }`) ya da herhangi bir düğüm.
- `video` — `video` için `{ src, poster? }`. `layers` — `parallax` için `ParallaxLayer[]`. `colors` — aurora renkleri.
- `backdrop` — `false` süs katmanlarını (ızgara, ağ, aurora, noktalar, ışık, gren) kaldırır. `video` ve `parallax` sahneleri
  süs değildir, kalır.
- `reveal` — metnin ve `split` medyasının girişi: bir Reveal efekti (`fade`, `up`, `down`, `start`, `end`, `scale`,
  `blur`, `flip`), `{ from, to }` ya da `"none"`.
- `frameBar`, `tilt` — yalnız `product`, ikisi de varsayılan `true`. `class` — bölüme ek sınıf.

## Örnek

```tsx
import { Hero } from "march/landing";
import { arrowRight } from "march/icons";

function Home() {
  return <Hero
    variant="product"
    eyebrow="New: offline mode"
    eyebrowHref="/blog/offline"
    title="Build interfaces that stay fast"
    highlight="stay fast"
    lead="Components run once, signals update only what changed."
    actions={[
      { label: "Get started", href: "/start", iconEnd: arrowRight },
      { label: "Read the docs", href: "/docs" },
    ]}
    note="Free and open source. No card needed."
    media={{ src: "/img/app.png", alt: "The editor with a live preview", width: 1600, height: 1000 }}
  />;
}
```

## Erişilebilirlik ve klavye

Başlık gerçek bir başlıktır (varsayılan `h1`). Çerçeve çubuğunun noktaları ve etiket oku ekran okuyuculardan gizlenir.
Düğmeler normal düğme ya da bağlantıdır ve Tab sırasındadır. Azaltılmış harekette ürün çerçevesi düz kalır.

## Sık yapılan hatalar

- Bir sayfada iki `h1`: sayfanın ilk bloğu olmayan bir hero'ya `level={2}` verin.
- `variant="split"` ya da `"product"` kullanıp `media` vermemek: sahne boş kalır. Aynı şekilde `video` için `video`,
  `parallax` için `layers` gerekir.
- `width` ve `height` olmadan görsel: tip bunları zorunlu kılar; sayfanın zıplamaması için yeri ayırırlar.
- `title` içine uzun bir paragraf yazmak: başlık en büyük ölçekte çizilir; cümleler için `lead` kullanın.
