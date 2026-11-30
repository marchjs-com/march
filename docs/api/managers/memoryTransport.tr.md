`memoryTransport(size?)`, en son günlük kayıtlarını bellekte tepkisel bir liste olarak tutan bir günlük taşıyıcısıdır
(transport). Taşıyıcı, `logger()`'ın her kaydı gönderdiği yerdir (konsol, sunucu, tampon); bu, uygulamanın kendi
günlüğünü gösterebilmesi için vardır: bir hata ayıklama paneli, son 100 satırı ekleyen bir "hata bildir" penceresi ya da
neyin günlüğe yazıldığını denetleyen bir test.

## Ne zaman kullanılır

- Son günlükleri arayüzde göstermek ya da hata raporuna eklemek: `memoryTransport`.
- Kayıtları tarayıcı konsolunda görmek: `consoleTransport()`.
- Kayıtları sunucuya göndermek: `beaconTransport(url)`.
- Birlikte kullanılabilirler: `configureLog({ transports: [...] })`'a birden çok taşıyıcı ver.

## Parametreler

- `size`: tutulacak kayıt sayısı. Varsayılan `100`. Daha eski kayıtlar atılır.

## Dönüş değeri

Bir `Transport` (`name: "memory"` ve `write` içerir) ve ek olarak:

- `entries()`: `readonly LogEntry[]` döndüren tepkisel erişimci, en yeni başta. `LogEntry` alanları: `level`, `scope`,
  `msg`, `data?`, `at` (epoch'tan ms) ve `seq` (artan sayı).
- `clear()`: listeyi boşaltır.

## Nasıl çalışır

`write(e)` sinyale hemen dokunmaz; kaydı başa ekleyip `size`'a kırpan bir mikro görev kuyruğa koyar. Böylece bir bağlama
ya da etki içinde yapılan günlük çağrısı, aynı bağlamın okuduğu bir sinyale yazmaz. Sonuç olarak `entries()` günlük
çağrısından bir an sonra güncellenir, eşzamanlı değil. Listedeki kayıtlar logger'ın düzey ve gizleme (redaction)
süzgecinden zaten geçmiştir.

## Örnek

```tsx
import { configureLog, consoleTransport, memoryTransport, logger } from "march/managers";

const mem = memoryTransport(200);
configureLog({ level: "debug", transports: [consoleTransport(), mem] });

logger().child("checkout").warn("slow payment", { ms: 4200 });

export function LogPanel() {
  return (
    <ul>
      <For each={mem.entries}>{(e) => <li>{e().level} [{e().scope}] {e().msg}</li>}</For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Her çağrıda ya da çizimde yeni bir `memoryTransport()` üretmek: tek örnek tut ve yapılandırmaya koy.
- Günlüğe yazdıktan hemen sonra aynı tick'te `entries()` okuyup yeni kaydı beklemek (kayıt mikro görevde gelir).
- Günlük yazdıktan sonra `configureLog` çağırmak: yapılandırma logger örneğini kapatır; önceki kayıtlar yeni
  taşıyıcıya aktarılmaz.
