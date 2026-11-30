`setSocketFactory(factory)`, March'ın WebSocket bağlantılarını nasıl oluşturduğunu değiştirir. Varsayılan olarak yönetilen
soket `new WebSocket(url, protocols)` çağırır; bir fabrika (factory) kurulunca onun yerine senin fonksiyonunu çağırır ve
fonksiyonun soket biçiminde (`SocketLike`) herhangi bir nesne döndürür. Testlerin ve mock sağlayıcının sahte sunucu
kurmasını sağlayan kancadır.

## Ne zaman kullanılır

- Testler: sahte bir soket döndür, elle yönet.
- Arka uç olmadan geliştirme: `net.mock(...)`, `ws(...)` işleyicilerini sunan bir fabrikayı senin yerine kurar.
- Yalnızca tek bir soket için, bunun yerine o soketin seçeneklerine `factory` ver (`socket(url, { factory })`); diğer
  soketler etkilenmez.

## Nasıl çalışır

Fabrika, her `ManagedSocket`'ın her bağlanışında (yeniden bağlanmalar dahil) okuduğu modül genelinde bir varsayılandır.
Değiştirmek bir sonraki bağlantıyı etkiler, açık olanları değil. Soket başına `factory` seçeneği bunun önüne geçer.
`null` gerçek `WebSocket`'i geri getirir. Fabrika tam adresi (`wss://…`) ve isteğe bağlı protokolleri alır; `readyState`,
`send`, `close` ve yönetilen soketin atadığı `onopen`, `onclose`, `onmessage`, `onerror` geri çağrılarına sahip bir nesne
döndürmelidir. Fabrika hata fırlatırsa hata uyarı olarak bildirilir ve yeniden bağlanma planlanır.

## Parametreler

- `f` — `(url, protocols?) => SocketLike` ya da gerçek WebSocket için `null`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { setSocketFactory, socket, closeSockets, type SocketLike } from "march/net";

// a fake that opens at once and echoes every message back
const echo = (): SocketLike => {
  const s: SocketLike = {
    readyState: 0,
    send: (data) => { setTimeout(() => s.onmessage?.({ data }), 0); },
    close: () => { s.readyState = 3; s.onclose?.({ code: 1000 }); },
    onopen: null, onclose: null, onmessage: null, onerror: null,
  };
  setTimeout(() => { s.readyState = 1; s.onopen?.(); }, 0);
  return s;
};

setSocketFactory(echo);
const sock = socket("ws:/echo");     // uses the fake
// … run the test …
closeSockets();
setSocketFactory(null);              // back to the real WebSocket
```

## Sık yapılan hatalar

- Testten sonra `setSocketFactory(null)` demeyi unutmak: sonraki testler sahteyle konuşmaya devam eder. `net.mock(false)`
  de sıfırlar.
- Açık soketlerin değişmesini beklemek: yalnızca bir sonraki bağlanış yeni fabrikayı kullanır.
- `net.mock()` çağırıp sonra kendin `setSocketFactory()` çağırmak: sonraki çağrı kazanır ve mock soketler çalışmaz olur.
