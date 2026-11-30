`onLoad(fn)`, March'ın genel yükleme akışına abone olur: uygulamanın yaptığı her ağ yüklemesi için bir `"start"`, bir
`"end"` olayı. Buna sayfa ve `lazy()` parçaları, `march/net` HTTP istekleri, `fetchJson`, `march/ai` çağrıları, tema
dosyaları ve `trackLoad` / `beginLoad` ile duyurduğun her şey dahildir. Üstte ilerleme çubuğu, "kaydediliyor…" göstergesi
ya da yükleme günlüğü yapmak için her özelliğe dokunmadan tek yer burasıdır.

## Ne zaman kullanılır

- Genel meşgul göstergesi, istek günlüğü, yavaş yükleme analitiği: **onLoad**.
- Bir dinleyicide yalnızca "şu an bir şey yükleniyor mu?": **loadsActive**.
- March dışı kod (düz bir betik, devtools): `window` üzerindeki `march:load` olayını dinle; aynı olayı `detail` içinde
  taşır.

## Nasıl çalışır

`fn` bir dinleyici kümesine eklenir; dönen fonksiyon onu çıkarır. Her olay bir `LoadEvent`'tir: `type` (`"start"` ya da
`"end"`), `id` (başlangıçla bitişi eşler), `kind`, `key`, `background`, `active` (hâlâ çalışan yüklemeler, arka plandakiler
sayılmaz) ve `"end"` olayında `ok`, `error`, `ms`. Bir dinleyici hata fırlatırsa hata eşzamansız olarak yeniden
fırlatılır, diğer dinleyiciler yine çalışır. `onLoad` reaktif değildir: düz bir geri çağrı akışıdır. Arayüzde göstermek
için ihtiyacın olanı bir sinyale kopyala.

## Parametreler

- `fn` — her `LoadEvent` ile çağrılır.

## Dönüş değeri

Dinlemeyi bırakan fonksiyon. Bileşen temizlenirken çağır (`onCleanup(off)`).

## Örnek

```tsx
import { onLoad } from "march/lazy";
import { onCleanup } from "march";

function TopBar() {
  let $busy = false;
  // `active` excludes background loads such as version polls
  const off = onLoad((e) => { $busy = e.active > 0; });
  onCleanup(off);
  return <div class="top-bar" data-busy={$busy} />;
}
```

## Sık yapılan hatalar

- Bileşenden abonelikten hiç çıkmamak: bileşen gittikten sonra dinleyici (ve sinyalin) yaşamaya devam eder.
- `"start"` olayını başarı garantisi saymak: `"end"` olayındaki `ok`'a bak.
