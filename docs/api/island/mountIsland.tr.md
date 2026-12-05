`mountIsland`, bir March bileşenini March'ın sahibi olmadığı bir sayfanın tek bir öğesine yerleştirir: bir React ya da
Next.js uygulaması, bir Vue ya da Svelte uygulaması, sunucuda çizilmiş bir sayfa. Sayfanın geri kalanı kendi
framework'ünde kalır; öğenin içinde March her zamanki gibi çizer ve günceller. Bir uygulamayı March'a parça parça
taşımanın ya da yeniden yazmadığınız bir uygulamada tek bir March bileşenini (grafik, editör, tablo) kullanmanın yolu
budur.

## Ne zaman kullanılır

- Taşırken: bir bileşeni `march convert` ile çevirin, eskisinin yerine bağlayın, gerisini olduğu gibi bırakın.
- Başka bir framework ile yazılmış bir uygulamada ağır ya da etkileşimli tek bir March parçası (veri tablosu, fotoğraf
  editörü).
- React'ten `reactIsland` bunu bir React bileşenine sarar; başka her koddan `mountIsland`'ı kendiniz çağırın.

## Nasıl çalışır

`mountIsland(Comp, el, props)`, `Comp`'u `el` içine çizer ve `{ el, update, unmount }` döndürür. Her prop kendi
sinyalinde tutulur ve bileşen canlı prop'lar alır; böylece `update({ data })` yalnız o prop'u değiştirir ve ağacın
yalnız `props.data`'yı okuyan yerleri yeniden çizilir: bileşen yeniden çalışmaz. Bağlarken verilmeyen bir prop da
canlıdır (`update` ayarlayana dek `undefined` okunur). Fonksiyonlar olduğu gibi geçer; böylece bir geri çağırma prop'u
(`onSelect`) barındıran framework'e ulaşır. `unmount()` ağacı kaldırır; efektlerini, zamanlayıcılarını ve
dinleyicilerini temizler; ondan sonra `update` görünür bir şey yapmaz.

Öğe adanındır: barındıran framework'ün içine çocuk çizmesine izin vermeyin.

## Örnek

```ts
import { mountIsland } from "march/island";
import { SalesChart } from "./SalesChart.tsx"; // a March component

const el = document.getElementById("sales")!;
const chart = mountIsland(SalesChart, el, { rows: [], onSelect: (row: unknown) => console.log(row) });

// later, from the host app's own state handling
chart.update({ rows: await fetch("/api/sales").then((r) => r.json()) });

// when the host removes that part of the page
chart.unmount();
```

## Sık yapılan hatalar

- Her değişiklikte `mountIsland`'ı yeniden çağırmak: ikinci bir ağaç bağlar. Bunun yerine `update` çağırın.
- Barındıran taraf öğeyi kaldırdığında `unmount`'u unutmak: March efektleri çalışmaya devam eder.
- Barındıran framework'ün öğelerini (React children, Vue VNode'ları) prop olarak vermek: March onları çizemez; veri ve
  geri çağırmalar verin.
