`revealOnScroll(el, options)`, `Reveal`'in arkasındaki motordur ve ayrıca dışa aktarılır. Elindeki bir elementte aynı işi
yapar: çocuklarını (ya da elementi) görüntü alanına kayana kadar gizler, sonra art arda içeri canlandırır. Düz bir
element aldığı için işaretlemede eylem (action) olarak da çalışır; landing bileşenleri girişleri için içeride bunu
kullanır.

## Ne zaman kullanılır

- Elinde bir element ya da bileşen kökü var, fazladan sarmalayıcı olmadan giriş istiyorsun: **`revealOnScroll`**.
- JSX yazıyorsun ve sarmalayıcı sorun değil: **Reveal** bileşenini kullan.
- Yazdığın bir bileşenin yalnız bir kısmını açmak: `select` ile çağır ve çağrıyı `onCleanup(...)` içine al; bileşenle
  birlikte durur.

## Parametreler

- `el` — gözlenecek element. `m-reveal` sınıfını alır.
- `options` — bir `RevealOptions` nesnesi: `effect` (`"fade"`, `"up"` varsayılan, `"down"`, `"start"`, `"end"`,
  `"scale"`, `"blur"`, `"flip"`, `"none"` ya da `{ from, to }`), `easing` (varsayılan `"expo"`), `stagger` (ms, 70),
  `delay` (0), `duration` (720), `distance` (28 px), `scrub`, `self`, `select`. Başka bir şey (ya da nesne yok)
  varsayılanlar demektir.

## Dönüş değeri

Reveal'i durduran bir işlev (gözlemciyi ya da kaydırma zaman çizelgesini keser). `use:` ya da `onCleanup(...)` ile
kullanınca sahibin temizliği çağırır. `effect: "none"` ile yalnız elementi `is-revealed` işaretler ve dönen işlev bir
şey yapmaz.

## Nasıl çalışır

`m-reveal` ekler ve efekt `"none"` değilse `is-pending` ekler (CSS hedefleri gizler). Element yaklaşık %8 görününce her
hedefi hareket motoruyla `delay + sıra * stagger` gecikmesiyle oynatır, sonra `is-pending`'i `is-revealed` ile
değiştirir; bir kez oynar. `scrub` ile bunun yerine elementin geçişine bağlı bir kaydırma zaman çizelgesi kurar.
Azaltılmış harekette içerik animasyonsuz gösterilir.

## Örnek

```tsx
import { revealOnScroll } from "march/landing";
import { onCleanup } from "march";

// as an action: the list items rise one after another
function Steps() {
  return <ol use:revealOnScroll={{ effect: "up", stagger: 80 }}>
    <li>Sign up</li><li>Connect</li><li>Ship</li>
  </ol>;
}

// inside a component: reveal only the cards of a grid, stop with the component
function Grid() {
  const grid = <div class="grid"><article class="card">A</article><article class="card">B</article></div> as HTMLElement;
  onCleanup(revealOnScroll(grid, { effect: "scale", select: ".card" }));
  return grid;
}
```

## Sık yapılan hatalar

- Aynı elementte yeniden çağırmak: sınıflar ve gözlemciler üst üste biner; bir kez çağır, durdurma işlevini sakla.
- Sahip dışında elle çağırıp durdurmayı unutmak: `onCleanup(...)` ile sar.
- `use:reveal` yazmak: eylemin adı işlevle aynıdır, `use:revealOnScroll`.
