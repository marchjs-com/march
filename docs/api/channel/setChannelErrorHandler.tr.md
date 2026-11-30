`setChannelErrorHandler(fn)`, kanal dinleyicilerinin fırlattığı hataların nereye gideceğini seçer. Hata fırlatan bir
dinleyici aynı mesajın diğer dinleyicilerini asla durdurmaz; hata bunun yerine kanal adı ve kapsamla birlikte bu
fonksiyona verilir, siz de günlüğe yazabilir, bildirim gösterebilir ya da hata izleyiciye gönderebilirsiniz. Gidericiyi
kaldırmak için `null` verin.

## Ne zaman kullanılır

- Dinleyici hatalarının geldikleri kanalla birlikte tek yerde raporlanmasını istiyorsanız: uygulama başında
  **setChannelErrorHandler**. `march/errors` modülü sizin için buraya bağlanabilir.
- Giderici yoksa hata, dinleyici bir hata sınırı (`catchError` / `<Try>`) içinde oluşturulmuşsa onun kendi hata
  sınırına gider; değilse mikro görevde yeniden fırlatılır ve konsolda ile pencerenin `error` olaylarında görünür.
  Küçük uygulamalar için makul bir varsayılandır.

## Nasıl çalışır

Tüm uygulama için tek bir giderici vardır; yenisini vermek öncekinin yerini alır. Bir dinleyici hata fırlatınca
March `fn(error, { channel, scope })` çağırır: `channel` kanal adı, `scope` veriyolunun etiketidir (uygulama geneli
için `"app"`, aksi halde `<ChannelScope>` etiketi). Giderici kendisi hata fırlatırsa bu ikinci hata yukarıdaki
varsayılan yola gider. Aynı yol, kopyalanamayan bir `crossTab` mesajını ve "döngüyle emit ediyor" hatasını (100'den
fazla iç içe emit) da bildirir.

## Örnek

```ts
import { setChannelErrorHandler } from "march/channel";

setChannelErrorHandler((error, { channel, scope }) => {
  console.error(`listener of "${channel}" (${scope}) failed`, error);
  errorTracker.capture(error, { channel, scope });   // your own reporting
});

// later, in a test, to see errors again
setChannelErrorHandler(null);
```

## Sık yapılan hatalar

- Hata fırlatan dinleyicinin `emit()`'i iptal etmesini beklemek: emit biter ve kalan dinleyiciler çalışır.
- "Yaymak" için gidericiden hata fırlatmak: hata `emit()`'ten dışarı değil, varsayılan yola düşer.
- Geç kurmak: ayarlanmadan önce olan hatalar varsayılan yola gitmiştir.
