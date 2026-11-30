`clipboardManager`, pano yardımcısının yaşam döngüsü tutamacıdır. Yardımcı, ilk kullanımda tembel oluşturulan tek bir
ortak örnektir; `clipboardManager` onu tutar. Uygulama kodu kopyalamak, okumak ve yapıştırmak için `clipboard()`,
seçenekler için `configureClipboard()` çağırır.

## Ne zaman kullanılır

- Kopyalama, okuma, yapıştırma, `copied()` geri bildirimi: `clipboard()`. Seçenekler: `configureClipboard`.
- Yardımcının başlayıp başlamadığına bakmak, seçeneklerini okumak ya da testte sıfırlamak: `clipboardManager`.

## Üyeler

- `name`: `"clipboard"` (olaylar `clipboard:start`, `clipboard:copy`, `clipboard:read`, `clipboard:paste`,
  `clipboard:error`, `clipboard:dispose`).
- `get()`: örnek (`clipboard()`'in döndürdüğü), gerekirse şimdi oluşturulur.
- `alive()`: var mı.
- `config()`: seçeneklerinizle birleşmiş `{ resetMs: 1500, historySize: 10 }`.
- `configure(partial)`: seçenekleri birleştirir. Canlı örnek kapatılır: bekleyen `copied()` zamanlayıcısı temizlenir ve
  sonraki `clipboard()` **boş geçmişle** başlar.
- `dispose()`: kapatır; sonraki kullanım yeniden başlatır.

## Örnek

```ts
import { clipboard, clipboardManager, configureClipboard } from "march/managers";

configureClipboard({ resetMs: 3000, historySize: 0 });   // show "Copied!" for 3 s, keep no history

await clipboard().copy("merhaba");
console.log(clipboardManager.alive());                   // true
console.log(clipboardManager.config().resetMs);          // 3000
```

## Sık yapılan hatalar

- `configureClipboard`'dan sonra eski bir `clipboard()` sonucunu kullanmak: o örnek kapatılmıştır; `clipboard()`'i yeniden
  çağırın.
- Geçmişi silmek için `dispose()` kullanmak; yalnızca bunu yapan `clipboard().clearHistory()`'dir.
