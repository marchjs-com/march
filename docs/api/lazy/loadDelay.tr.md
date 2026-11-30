`loadDelay()`, `setLoadDelay`'in her `lazy()` bileşeni ve rota parçası yüklemesinden önce koyduğu yapay gecikmeyi
milisaniye olarak döndürür. `0` gecikme yok demektir ve normal durumdur. Bir demo ya da test aracının geçerli "yavaş ağ"
ayarını göstermesi ya da değiştirdikten sonra geri yüklemesi için vardır.

## Ne zaman kullanılır

- Geliştirici panelinde geçerli ayarı göstermek ya da bir test değiştirmeden önce kaydetmek: **loadDelay**.
- Değiştirmek: **setLoadDelay**.

## Nasıl çalışır

Her çağrıda modül düzeyindeki düz bir sayıyı döndürür. **Sinyal değildir**: değişikliği takip etmesi gereken arayüz,
`setLoadDelay` çağrısının yanında kendi sinyalini tutmalı (ya da değeri her değişiklikten sonra okumalı). Değer `0` ile
başlar, `setLoadDelay(ms)` ile (tam sayı, asla negatif değil) ayarlanır ve `runLoad` her yüklemeden önce kullanır.

## Dönüş değeri

Milisaniye cinsinden sayı; kapalıysa `0`.

## Örnek

```ts
import { loadDelay, setLoadDelay } from "march/lazy";

// run a check under a simulated slow network and put the old setting back afterwards
export async function withSlowLoads<T>(ms: number, run: () => Promise<T>): Promise<T> {
  const before = loadDelay();
  setLoadDelay(ms);
  try {
    return await run();
  } finally {
    setLoadDelay(before);
  }
}
```

## Sık yapılan hatalar

- JSX'te reaktif değer beklemek: `setLoadDelay` çağrılınca güncellenmez.
- Sıfırdan büyük değeri ağın yavaş olduğu sanmak: yalnızca yapay gecikmeyi bildirir.
