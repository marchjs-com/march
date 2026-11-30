`define`, bir March bileşenini **özel öğe** (custom element, yani Web Component) olarak kaydeder; böylece bileşen düz
bir HTML etiketi gibi kullanılır: sunucuda üretilen bir sayfada, CMS şablonunda, Markdown içinde ya da başka bir
framework ile yazılmış uygulamada `<m-counter start="5">`. March JSX yazamadığın ama HTML yazabildiğin yerler için
köprüdür.

## Ne zaman kullanılır

- March uygulaması olmayan bir sayfaya (blog, WordPress teması, eski site) March ile yazılmış bir parça koymak istiyorsan.
- Bileşeni başka framework kullanan bir ekibe, öznitelikli (attribute) bir etiket olarak vermek istiyorsan.
- March uygulamasının içinde **kullanma**: bileşeni doğrudan çağır (`<Counter start={5} />`). Orada prop'lar her türlü
  değer ve sinyal olabilir; özel öğe öznitelikleri ise yalnız metindir.

## Nasıl çalışır

`define(tag, Component, options)` `customElements.define(tag, …)` çağrısını bir kez yapar ve öğe sınıfını döndürür.

- **Ad denetimi.** Etiket geçerli bir özel öğe adı olmalıdır: küçük harf, harfle başlayan ve tire içeren (`m-counter`,
  `acme-card`). Aksi halde hata fırlatılır. Etiket zaten tanımlıysa var olan sınıf döner ve hiçbir şey değişmez; yani
  `define`'ı iki kez çağırmak (sıcak yeniden yükleme, iki paket) güvenlidir.
- **Bağlanma.** Öğe belgeye eklendiğinde (`connectedCallback`) March bileşeni onun içine, kendi sahiplik kökünde çizer.
  Öğe belgeden çıkarıldığında (`disconnectedCallback`) kök yok edilir: bileşenin etkileri, dinleyicileri ve `onCleanup`
  geri çağrıları çalışır. Öğeyi çıkarıp geri koymak yeni bir örnek oluşturur.
- **Prop'lar öznitelik olur.** `options.props` içindeki her ad gözlenen bir öznitelik olur. Bileşen onu canlı prop olarak
  alır: `props.start`'ı JSX ya da etki içinde okumak reaktif kalır, `el.setAttribute("start", "9")` yalnız onu okuyan
  bağlamaları günceller. Değer `string`'dir, öznitelik yoksa `null`; dönüşümü sen yaparsın (`Number(props.start ?? 0)`).
- **`host`.** Bileşen ayrıca `props.host`'u, yani özel öğenin kendisini alır. Dışarıdaki kodun dinleyebilmesi için olay
  göndermekte kullan (`props.host.dispatchEvent(new CustomEvent("change", { detail }))`).
- **Açık ya da gölge DOM.** Varsayılan olarak bileşen öğenin kendi içine çizilir (light DOM); sayfa CSS'i ve March tema
  değişkenleri geçerli olur. `{ shadow: true }` ile açık bir gölge kök (shadow root) eklenir ve bileşen onun içinde
  çizilir; sayfa CSS'i artık ulaşmaz, bileşen kendi stilini getirmelidir.

## Parametreler

- `tag` — özel öğe adı (`string`), yukarıdaki ad kuralına uymalı.
- `Comp` — bir March bileşeni. Prop'ları `DefineProps<K>`'dir: `props` içindeki her ad `string | null` olarak, ayrıca `host`.
- `options.props` — gözlenecek öznitelik adları (varsayılan: yok). Listelenmeyen öznitelikleri bileşen görmez.
- `options.shadow` — açık gölge kök için `true` (varsayılan `false`).

## Dönüş değeri

Özel öğenin yapıcısı (etiket zaten tanımlıysa var olan).

## Örnek

```tsx
import { define } from "march";

function Counter(props: { start: string | null; host: HTMLElement }) {
  let $n = Number(props.start ?? 0);
  const bump = () => {
    $n += 1;
    // tell the page: <m-counter> fires "count" on itself
    props.host.dispatchEvent(new CustomEvent("count", { detail: $n }));
  };
  return <button on:click={bump}>Clicked {$n} times</button>;
}

// <m-counter start="5"></m-counter> now works anywhere in the page
define("m-counter", Counter, { props: ["start"] });
```

## Sık yapılan hatalar

- Sayı ya da boolean beklemek: öznitelikler metindir. `props.start` `5` değil `"5"`'tir.
- `$n`'in özniteliğin sonraki değişikliklerini izlemesini beklemek: yukarıdaki `Number(props.start ?? 0)` yalnız bir kez
  çalışır. Değeri kullandığın yerde prop'tan türet (`{Number(props.start ?? 0) + $clicks}`) ya da izlemesi gerekiyorsa
  bir etki içinde oku.
- `props: ["start"]` yazmayı unutmak: listelemediğin öznitelik hiç gözlenmez ve bileşene ulaşmaz.
- `shadow: true` kullanıp tema CSS'inin neden gelmediğini aramak: gölge kök onu yalıtır.
