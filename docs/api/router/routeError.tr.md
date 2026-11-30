`routeError(error, retry)`, bir sayfa, yerleşim ya da tembel parça yüklenemediğinde veya oluşturulurken hata
fırlattığında yönlendiricinin gösterdiği varsayılan "bu sayfa yüklenemedi" görünümünü üretir. Hazır bir DOM öğesi
döndürür: "This page could not be loaded." mesajlı bir uyarı kutusu, altında hatanın kendi mesajı ve verdiğin `retry`
fonksiyonunu çağıran bir "Try again" düğmesi.

## Ne zaman kullanılır

Yönlendirici bunu zaten senin yerine çağırır: her outlet düzeyinin kendi hata sınırı vardır; bu yüzden bir sayfa
başarısız olunca çevresindeki yerleşim (menü, üst çubuk) ayakta ve tıklanabilir kalır. Uygulama kodunda nadiren elle
çağırırsın. Kendi sınırını ya da sarmalayıcını yazarken yönlendiricininkiyle aynı görünüm ve metni istiyorsan kullan:

- `<Router>` üzerindeki, kendi hatalarını yakalayan bir `wrap` fonksiyonu.
- Bilinmeyen hatalarda standart mesaja düşmesi gereken özel bir ekran.

Hata deneyimini baştan tasarlamak istiyorsan riskli kısmı kendi `fallback`'inle bir `Try` içine al.

## Nasıl çalışır

Bileşen değil, sade bir fonksiyondur: `h(...)` ile öğeyi hemen oluşturur ve döndürür. Metinler March'ın `t` etiketli
şablonundan geçer, yani etkin dili izler. Öğede `role="alert"` (ekran okuyucular duyurur), `m-error m-route-error`
sınıfları ve ikincil küçük bir düğme (`m-btn m-btn-secondary m-btn-sm`) vardır. Mesaj satırı, hatada varsa
`error.message`, yoksa `String(error)` olur.

## Parametreler

- `e` — hata (herhangi bir değer: `Error`, string, reddedilen değer).
- `retry` — kişi "Try again" düğmesine bastığında çağrılır. Yönlendirici kendi kullanımında geçerli rotayı yeniden yükler;
  senin kullanımında yeniden denemenin ne demek olduğuna sen karar verirsin.

## Dönüş değeri

Bir `Element` (`div`).

## Örnek

```tsx
import { routeError } from "march/router";
import { Try } from "march";

export function Widget(props: { children: unknown }) {
  let $attempt = 0;
  // a boundary of your own that reuses the router's error look
  return (
    <Try fallback={(e: unknown, reset: () => unknown) => routeError(e, () => { $attempt++; reset(); })}>
      {props.children}
    </Try>
  );
}
```

## Sık yapılan hatalar

- `retry` fonksiyonunun anlamlı bir şey yapacağını varsaymak: düğme yalnızca senin fonksiyonunu çağırır.
- Kendi kodunda fırlatılan bir hatanın buraya kendiliğinden ulaşmasını beklemek: varsayılan olarak yalnızca
  yönlendiricinin düzeyleri kullanır.
