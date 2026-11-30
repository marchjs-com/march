`onCleanup`, geçerli **sahip** (owner) yok olduğunda ya da yeniden çalıştığında March'ın çağıracağı bir fonksiyon kaydeder.
Başlattığın şeyi geri aldığın yerdir: zamanlayıcıyı durdurmak, dinleyiciyi kaldırmak, soketi kapatmak, isteği iptal etmek.

*Sahip*, kodunu şu an çalıştıran şeydir: bir bileşen, bir etki, bir `<For>` satırı, bir `<If>` dalı. March bir sahip ağacı
tutar ve bir sahibin altında oluşturulan her şey (alt bileşenler, etkiler, sorgular, temizlikler) onunla birlikte yok edilir.
March'ta hatırlanacak bir "unmount" kancası bulunmaması bu yüzdendir: temizliği, temizlediği şeyin yanına kaydedersin.

## Ne zaman kullanılır

- Tek bir çalışmadan uzun yaşayan bir şey başlattığında: `setInterval`, `window` üzerinde `addEventListener`, bir
  `WebSocket`, bir `IntersectionObserver`.
- Yeniden çalışan bir `effect` içinde: temizlik her yeniden çalışmadan önce çalışır, böylece sonraki çalışma temiz
  durumdan başlar.
- JSX'te **senin** oluşturduğun öğelere bağladığın dinleyiciler (`on:click`) bunu gerektirmez; March onları öğeyle birlikte kaldırır.

## Nasıl çalışır

`onCleanup(fn)`, `fn`'i *geçerli sahibin* listesine ekler ve `fn`'i döndürür. Sahip temizliklerini şu durumlarda çağırır:

- **yok edildiğinde**: bileşenin dalı kaybolur (`<If>` false olur, bir `<For>` satırı kalkar, rota değişir, `render()`'ın
  dispose fonksiyonu çağrılır);
- bir etki (ya da computed) ise **yeniden çalıştığında**: yeni çalışma başlamadan önce önceki çalışmanın temizlikleri çalışır.

Temizlikler kayıt sırasıyla çalışır. `onCleanup`'ı sahibin olmadığı yerde çağırırsan (modülün en üst düzeyi, düz bir
zamanlayıcı geri çağrısı, sahibini geri yüklemeyen async fonksiyonda `await`'ten sonra) onu hiçbir şey çağırmaz;
geliştirmede March "onCleanup() outside a component or effect never runs." uyarısı verir. Async bileşende derleyici her
`await`'ten sonra sahibi geri yükler, bu yüzden orada `onCleanup` çalışır. Kendi async kodunda `await`'ten önce
`getOwner()` ile sahibi yakala ve `runWithOwner` kullan.

## Parametreler

- `fn` — `() => void`, çalıştırılacak temizlik.

## Dönüş değeri

Verdiğin fonksiyonun kendisi; böylece referansını tutabilir ya da daha erken kendin çağırabilirsin.

## Örnek

```tsx
import { onCleanup, effect } from "march";

function WindowWidth() {
  let $width = window.innerWidth;

  // a listener on window is not removed with our elements, so we remove it
  const onResize = () => { $width = window.innerWidth; };
  window.addEventListener("resize", onResize);
  onCleanup(() => window.removeEventListener("resize", onResize));

  // in an effect, the cleanup runs before every re-run as well
  effect(() => {
    const id = setTimeout(() => console.log("stable at", $width), 500);
    onCleanup(() => clearTimeout(id)); // debounce: the previous timer is cancelled
  });

  return <p>{$width}px</p>;
}
```

## Sık yapılan hatalar

- Hiçbir sahibin olmadığı yerde çağırmak (düz `setTimeout`, modül en üstü): hiç çalışmaz.
- Koşullu kaydedip diğer yolu unutmak: temizliği, şeyi başlattığın yere kaydet.
- Bir **sinyal** değişince temizliğin çalışmasını beklemek: *sahip* yeniden çalıştığında ya da bittiğinde çalışır.
  Bileşen bir kez çalışır; temizlikleri yalnız kaldırıldığında çalışır. Yeniden çalışacak işi `effect` içine koy.
