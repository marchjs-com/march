`skeleton(kind)`, `lazy()`'nin bir bileşen inerken gösterdiği gri, parıldayan yer tutucu şekli üretir. `aria-hidden="true"`
olan tek bir `div.m-lazy-skel.m-lazy-skel-<kind>` elementidir; her türün satırları, sıraları, çubukları ya da alanları
CSS ile çizilir, bu yüzden neredeyse hiçbir maliyeti yoktur. Genellikle kendin çağırmazsın: `lazy({ placeholder: "chart" })`
bunu senin yerine yapar. Kendi yükleme durumunu kurarken March'ınkine benzemesini istersen çağır.

## Ne zaman kullanılır

- `lazy()` için iskelet artı kendi metnini içeren özel bir yer tutucu fonksiyonu: **skeleton**.
- Kendi verin yüklenirken (kod parçası değil) iskelet: **skeleton**; daha ince ayar için `march/ui`'deki `Skeleton`
  bileşeni.

## Parametreler

- `kind` — `"block"` (varsayılan), `"text"`, `"card"`, `"table"`, `"chart"`, `"form"` ya da `"none"`. Şekli sınıf
  soneki belirler. `skeleton`'a verilen `"none"` yine de (biçimsiz) bir element üretir; hiçbir şey göstermemek için
  `lazy()`'de `placeholder: "none"` kullan; o hiç oluşturmaz.

## Dönüş değeri

Bağımsız bir `Element`. JSX'e başka her düğüm gibi koy. Yardımcı teknolojilerden gizlidir; bekleme ekran okuyucu
kullanıcıları için önemliyse kapsayıcıya `aria-busy`'yi kendin ver (`lazy()` bunu kendi yuvasında yapar).

## Örnek

```tsx
import { lazy, skeleton } from "march/lazy";

// a placeholder that shows a table skeleton under a caption
const Orders = lazy(() => import("./Orders.tsx"), {
  placeholder: () => (
    <div>
      <p class="muted">Loading orders…</p>
      {skeleton("table")}
    </div>
  ),
  height: "24rem",
});
```

## Sık yapılan hatalar

- 100 ms gecikmeyi `lazy()` dışında beklemek: gecikme `lazy()` yuvasının CSS'inden (`.m-lazy-slot.is-wait`) gelir; çıplak
  bir iskelet hemen görünür.
- Yükseklik vermemek: boyutu bilinmeyen kapsayıcıda iskelet, yerini tuttuğu içerikten kısa kalabilir. Yeri üst
  öğeyle ayır.
