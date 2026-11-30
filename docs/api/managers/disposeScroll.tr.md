`disposeScroll()` kaydırma yöneticisini kapatır: sayfa konumunu izleyen `scroll` ve `resize` dinleyicilerini kaldırır,
hâlâ tutulan kaydırma kilidini bırakır ve çalışan tüm scrollspy'ları durdurur. Yönetici sonsuza dek gitmez: bir sonraki
`scroll()` çağrısı aynı yapılandırmayla yeni bir örnek oluşturur.

## Ne zaman kullanılır

- Testlerde: bir testin kilidi ya da dinleyicileri sonrakine sızmasın diye `afterEach` içinde çağırın.
- Yöneticiyi kullanan bir uygulama bölümü, mikro-ön yüz ya da gömülü bir widget kaldırılırken sayfayı olduğu gibi
  bırakmak istediğinizde (kaydırma açık, artık dinleyici yok).
- Ayar değiştirmek için değil: `configureScroll({ offset: 80 })` canlı örneği zaten kapatır ve sonraki kullanım yeni
  ayarı alır. Tek bir kilidi bırakmak için de değil: `scroll().lock()`'un döndürdüğü fonksiyonu çağırın.

## Nasıl çalışır

March'taki her yönetici `defineManager` ile üretilmiş, tembel (ilk kullanımda) oluşturulan tek bir örnektir.
`disposeScroll` bu yöneticinin `dispose()`'udur: bir örnek varsa onun kendi temizliğini çalıştırır, örneği unutur,
`managers` kanalında `scroll:dispose` olayını yayımlar ve içerideki sürüm sinyalini artırır. `scroll()` üzerinden
okuyan bağlamalar (örneğin bir bileşende `scroll().y()`) bu sürümü izlediği için yeniden çalışır ve yeni örneğe
kendiliğinden bağlanır.

Temizlik şunları yapar: `x()`, `y()`, `direction()` ve `progress()` için eklenen dinleyicileri kaldırır; `spy()`
dinleyicilerini durdurur; `lock()` etkinse `<html>` üzerindeki `overflow` ve `padding-inline-end` değerlerini eski haline
getirir ve kilit sayısını 0'a indirir. `save()` ile kaydedilen konumlar `sessionStorage`'da kalır; sonraki örnek bunları
`restore()` ile geri yükleyebilir.

Hiç örnek oluşturulmadıysa çağrı hiçbir şey yapmaz.

## Dönüş değeri

`void`.

## Örnek

```ts
import { scroll, disposeScroll } from "march/managers";

afterEach(() => {
  // reset: no lock, no listeners, the next test gets a clean manager
  disposeScroll();
});

test("a dialog locks the page", () => {
  const release = scroll().lock();
  expect(scroll().locked()).toBe(true);
  release();
});
```

## Sık yapılan hatalar

- `const s = scroll()` değerini uzun ömürlü bir değişkende tutup `disposeScroll()` sonrasında kullanmak. Eski nesne
  ölüdür (dinleyicileri gitti); canlı olanı almak için `scroll()`'u yeniden çağırın.
- Kayıtlı konumların silineceğini sanmak. Bunlar `storageKey` seçeneğindeki anahtarla `sessionStorage`'da durur; unutmak
  istiyorsanız oradan silin.
