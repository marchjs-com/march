`getThrottle()`, hız sınırlayıcının şu anda ayarlı olduğu ağı bir `NetProfile` nesnesi olarak döndürür. `setThrottle()`
işlevinin okuma tarafıdır: NetworkThrottle paneli, bir durum çubuğu ya da bir test, kendi durumunu tutmadan "şu an hangi
ağdaymış gibi davranıyoruz?" sorusunu sorabilir.

## Ne zaman kullanılır

- Geçerli ağı göstermek ya da günlüğe yazmak için (`throttleLabel(getThrottle())` ya da kendi metnin).
- Kullanıcının seçimini saklayıp (`localStorage`, adres) sonra `setThrottle()` ile geri koymak için.
- Değişikliğe tepki vermek için `onThrottle()` ile birlikte: ne zaman yeniden okuyacağını o söyler.

## Dönüş değeri

Bir `NetProfile`: `{ offline?, down?, up?, latency? }`. `down` ve `up` kbit/s cinsinden bant genişlikleridir (`null` ya
da yok: sınır yok), `latency` her isteğe eklenen milisaniyedir, `offline: true` bütün istekleri başarısız eder. Boş
nesne `{}` "sınır yok" demektir. Durum `globalThis` üzerinde tutulur (pencere başına bir tane); bu yüzden sayfanın
March'ı ile bir önizlemenin March'ı aynı değeri görür.

Dönen nesne canlı durumun kendisidir: alanlarını değiştirme. Kopyala (`{ ...getThrottle(), latency: 300 }`) ve kopyayı
`setThrottle()`'a ver.

## Örnek

```ts
import { getThrottle, setThrottle, onThrottle, throttleLabel } from "march/ui";

// Remember the chosen network between visits
const saved = localStorage.getItem("net");
if (saved) setThrottle(JSON.parse(saved));
const stop = onThrottle(() => {
  localStorage.setItem("net", JSON.stringify(getThrottle()));
  console.log("network is now", throttleLabel());
});
```

## Sık yapılan hatalar

- Sonucu değiştirmek (`getThrottle().latency = 500`): kimseye haber verilmez, panel güncellenmez. Bunun yerine
  `setThrottle({ ...getThrottle(), latency: 500 })` çağır.
- Reaktif bir okuma beklemek. `getThrottle()` sıradan bir işlevdir, sinyal değildir; `onThrottle()` ile abone ol ya da
  `<NetworkThrottle value={…} />` içine bir sinyal ver.
