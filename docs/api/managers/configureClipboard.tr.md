`configureClipboard`, pano yardımcısının seçeneklerini ayarlar: bir kopyalamadan sonra `copied()`'ın ne kadar süre `true`
kalacağı ve geçmişin kaç kopyayı tutacağı. Açılışta bir kez çağırın. Seçenekler mevcut olanlarla birleşir.

## Parametreler

`configureClipboard(config: Partial<ClipboardConfig>)`:

- `resetMs` (ms, varsayılan `1500`): başarılı bir `copy`'den sonra `clipboard().copied()` bu süre boyunca `true` olur,
  sonra `false`'a döner. Yeni bir kopya zamanlayıcıyı yeniden başlatır. "Kopyalandı!" etiketi için kullanın.
- `historySize` (varsayılan `10`): `history()` ve `last()`'in tuttuğu son kopya sayısı. `0` hiç tutmaz (parola ya da
  token gibi hassas metinlerde kullanın).

## Nasıl çalışır

`clipboardManager.configure`'ı çağırır: seçenekler birleşir ve canlı yardımcı kapatılır (zamanlayıcısı temizlenir,
geçmişi kaybolur). Sonraki `clipboard()` yeni seçeneklerle yenisini oluşturur.

## Örnek

```ts
import { configureClipboard, clipboard } from "march/managers";

// A password manager screen: no history of copied secrets, confirmation lasts 2 s
configureClipboard({ historySize: 0, resetMs: 2000 });

const ok = await clipboard().copy("correct-horse-battery-staple");
console.log(ok, clipboard().history());   // true []
```

## Sık yapılan hatalar

- Gizli bilgiler için geçmişi açık bırakmak: kopyalanan metni sayfa ömrü boyunca bellekte tutar.
- Geç çağırmak: mevcut geçmiş atılır.
