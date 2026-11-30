`StatsBand`, bir noktayı kanıtlayan büyük sayılardan oluşan bir sıradır: "12 bin ekip", "%99,9 çalışma süresi", "4,8
ortalama puan". Her rakamın bir etiketi ve isteğe bağlı bir notu vardır. Bant görünüme kayınca sayılar sıfırdan yukarı
sayar ve gözü onlara çeker. Düz, ince çizgilerle bölünmüş (varsayılan) ya da kart olarak gösterilebilir.

## Ne zaman kullanılır

- Sosyal kanıt ya da temel olgular, bir satırda en çok dört tane: **StatsBand**.
- Kendi yerleşiminde tek bir canlı sayı: **Counter** (StatsBand, Counter artı satırdır).
- Dönem düğmeli fiyat rakamları: **Pricing**.
- Eğilimi ve canlı verisi olan pano kutucuğu: **StatTile** (StatsBand her öğe için onu kullanır).

## Nasıl çalışır

Reveal ile giren (her öğe art arda yükselir) bir açıklama listesi (`<dl>`) çizer. Her öğe, terimi etiket ve değeri
`Counter` olan bir `StatTile`'dır.

- **Sayma.** `mode`: `"count"` (varsayılan; bant ilk görününce yukarı sayar), `"roll"` (kilometre sayacı: rakamlar döner)
  ya da `"none"` (son sayı hemen yazılır, hareket yok). `duration` (ms; count için Counter'ın kendi varsayılanı 1600) ve
  `easing` (`"in-out"` gibi bir hareket easing adı; varsayılan `"expo"`) sayımı biçimler.
- **Canlı değerler.** `value` sayı ya da erişimci olabilir. Erişimci değişince rakam yeni değere sayar (ilk seferde 0'dan).
- **Biçimleme.** Her öğe `format` (herhangi bir `Intl.NumberFormat` seçeneği; "12K" için `{ notation: "compact" }` ya da
  para birimi), `decimals` ve `prefix` / `suffix` (metin ya da düğüm; örn. `"%"`, `"+"`) verebilir. Sayılar geçerli dili
  kullanır.
- **Görünüm.** `variant`: `"plain"`, `"divided"` (varsayılan) ya da `"cards"`. `note`, etiketin altında küçük bir ipucu
  satırıdır.
- **Azaltılmış hareket.** Rakamlar son değerlerini hemen gösterir.

## Prop'lar

- `items` — `{ value, label, note?, format?, decimals?, prefix?, suffix? }` dizisi. `value` sayı ya da `() => number`.
- `variant` — `"plain"` · `"divided"` · `"cards"`.
- `mode` — `"count"` · `"roll"` · `"none"`.
- `duration`, `easing` — tüm rakamlar için ortak.
- `reveal` — Reveal seçenekleri ya da girişsiz için `false` (rakamlar yine sayar).
- `class` — listeye ek sınıf.

## Örnek

```tsx
import { StatsBand, SiteSection } from "march/landing";

function Proof() {
  let $teams = 12000;
  return <SiteSection tone="muted" title="Trusted by teams everywhere">
    <StatsBand
      variant="cards"
      items={[
        { value: () => $teams, label: "teams", note: "and growing", format: { notation: "compact" }, suffix: "+" },
        { value: 99.9, decimals: 1, suffix: "%", label: "uptime" },
        { value: 4.8, decimals: 1, label: "average rating", prefix: "★ " },
      ]}
    />
  </SiteSection>;
}
```

## Erişilebilirlik ve klavye

Her etiketin terim, her rakamın açıklama olduğu bir `<dl>`'dir; yardımcı teknoloji "teams: 12K" diye okur. Bantta
etkileşimli bir şey yoktur.

## Sık yapılan hatalar

- `"12k"` gibi metin değer vermek: sayıyı ver ve biçimle (`notation: "compact"`); böylece sayma çalışır.
- `%`'yi `format` içinde metin olarak yazmak: `suffix: "%"` ya da `format: { style: "percent" }` kullan (50 % için 0.5
  bekler).
- Tek satırda çok rakam: sarar; yaklaşık dörtte tut.
- `reveal={false}` ile hiç animasyon olmamasını beklemek: sayılar yine sayar; bunun için `mode="none"` kullan.
