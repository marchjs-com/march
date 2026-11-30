`syncGroup(name)`, eşgüdümlü imleç çizgisinin (crosshair) arkasındaki sinyali döndürür. Aynı `sync="ad"` prop'unu alan
grafikler bu tek sinyali paylaşır: işaretçi bir grafiğin üzerinde gezerken o grafik bulunduğu x konumunu yazar, gruptaki
diğer tüm grafikler de aynı x'te kendi imleç çizgisini ve ipucunu çizer. Aynı zaman aralığını gösteren fiyat, hacim ve
gösterge grafiklerini hizalamanın yolu budur.

## Ne zaman kullanılır

- Yalnızca grafiklerin birlikte hareket etmesini istiyorsan `sync` prop'unu ver (`<LineChart sync="market" … />`).
  `syncGroup`'u grafikler kendileri çağırır; senin çağırmana gerek yok.
- Grafik olmayan bir şeyin imleci izlemesini ya da sürmesini istiyorsan (üzerinde gezilen x'in satırını vurgulayan tablo,
  "imleçteki değer" yazısı, özel bir grafik): `syncGroup("market")` çağır, sinyali oku ya da yaz.
- Bir sayfa bölgesi için tek imleç yeter; birbirinden bağımsız grafik kümelerine ayrı ad ver.

## Nasıl çalışır

Bir adla yapılan ilk çağrı sinyali (ilk değer `null`) üretir ve modül düzeyinde bir haritada tutar; aynı adla sonraki
çağrılar aynı sinyali döndürür, yani iki taraf birbirine bağlanmadan buluşur. Sinyalin değeri `null` (kimse üzerinde
gezmiyor) ya da bir `SyncAt`'tir:

- `from` — imleci hareket ettiren grafiğin kimliği. Bir grafik `from` değeri kendi kimliği olan değerleri yok sayar; böylece
  işaretçinin zaten çizdiği imlecin üstüne ikinci bir imleç çizmez.
- `x` — konum: zaman ekseninde epoch milisaniye, doğrusal eksende sayı, band ekseninde kategori adı. Aynı gruptaki
  grafikler aynı türden x kullanmalıdır.

Grafikler işaretçi hareket ederken sinyali yazar; işaretçi ayrılınca (yazan kendileriyse) `null`'a döndürür. Gruplar sayfa
ömrü boyunca yaşar; adlar hiç temizlenmez.

## Parametreler

- `name` — grup adı (herhangi bir metin). Aynı ad, aynı sinyal.

## Dönüş değeri

Bir `Signal<SyncAt | null>`: okumak için çağır (`syncGroup("a")()`), yazmak için `.set(…)`, abone olmadan okumak için
`.peek()`. Bir etki ya da JSX içinde okursan imleci izler.

## Örnek

```tsx
import { LineChart } from "march/ui";
import { syncGroup } from "march/charts";

type Row = Record<string, number>;

function Dashboard(props: { price: Row[]; volume: Row[] }) {
  const at = syncGroup("market");
  return <div>
    {/* both charts show a crosshair at the same time */}
    <LineChart data={props.price} x="t" y="close" sync="market" />
    <LineChart data={props.volume} x="t" y="volume" sync="market" />
    {/* a read-out that follows the crosshair: null while nobody hovers */}
    <p>{at() ? new Date(Number(at()!.x)).toLocaleTimeString() : "Hover a chart"}</p>
    <button on:click={() => at.set({ from: "me", x: Date.now() })}>Jump to now</button>
  </div>;
}
```

## Sık yapılan hatalar

- Grafiklere farklı `sync` adı vermek (ya da birine hiç vermemek) ve birbirini izlemesini beklemek: ad birebir aynı olmalı.
- `from` olarak bir grafiğin kimliğini yazmak: o grafik değeri yok sayar. Kendi etiketini kullan.
- Bir grupta farklı x türlerini karıştırmak (zaman grafiği ile kategori grafiği): sayılar iki eksende aynı anlama gelmez.
