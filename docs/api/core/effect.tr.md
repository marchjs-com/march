`effect`, bir fonksiyonu **hemen** çalıştırır, hangi sinyalleri okuduğunu hatırlar ve bunlardan biri değiştiğinde yeniden
çalıştırır. Durum değişince dış dünyada bir şey yapmanın yoludur: `localStorage`'a yazmak, `document.title` ayarlamak,
zamanlayıcı başlatmak, canvas çizmek, API çağırmak. Yani "bu değeri sayfaya koy" dışındaki her şey (sayfanın kendisini JSX
bağlamaları senin yerine günceller).

## Ne zaman kullanılır

- Duruma bağlı **yan etki**: `effect(() => { document.title = $title; })`.
- March olmayan bir şeyle konuşmak: grafik kütüphanesi, WebSocket, `ResizeObserver`.
- Başka sinyallerden değer **hesaplamak için kullanma**: bu bir türetilmiş değerdir (computed; March JSX'te
  `const $double = $n * 2`, ya da `computed(() => n() * 2)`); önbelleğe alınır ve JSX'ten okunabilir. Bir sinyali başka
  bir sinyali yansıtmak için etkide yazmak kötü kokudur; onu türet.
- Bir değeri göstermek için **kullanma**: JSX'teki `{$name}` zaten tam o metin düğümünü günceller.

## Nasıl çalışır: zihinsel model

March'ın üç parçası var. **Sinyaller** değişen değerleri tutar. **Türetilmiş değerler** (computed) sinyallerden değer
üretir. **Etkiler** tepki verir. Bir etki çalışırken March onun okuduğu her sinyali (`$count`, `count()`, bir `computed`, bir
prop getter'ı) izler; bunlar onun **bağımlılıklarıdır**. Bağımlılıklardan biri değişince etki yeniden çalışmak üzere
planlanır ve bağımlılıklarını her çalışmada sıfırdan toplar; yani yalnız bir `if` dalında okuduğu sinyal, ancak o dal
çalıştığı sürece izlenir.

- **Zamanlama.** İlk çalışma eşzamanlıdır: `effect`'i çağırdığın anda olur. Sonrasında `$count = 5` gibi bir yazma, etkilenen
  etkileri hemen (sonraki satırdan önce) yeniden çalıştırır; yalnız `batch(() => { … })` içindeysen, birkaç yazma gruplanır
  ve her etki sonda bir kez çalışır.
- **Eşitlik.** Yalnız sinyalin değeri gerçekten değiştiyse (varsayılan `Object.is`) yeniden çalışır.
- **İzlenmeyenler.** `untrack(() => …)` içinde ya da `.peek()` ile okunan sinyaller bağımlılık olmaz.
- **Dönüş değeri yok sayılır.** `fn` bir şey döndürmez; temizlik için içinde `onCleanup` kullan.

### Sahiplik ve temizlik

Bir bileşen (ya da başka bir etki) çalışırken oluşturulan etki ona **aittir**. Sahip yok edilince (bileşen sayfadan çıkar,
`<If>` dalı kapanır, `<For>` satırı kalkar) etki kendiliğinden durur ve `onCleanup` geri çağrıları çalışır. Etkinin içinde oluşturulan etkiler ve bileşenler de ona aittir: her yeniden çalışmadan önce yok edilirler. Aynı durdurmayı
`effect`'in döndürdüğü fonksiyonla (**disposer**) istediğin an yapabilirsin. Sahibi olmayan bir etki (modülün en üst
düzeyinde, düz bir zamanlayıcıda) disposer'ı çağırana kadar yaşar.

Her yeniden çalışmadan önce ve yok edilirken, etkinin içinde `onCleanup` ile kaydedilen geri çağrılar çalışır. Önceki
çalışmanın kurduğunu geri aldığın yer orasıdır.

## Parametreler

- `fn` — `() => void`. Abone olmak için içinde sinyal oku. Dönüş değeri yok sayılır.

## Dönüş değeri

`() => void`, disposer: etkiyi durdurur ve temizliklerini çalıştırır. İkinci kez çağırmak zararsızdır.

## Örnek

```tsx
import { effect, onCleanup } from "march";

function Clock(props: { interval: number }) {
  let $now = new Date();

  // runs now, and again whenever props.interval changes
  effect(() => {
    const id = setInterval(() => { $now = new Date(); }, props.interval);
    // before the next run (new interval) and when the component leaves, stop the old timer
    onCleanup(() => clearInterval(id));
  });

  // persist a setting: reads $now, so it re-runs each tick
  effect(() => { localStorage.setItem("last-seen", $now.toISOString()); });

  return <time>{$now.toLocaleTimeString()}</time>;
}
```

## Sık yapılan hatalar

- Bir sinyali `await`'ten sonra ya da bir geri çağrı içinde (`setTimeout`, `.then`) okumak: yalnız `fn` çalışırken
  **eşzamanlı** yapılan okumalar izlenir. Sinyali önce oku (`const n = $count`), sonra kullan.
- Okuduğun sinyali aynı etkide yazmak: sonsuz döngüye girebilir. `untrack` kullan ya da yapıyı değiştir.
- Temizliği unutmak: bir etkide `onCleanup` olmadan başlatılan zamanlayıcı ya da dinleyici her çalışmada yeniden başlar.
- Bileşenin başında prop'ları parçalamak (`const { n } = props`): etki artık bir sabit okur. `props.n`'i etkinin içinde oku.
- İki sinyali eşit tutmak için etki kullanmak: birini diğerinden türet.
