`connectLive(feed, push, onError?)`, bir canlı altyazı kaynağına bağlanır ve her iletiyle `push` çağırır. Almanın üç olağan yolunu gizler: bir WebSocket, sunucu gönderimli olay akışı ya da elinizde olan bir şey (bir asenkron yinelenebilir ya da geri çağrı). Dinlemeyi durduran bir işlev döndürür.

## Ne zaman kullanılır

- Bir yayın ya da toplantı için canlı altyazı; iletileri `rollLines()` katlar.
- Yuva, olay akışı ve bir sınama akışı için aynı kodu kullanmak.
- `CaptionOverlay` bunu `live` prop'u için zaten yapar; özel bir yüzey için kendiniz çağırın.

## Parametreler

- `feed`: metin adres (`ws:` ya da `wss:` WebSocket; `sse:/yol` ya da `http(s)` adresi olay akışı), `LiveCue | string` değerlerinin asenkron yinelenebiri ya da kendinizin sürdüğü `(push) => void | stop` işlevi.
- `push`: her iletiyle `LiveCue | string` olarak çağrılır. Metin iletiler JSON ise JSON olarak ayrıştırılır.
- `onError`: bağlanma ya da okuma başarısız olunca çağrılır.

## Dönüş değeri

Bir durdurma işlevi. Görünüm gidince çağırın; ondan sonra bir şey gönderilmez. Ağ kısmı (`march/net`) yalnız bir adres verildiğinde yüklenir; geri çağrı ya da yinelenebilir kaynak ağ kodu eklemez.

## Örnek

```tsx
import { type LiveLine } from "march/ui";
import { connectLive, rollLines } from "march/player";

let lines: LiveLine[] = [];

const stop = connectLive(
  "wss://example.com/captions",
  (m) => { lines = rollLines(lines, m, 2); render(lines); },
  (e) => console.warn("live captions failed", e),
);

// when the view goes away
stop();
```

## Sık yapılan hatalar

- Durdurma işlevini hiç çağırmamak: bileşen gittikten sonra yuva açık kalır.
- Yeniden bağlanma beklemek: bir kez bağlanır; kopan bağlantı `onError` ile bildirilir.
