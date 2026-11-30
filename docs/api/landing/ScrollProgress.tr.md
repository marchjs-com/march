`ScrollProgress`, sayfa ya da tek bir makale okundukça dolan ince bir çubuktur. Genelde görüntü alanının üstüne
sabitlenir (blog yazısında okuma ilerlemesi şeridi) ama yerleşimin içine de konabilir. Dolgu marka gradyanı ya da tek
vurgu rengidir; ekran okuyucular aynı bilgiyi değeri okunan yüzde olan bir ilerleme çubuğu olarak alır.

## Ne zaman kullanılır

- "Makalenin neresindeyim?": **ScrollProgress**; çevresinde başka içerik olan uzun sayfalarda `target`'ı makaleye ver.
- Görev ya da yükleme ilerlemesi: **Progress** (değerini senin kontrol ettiğin gerçek bir değeri vardır).
- Kaydırırken parçaları yanan bölüm: **Roadmap**, **ScrollStory**.

## Nasıl çalışır

`line` varyantlı bir `Progress`'tir; dolgusunu hareket çekirdeğinin `scrollIndicator`'ı sürer: satır başından (RTL'de
sağdan) tama doğru bir transform ölçeği, yani yerleşim maliyeti yoktur.

- **Ne ölçülür.** `target` yoksa tüm sayfanın kaydırması. `target={() => document.querySelector(".post")}` ile (bir işlev; çubuk yerleştikten
  sonra okunur) o elementin geçişi: makale görüntü alanı aralığına girmeye başlarken çubuk boştur, bitişinde doludur
  (geçişin %12–%88 aralığı; çubuk sondan biraz önce tamamlanır).
- **Erişilebilirlik değeri.** İkinci bir dinleyici ilerlemeyi tam yüzdeye yuvarlar ve yalnız değişince `progressbar`
  değerine yazar (bir sayfada yaklaşık 100 güncelleme).
- **Konum.** `fixed` (varsayılan) çubuğu üste sabitler; `inline` koyduğun yere yerleştirir ve ayrıca yolu çizer.
- **Temizlik.** Dinleyiciler bir mikro görevde başlar ve sahiple birlikte kaldırılır. Çubuk ondan önce kaldırılırsa hiçbir
  şey başlamaz.

## Prop'lar

- `target` — `() => Element | null`; sayfa yerine bu elementi ölç.
- `position` — `"fixed"` (varsayılan) ya da `"inline"`.
- `paint` — `"gradient"` (varsayılan, marka renkleri) ya da `"accent"`.
- `size` — çubuk yüksekliği, px, varsayılan 3.
- `color` — bir tema renk token'ı; `paint`'in önüne geçer.
- `label` — erişilebilir ad, varsayılan "Reading progress" (çevrilir).
- `class` — çubuğa ek sınıf.

## Örnek

```tsx
import { ScrollProgress } from "march/landing";

function Post(props: { title: string; children?: unknown }) {
  return <>
    {/* fills while this article scrolls past, not the whole page */}
    <ScrollProgress target={() => document.querySelector(".post")} size={4} label="Reading progress" />
    <article class="post">
      <h1>{props.title}</h1>
      {props.children}
    </article>
  </>;
}

// the simplest form: a gradient bar for the whole page
const Page = () => <><ScrollProgress /><main>…</main></>;
```

## Erişilebilirlik ve klavye

Çubuk, erişilebilir adı (`label`) ve 0–100 değeri olan bir `progressbar`'dır. Odaklanmaz, klavye davranışı yoktur. Yalnız
ölçeklendiği için azaltılmış harekette de gösterilir ve güncellenir.

## Sık yapılan hatalar

- Bir sayfada iki sabit çubuk: üstte üst üste biner.
- `target`'ı element olarak vermek: element ancak yerleştikten sonra var olduğundan bir işlevdir, `() => element`.
- Sayı prop'u beklemek: değeri veremezsin; denetimli değer için `Progress` kullan.
- Yapışkan bir `SiteNav` altında sabit çubuk: nav örtüyorsa CSS'inde `z-index` / kaydırma ayarla.
