`PeriodNav`, takvim benzeri bir görünümü zamanda ileri geri götüren küçük "önceki · bugün · sonraki" denetimidir: bir
ay ızgarasının üstündeki oklar, haftalık bir planlayıcının çubuğu, aylık bir raporun dönem değiştiricisi. Dönemin ne
olduğunu (gün, hafta, çeyrek) bilmez; yalnız düğmeleri çizer ve senin fonksiyonlarını çağırır, yani "önceki"nin ne
demek olduğuna sen karar verirsin. Başlık yokken üç düğme bitişik durur; `title` verilince dönemin adı ("Kasım 2026")
okların arasına girer ve Bugün düğmesi sonraki okun arkasına geçer.

## Ne zaman kullanılır

- Bir tarih aralığını geri ve ileri adımlamak, istersen bugüne dönmek: **PeriodNav**.
- Tarih seçmek: **DatePicker** / **Calendar** (Calendar ay satırında zaten PeriodNav kullanır).
- Tam bir haftalık ya da günlük program: kendi PeriodNav'ını çizen **Scheduler**.
- Numaralı sonuç sayfaları arasında gezinmek: **Pagination**.

## Nasıl çalışır

PeriodNav bir kez çalışır ve iki `IconButton` ok ile, `onToday` verirsen "Today" için bir `Button` taşıyan bir
`ButtonGroup` (`role="group"`) döndürür. Durum tutmaz: dönem senin sinyalinde yaşar, verdiğin başlık onu gösterir.

- **Sıra.** Başlık yokken: önceki, bugün, sonraki; tek bir denetimde bitişik (`attached` varsayılanı `true`). Başlık
  varken: önceki, başlık, sonraki, bugün; ayrı düğmeler (`attached` varsayılanı `false`).
- **Sağdan sola.** RTL yazıda (uygulamanın `dir()`'i ya da `rtl` prop'u) hazır oklar yer değiştirir; böylece "önceki"
  okuma yönünde yine geriyi gösterir. Kendi `prevIcon` / `nextIcon`'un verildiği gibi çizilir.
- **Sınırlar.** `prevDisabled` / `nextDisabled` (değer ya da erişimci) ilk ya da son dönemde bir oku kapatır.
- **Metinler.** Her metin `labels`'tan gelir (her biri metin ya da erişimci), yoksa çevrilen varsayılanlara düşer:
  "Period", "Previous", "Today", "Next". `today` prop'u Bugün düğmesinin içeriğini değiştirir ya da `false` ile düğmeyi
  kaldırır.
- **Ana bileşenler.** `partClass` tek bir parçaya (`prev`, `next`, `today`, `title`) sınıf ekler; içinde PeriodNav
  kullanırken kendi sınıf adlarını koruyan bir bileşen için.

## Prop'lar

- `onPrev`, `onNext` — `() => void`, oklar çağırır. Zorunlu.
- `onToday` — Bugün düğmesi çağırır; düğme yalnız bu verilince vardır.
- `today` — `false` Bugün düğmesini kaldırır; metin, düğüm ya da `() => node` içeriği olur.
- `title` (ya da `children`) — oklar arasındaki dönem adı: metin, düğüm ya da erişimci.
- `labels` — `{ group?, previous?, today?, next? }`: grubun adı, okların erişilebilir adları, Bugün metni.
- `prevIcon`, `nextIcon` — oklar yerine içerik (ikon, metin ya da düğüm).
- `arrows` — `false` iki oku da kaldırır (başlık ve Bugün kalır).
- `prevDisabled`, `nextDisabled` — bir oku kapatır (boolean ya da erişimci). Varsayılan `false`.
- `rtl` — ok yönünü zorlar; varsayılan uygulamanın yönüdür.
- `attached` — düğmeleri tek denetimde birleştirir. Varsayılan: başlık yokken `true`, varken `false`.
- `size` — okların boyu: `"sm"` ya da `"md"` (varsayılan).
- `partClass` — `{ prev?, next?, today?, title? }`, parçalara ek sınıflar.
- `class` — gruba eklenen sınıf. Vurgu rengi `m:color`'dan gelir.

## Örnek

```tsx
import { PeriodNav } from "march/ui";

function MonthHeader(props: { min: Date }) {
  let $month = new Date(2026, 10, 1);
  const shift = (n: number) => { $month = new Date($month.getFullYear(), $month.getMonth() + n, 1); };
  const name = () => $month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  return <PeriodNav
    title={<h2 aria-live="polite">{name()}</h2>}   // a live heading announces the new month
    onPrev={() => shift(-1)}
    onNext={() => shift(1)}
    onToday={() => { const now = new Date(); $month = new Date(now.getFullYear(), now.getMonth(), 1); }}
    today="This month"
    prevDisabled={$month <= props.min}           // stop at the first month with data
    labels={{ group: "Month", previous: "Previous month", next: "Next month" }}
  />;
}
```

## Erişilebilirlik ve klavye

"Period" (ya da `labels.group`) adlı bir `group`'tur. Oklar erişilebilir adlı ikon düğmeleridir ("Previous" / "Next"
ya da seninkiler), Bugün bir metin düğmesidir; hepsi Tab sırasındaki yerel düğmelerdir, Enter ve Space ile çalışır,
devre dışı ok atlanır. Başlık düz içeriktir: dönem değişikliğinin duyurulması gerekiyorsa başlığı canlı bölge yap
(örnekteki gibi) — Calendar böyle yapar. Sağdan sola yazıda oklar öbür yöne bakar, "önceki" ise okuma sırasında yine
ilk gelir.

## Sık yapılan hatalar

- `onToday` olmadan `today="Bugün"` vermek: düğme yalnız `onToday` verilince vardır.
- PeriodNav'ın tarih hesaplamasını beklemek: yalnız `onPrev` / `onNext`'i çağırır; dönemi sen kaydırırsın.
- `prevIcon` / `nextIcon` olarak ok ikonları verip RTL'de dönmelerini beklemek: kendi ikonların yer değiştirmez.
  Yönü kendin seç ya da hazır okları kullan.
- Dönem adını `labels`'a koymak: görünen ad `title`'a gider; `labels` düğmelerin adlarıdır.
