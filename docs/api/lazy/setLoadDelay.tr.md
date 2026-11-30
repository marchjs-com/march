`setLoadDelay(ms)`, her `lazy()` bileşeni ve rota parçası yüklenmeden önce yapay bir bekleme ekler. Demolar ve testler
içindir: 1500'lük bir gecikmeyle iskeletleri, ilerleme çizgisini ve belirme animasyonunu, hızlı geliştirme makinende bile
yavaş 3G'deki bir ziyaretçinin göreceği gibi görürsün. Yalnızca `runLoad`'dan geçen yüklemeleri (`lazy()` ve rotalar)
etkiler; kendi `fetch` ya da `march/net` çağrılarını etkilemez.

## Ne zaman kullanılır

- Yer tutucuları, `height` ayırmalarını ve yükleme durumlarını önizlemek ya da test etmek: **setLoadDelay**.
- Yavaş ağı daha eksiksiz taklit etmek (bant genişliği, hatalar): ağ kısma araçları; bu yalnızca bir gecikmedir.
- Üretim kod yollarında asla.

## Parametreler

- `ms` — her yüklemeden önce beklenecek milisaniye. Tam sayıya kırpılır, negatif değerler `0` olur. `0` gecikmeyi kapatır.

## Dönüş değeri

Yok. Geçerli değeri `loadDelay()` ile oku. Ayar geneldir ve sonradan başlayan yüklemelere uygulanır; zaten bekleyenler
değişmez.

## Örnek

```ts
import { setLoadDelay, lazy } from "march/lazy";

// in a dev-only playground: make every lazy part take 2 s so the skeleton can be designed
if (import.meta.env?.DEV) setLoadDelay(2000);

const Chart = lazy(() => import("./Chart.tsx"), { placeholder: "chart", height: "16rem" });
```

## Sık yapılan hatalar

- Demodan sonra ayarı açık bırakmak: `setLoadDelay(0)` çağırana kadar her tembel parça ve rota yavaş kalır.
- Önbellekteki parçada daha az bekleme beklemek: gecikme önbellekte olsun olmasın her yüklemeye eklenir.
