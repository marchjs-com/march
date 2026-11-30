`configureScroll`, kaydırma yöneticisinin kayıtlı konumları nerede tutacağını ve sabit bir üst çubuk için ne kadar boşluk
bırakacağını ayarlar. Yönetici (`scroll()`) sayfanın kaydırma konumunu ve yönünü sinyal olarak, sayfayı zıplatmayan
sayaçlı bir kaydırma kilidini, geri dönebileceğiniz kayıtlı konumları (geri gittikten ya da sekme değiştirdikten
sonra), bir öğeye kaydıran `to()`'yu ve okuyucunun hangi bölümde olduğunu söyleyen `spy()`'ı verir.

## Ne zaman kullanılır

- Üst çubuğunuz 64 px değilse: `offset`, `to()` ve `spy()`'ın doğru boşluğu bırakmasını sağlar.
- Kayıtlı konumlar yeniden yüklemede kalsın istiyorsanız ya da `sessionStorage`'a hiç dokunulmasın istiyorsanız
  (`storageKey: null`).
- Varsayılanlarla `y()` okumak, kaydırmayı kilitlemek ya da `spy()` kullanmak için yapılandırma gerekmez.

## Nasıl çalışır

`configureScroll(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: dinleyiciler kalkar, sayfa kilidi açılır
ve yalnız bellekte tutulan konumlar kaybolur. Sonraki `scroll()` çağrısı yeni bir örnek kurar. `save(key)` ile kaydedilen
konumlar `storageKey` altında `sessionStorage`'a gider (varsayılan anahtar: geçerli yol ve sorgu); sekme yenilenince
kalır, yeni sekmeye geçmez. Dinleme ilk okumada başlar; `y()` hiç okumayan uygulama bedel ödemez. Kilitler sayılır:
iki `lock()` iki bırakma ister.

## Parametreler

- `config.storageKey` — kayıtlı konumlar için `sessionStorage` anahtarı; `null` yalnız bellekte tutar. Varsayılan
  `"m.scroll"`.
- `config.offset` — `to()` ve `spy()`'ın üstte boş bıraktığı sabit üst çubuk yüksekliği, px. Varsayılan `64`.
- `config.keep` — tutulan kayıtlı konum sayısı; en eskiler düşer. Varsayılan `50`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureScroll, scroll } from "march/managers";

// A 80 px sticky header
configureScroll({ offset: 80 });

const spy = scroll().spy(["#intro", "#api", "#faq"]);
const current = () => spy.active(); // the id of the section being read

// Remember the list position before opening a detail page, restore it on return
scroll().save("inbox");
// … later
scroll().restore("inbox");
```

## Sık yapılan hatalar

- Bir diyalog kilit tutarken yeniden yapılandırmak: kilit bırakılır ve sayfa arkada kayar.
- `lock()` sonrası `release()` çağırmayı unutmak: sayfa donmuş kalır.
