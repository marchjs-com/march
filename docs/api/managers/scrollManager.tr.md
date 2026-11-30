`scrollManager`, kaydırma yöneticisinin yaşam döngüsü tutamacıdır; `scroll()`'un arkasındaki nesnedir. `scroll()` konumu,
kilidi, kayıtlı konumları ve scrollspy'ı verir; tutamaç yöneticinin çalıştığını kontrol etmene, seçeneklerini okumana ya da
onu kapatıp dinleyicilerini ve varsa kaydırma kilidini bırakmana yarar.

## Ne zaman kullanılır

- Konum okumak, kilitlemek, kaydetmek, izlemek: `scroll()`.
- Seçenekler: `configureScroll({ offset, keep, storageKey })`; bu, `scrollManager.configure(...)`'tır.
- Kontrol etmek ya da durdurmak: `alive()`, `config()`, `dispose()`.

## Üyeler

- `name`: `"scroll"`; olaylarının önekidir (`scroll:lock`, `scroll:unlock`, `scroll:restore`, `scroll:spy`).
- `get()`: ilk çağrıda oluşturulan örnek. Tepkiseldir: bağlamalar yeniden oluşturulan örneği izler.
- `alive()`: örnek var mı.
- `config()`: `storageKey` (`"m.scroll"`; `null` konumları yalnızca bellekte tutar), `offset` (64: `to()` ve `spy()`'ın
  sabit başlıklar için bıraktığı boşluk), `keep` (50 kayıtlı konum).
- `configure(partial)`: seçenekleri birleştirir ve canlı örneği kapatır; sonraki `get()` yenisini kurar. Konum sinyalleri
  yeniden kurulur ve taze değer okur; etkin kilit bırakılır.
- `dispose()`: kaydırma, yeniden boyutlandırma ve spy dinleyicilerini kaldırır; sayfa kilitliyse `overflow` ve dolguyu geri
  yükler, kilit sayısını sıfırlar.

## Örnek

```ts
import { scrollManager, configureScroll, scroll } from "march/managers";

// A 96 px fixed header: scrollspy and to() leave that much room; positions only live in memory.
configureScroll({ offset: 96, storageKey: null });

scroll().lock();
console.log(scroll().locked());        // true

scrollManager.dispose();               // e.g. when the app unmounts: unlocks the page
console.log(scrollManager.alive());    // false
```

## Sık yapılan hatalar

- Bir pencere kilit tutarken `configureScroll` ile `offset` değiştirmek: yeniden yapılandırma kilidi bırakır; pencerenin
  kendi `release()` çağrısı zarar vermez ama sayfa artık kilitli değildir.
- Kayıtlı konumların yeni bir tarayıcı sekmesinde kalmasını beklemek: `sessionStorage`'dadır, yani sekmeye özeldir.
