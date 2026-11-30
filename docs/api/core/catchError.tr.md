`catchError(fn, handler)` `fn`'i çalıştırır ve içinde oluşturulan etkilerin (effect), computed'ların ve bileşenlerin
fırlattığı hataları sayfayı çökertmek yerine `handler`'a gönderir. `fn`'in döndürdüğünü, `fn` doğrudan hata fırlattıysa
`undefined` döndürür.

## Çözdüğü sorun

March'ta arayüz, farklı zamanlarda çalışan birçok küçük reaktif parçadan kurulur: bir etki, onu oluşturan kod çoktan
döndükten sonraki bir güncellemede hata fırlatabilir. Oluşturmayı saran normal bir `try { … } catch` bu sonraki hatayı
göremez. `catchError` ise *sahibin üzerine bir hata işleyicisi* kurar (bkz. `createRoot`): o kapsamın sahip olduğu bir
hesaplamanın hatası, şimdi ya da sonraki bir yeniden çalışmada, ona iletilir.

## Ne zaman kullanılır

- Sayfanın bir bölümünü korumak ve orada hata olunca her şeyi bozmak yerine yedek içerik göstermek: JSX'te `catchError`
  üzerine kurulu `<Try>`'ı kullanın.
- Bileşen dışındaki kod (betik, store) etki oluşturuyorsa ve hatalarının size bildirilmesini istiyorsanız: **catchError**.
- Hata fırlatabilecek düz senkron çağrı: normal `try / catch`.

## Nasıl çalışır

`catchError`, geçerli sahibin bir alt sahibini oluşturur, `handler`'ı onun üzerinde saklar ve `fn`'i o sahip etkinken
çalıştırır.

- `fn` senkron hata fırlatırsa hata `handler`'a gider ve `catchError` `undefined` döndürür.
- `fn` içinde oluşturulan bir etki ya da computed (ilk çalışmada veya sonraki herhangi bir çalışmada) hata fırlatırsa hata
  sahip zinciri boyunca *en yakın* işleyiciye iletilir. İç içe bir `catchError`, dıştakinden yakındır.
- Zincirde hiç işleyici yoksa hata bir mikro görevde yeniden fırlatılır; konsolda yakalanmamış hata olarak görünür ve
  `window.onerror` onu görür.
- Kapsam geçerli sahibe aittir, o sahiple birlikte temizlenir.

## Parametreler

- `fn` — çalıştırılacak fonksiyon. Etkileri, computed'ları ya da bileşenleri içinde oluşturun.
- `handler` — `(error: unknown) => void`, her hata için çağrılır. Genellikle bir sinyale yazar ya da loglar.

## Dönüş değeri

`fn`'in dönüş değeri; `fn` doğrudan hata fırlattıysa `undefined`.

## Örnek

```tsx
import { signal, effect, catchError, createRoot } from "march";

const message = signal("");
const data = signal<{ name: string } | null>(null);

createRoot(() => {
  catchError(
    () => {
      effect(() => {
        // throws while data() is still null; the error ends up in the handler, not in the console
        message.set(data()!.name.toUpperCase());
      });
    },
    (error) => message.set(`Failed: ${(error as Error).message}`),
  );
});
```

## Sık yapılan hatalar

- `async` fonksiyonu sarmak: ilk `await`'ten sonraki hatalar görülmez. `<Try>` ile async bileşen kullanın ya da fonksiyonun
  içinde yakalayın.
- Hataları gizlemek için `catchError` kullanmak: ne olacağına `handler` karar verir; en azından loglayın.
- Olay işleyicilerinin yakalanmasını beklemek: `on:click` içindeki hata reaktif bir kapsamda değildir ve tarayıcıya gider.
