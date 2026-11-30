`whenIdle(fn, timeout)`, tarayıcının yapacak daha iyi işi kalmadığında `fn`'i çalıştırır; böylece acil olmayan işler (önceden
getirme, bir bileşeni ısıtma, analitik gönderme) çizimle ve girdi işlemeyle yarışmaz. Varsa `requestIdleCallback`, yoksa
(Safari) kısa bir `setTimeout` kullanır; fikrini değiştirirsen çağrıyı iptal eden bir fonksiyon döndürür.
`lazy({ when: "idle" })` ve yönlendiricinin boşta önceden getirmesi bunun üzerine kuruludur.

## Ne zaman kullanılır

- Yakında ama şimdi olması gerekmeyen, düşük öncelikli iş: **whenIdle**.
- Bir şeyin görünür olmasına bağlı iş: `lazy({ when: "visible" })` ya da bir IntersectionObserver.
- Tam bir anda çalışması gereken iş: `setTimeout`.

## Parametreler

- `fn` — çalışacak fonksiyon. En fazla bir kez çalışır.
- `timeout` — tarayıcı hiç boşa çıkmasa bile bu kadar milisaniye sonra çalıştırılır (varsayılan `2000`).
  `requestIdleCallback`'in `timeout` seçeneğine verilir; `setTimeout` yedeği bunu yok sayar ve 200 ms bekler.

## Dönüş değeri

İptal fonksiyonu. `fn` çalışmadan önce çağırırsan çağrı olmaz; sonra çağırırsan bir şey yapmaz. İsteyen bileşenden uzun
yaşamasın diye `onCleanup` içinde kullan.

## Örnek

```ts
import { whenIdle } from "march/lazy";
import { onCleanup } from "march";

function Dashboard() {
  // start downloading once the first paint is done, but cancel if the user leaves quickly
  const cancel = whenIdle(() => { void import("./HeavyPanel.tsx"); }, 1500);
  onCleanup(cancel);
  return <main>…</main>;
}
```

## Sık yapılan hatalar

- Kullanıcının göreceği işi burada yapmak: yoğun sayfada `timeout`'a kadar gecikebilir.
- İptal etmeyi unutmak: bileşen gittikten sonra da geri çağrı çalışır.
