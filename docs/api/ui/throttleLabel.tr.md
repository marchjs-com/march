`throttleLabel(profile?)`, bir ağın kısa adını döndürür: eşleştiği hazır ayarın adı ("4G", "Çevrimdışı") ya da kendi
ayarlarının özeti (`"1.2 Mb/s · 300 ms"`: gelen hız ve gecikme). Bir durum çubuğu, sekme başlığı ya da bir testin hangi
ağda koştuğunu söyleyen günlük satırı için kullan.

## Parametreler

- `profile` — bir `NetProfile`. Varsayılan: `getThrottle()`, yani şimdiki ağ.

## Dönüş değeri

Bir dize.

- Profil `NET_PRESETS`'ten biriyle aynıysa (aynı çevrimdışı bayrağı, down, up ve latency) o ayarın `label`'ıdır.
  Çevrimdışı ayar çeviri sisteminden geçer (`Offline` → `Çevrimdışı`); diğer etiketler ayarın kendi metnidir.
- Değilse `"<down> · <latency> ms"`; gelen hız `formatSpeed()` ile yazılır (sınırsızsa `∞`), gecikme yoksa `0`. Giden
  hız metne girmez.

## Örnek

```ts
import { throttleLabel, setThrottle, getThrottle } from "march/ui";

setThrottle({ down: 9000, up: 1500, latency: 60 });
console.log(throttleLabel());                       // the label of the "4g" preset
setThrottle({ down: 1200, up: 300, latency: 300 });
console.log(throttleLabel());                       // "1.2 Mb/s · 300 ms"
console.log(throttleLabel({ offline: true }));      // "Offline" (translated)
```

## Sık yapılan hatalar

- Kararlı bir tanımlayıcı sanmak: metin çevrilebilir ya da bir ayarın adı değişebilir. Bir kimliğe ihtiyacın varsa
  profilin sayılarını karşılaştır.
- Özel metinde yükleme hızı beklemek: yalnızca gelen hız ve gecikme gösterilir.
