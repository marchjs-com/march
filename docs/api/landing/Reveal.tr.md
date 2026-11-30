`Reveal`, içeriğin birden belirmek yerine "gelmesini" sağlar. Bir bloğu onunla sararsın; blok görüntü alanına
kayana kadar çocukları görünmezdir, sonra (soluk, yükselen, inen, yandan kayan, ölçeklenen, bulanık ya da 3B çevrilen
bir efektle) art arda girerler. Neredeyse tüm landing bileşenlerinin girişinin (Pricing, ProjectGrid, StatsBand,
SectionHead …) arkasındaki yapı taşıdır; kendi bölümlerinde doğrudan kullanabilirsin.

## Ne zaman kullanılır

- Kullanıcı aşağı kaydırdıkça girmesi gereken kart, liste öğesi ya da paragraf grubu: **Reveal**.
- Zaten elindeki bir elementte, sarmalayıcı olmadan aynı efekt: **`revealOnScroll`** eylemi
  (`<ul use:revealOnScroll={…}>`).
- Bir kez oynamak yerine kaydırma konumunu izleyen efekt: `scrub`.
- Paralaks ya da sabitlenmiş hikâye: **Parallax**, **ScrollStory**; Reveal yalnızca içeri getirir.
- Sonradan değişen bir şeyin animasyonu (listeye eklenen öğe): **`<For animate>`**; Reveal ilk görünüşte bir kez çalışır.

## Nasıl çalışır

`Reveal` bir sarmalayıcı (`<div class="m-reveal-box">` ya da `as` etiketi) çizer, içine içeriğini koyar ve üzerinde
bir kez `revealOnScroll` başlatır. Sarmalayıcı `m-reveal` sınıfını alır; `is-pending` iken CSS çocukları gizler
(opacity 0), böylece animasyondan önce görüntü titremez.

- **Tetikleme.** Blok görüntü alanına yaklaşık %8 girince (alttan −%8 `rootMargin`, eşik 0.08) her hedef hareket
  motoruyla (yalnız opacity, transform, filter; yerleşim yok) `delay + sıra * stagger` gecikmesiyle canlandırılır. Sonra
  `is-revealed` konur ve animasyon bir daha tekrarlanmaz.
- **Hedefler.** Varsayılan: doğrudan çocuklar. `self` sarmalayıcının kendisini canlandırır (arka arkaya gecikme yok).
  `select` bir seçiciye uyan alt öğeleri canlandırır (ızgaradaki kartlar); bunlar açılana dek kendi sınıflarıyla
  gizlenir.
- **Efektler.** `up` (alttan yükselir), `down`, `start` / `end` (satır başından / sonundan kayar; RTL'de aynalanır),
  `fade`, `scale` (%92'den), `blur`, `flip` (eğilerek girer) ya da `none`. Kendi anahtar karelerin için `{ from, to }`
  ver.
- **Scrub.** `scrub` ile hiçbir şey kendi başına oynamaz; efekt kaydırmaya bağlanır (blok görüntü alanının ilk %45'ini
  geçerken 0'dan 1'e), çocuklar birbirinin biraz ardından. Kaydırma zaman çizelgesi yalnız scrub'lı reveal için yüklenir.
- **Azaltılmış hareket.** İçerik anında gösterilir (animasyon yok, gizlenen yok).
- Temizlik otomatiktir: sahip yok edilince gözlemci durdurulur.

## Prop'lar

- `effect` — yukarıdaki adlardan biri, `"none"` ya da `{ from, to }`. Varsayılan `"up"`.
- `easing` — hareket motoru easing adı ya da CSS easing; varsayılan `"expo"`.
- `stagger` — çocuklar arası ms, varsayılan 70; `0` hepsini birden oynatır.
- `delay` — ilkinden önceki ms, varsayılan 0.
- `duration` — ms, varsayılan 720.
- `distance` — up / down / start / end için px, varsayılan 28.
- `scrub` — kaydırmayı izler.
- `self` — çocukları değil sarmalayıcıyı canlandırır.
- `select` — canlandırılacak alt öğelerin CSS seçicisi.
- `as` — sarmalayıcı etiketi, varsayılan `div`. `class` — ek sınıf.
- `children` — içerik. Diğer öznitelikler (`id`, `style`, `data-*`, `aria-*`) sarmalayıcıya gider.

## Örnek

```tsx
import { Reveal } from "march/landing";
import { Card } from "march/ui";

function Features() {
  return <>
    {/* three cards rise one after another when the row scrolls into view */}
    <Reveal effect="up" stagger={90} class="feature-row">
      <Card>Fast</Card>
      <Card>Small</Card>
      <Card>Accessible</Card>
    </Reveal>

    {/* one block that blurs in from the inline start, after a short pause */}
    <Reveal self effect="blur" delay={120} as="section" aria-label="About">
      <p>We build tools people enjoy.</p>
    </Reveal>

    {/* your own keyframes */}
    <Reveal effect={{ from: { opacity: 0, transform: "rotate(-8deg)" }, to: { opacity: 1, transform: "rotate(0deg)" } }}>
      <h2>Hello</h2>
    </Reveal>
  </>;
}
```

## Erişilebilirlik ve klavye

Reveal yalnız opacity ve transform'u değiştirir; rol eklemez, odak sırasını bozmaz. Gizli çocuklar görsel olarak
saklanır, kaldırılmaz; ekran okuyucu yine okur. `prefers-reduced-motion: reduce` varken her şey hemen görünür.
Zorunlu bilgiyi kaydırmaya bağlı bir efektin arkasına saklama.

## Sık yapılan hatalar

- Tek büyük elementi sarıp art arda giriş beklemek: gecikme çocuklar arasındadır; tek blok için `self` kullan ya da
  parçaları ayrı çocuklar yap.
- `select` verip doğrudan çocukların da canlanmasını beklemek: `select` ile yalnız eşleşenler canlanır.
- İlk ekranda zaten görünen içerik için Reveal kullanmak: yüklemede yine bir kez oynar; `effect="none"` ver ya da
  kullanma.
- Her kaydırmada yeniden oynamasını beklemek: bir kez çalışır; kaydırmaya bağlı hareket için `scrub` kullan.
