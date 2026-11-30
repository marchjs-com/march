`h`, March JSX'inin derlendiği fonksiyondur ve **derleyicisiz** arayüz kurmanın yoludur. `h("div", { class: "box" }, "hi")`
gerçek bir `<div>` öğesi oluşturur; `h(Button, { variant: "primary" }, "Save")` bir bileşen çalıştırır. Sanal DOM yoktur:
`h` gerçek DOM düğümlerini, bir kez oluşturur.

## Ne zaman kullanılır

- March'ı derleyicisiz yazıyorsan (CDN'den yüklenen düz bir `.js`, hızlı bir betik, bir test): arayüzü `h` ile tarif edersin.
- JSX'in olmadığı kütüphane kodunda veriden arayüz üretirken.
- March derleyicisinin işlediği `.jsx` / `.tsx` dosyalarında JSX yaz; derleyici, elle yazılmış `h`'den daha hızlı ve daha
  hedefli kod üretir (hangi ifadelerin canlı olduğunu da o işaretler).

## Nasıl çalışır

`h(type, props, ...children)`:

- **`type` bir metinse** → öğe oluşturulur (`document.createElement`; `svg`, `path`, `circle` gibi SVG etiketleri SVG
  ad alanını kullanır, ek SVG etiket adlarını `SVG_TAGS`'e ekleyebilirsin). `props`'un her girdisi türüne göre uygulanır:
  öznitelik, özellik, sınıf değeri, `style`, olay (`onClick` ya da `on:click`), `bind:`, `ref` vb. `children` eklenir.
  `script`, `iframe`, `object`, `embed`, `base` ve `meta` etiketleri oluşturulamaz ve hata fırlatır: bu bir güvenlik
  kuralıdır, hata değil. March metinden hiç HTML üretmez (`innerHTML` yok) ve URL öznitelikleri temizlenir.
- **`type` bir fonksiyonsa** → bileşen. Bir prop nesnesiyle (canlı değerler getter'dır) ve çocuklarıyla, bir sahibin içinde
  **bir kez** çağrılır. Sonucu düğüm(ler) olur. Async bileşenler, promise'leri bitene kadar yükleniyor içeriğini gösterir.

**Reaktivite: fonksiyonlar canlıdır.** Bir çocuk ya da öznitelik konumundaki *fonksiyon* canlı bağlama olur: yalnız o metin
düğümü, öznitelik ya da bölge, okuduğu sinyaller değişince güncellenir. Yani `h("p", null, () => count())` canlı bir
paragraftır; `h("p", null, count())` ise `count`'u bir kez okur ve donar. Sinyalin kendisi (`count`) böyle bir fonksiyondur;
`h("p", null, count)` de canlıdır. Reaktif olarak **işaretlenmemiş** düz bir ok fonksiyonu, prop adı `on` ile başlıyorsa olay
işleyicisi, aksi halde canlı çocuk sayılır. Bileşenler de prop'ları getter ile alır; bu yüzden bir bağlama içinde okunan
`props.x` güncel kalır.

Çocuklar metin, sayı, düğüm, dizi, `null`/`false` (hiçbir şey) ya da fonksiyon olabilir.

## Parametreler

- `type` — etiket adı ya da bileşen fonksiyonu.
- `props` — bir nesne ya da `null`. `children` buradan da verilebilir.
- `...children` — içine konanlar: metin, düğüm, dizi, canlı fonksiyon. Argüman olarak verilirlerse `props.children`'ın önüne geçerler.

## Dönüş değeri

Etiket adı için bir DOM `Element`'i; bileşen için bileşenin döndürdüğü (genelde düğümler, bir fonksiyon ya da dizi).

## Örnek

```js
import { h, signal, render } from "march";

const count = signal(0);

const App = () =>
  h("div", { class: "counter" },
    h("p", null, count),            // the signal itself: this text updates by itself
    h("button", { onClick: () => count.update((n) => n + 1) }, "Add"),
    h("p", null, () => count() % 2 ? "odd" : "even"), // a function: re-runs when count changes
  );

render(App, document.body);
```

## Sık yapılan hatalar

- `h("p", null, count())` yazmak: bu bir sayıdır, bir kez okunur. `count` ya da `() => …` fonksiyonu ver.
- Olayı küçük harfle `onclick` yazmak: `onClick` ya da `on:click` kullan.
- Metin içinde HTML vermek (`h("div", null, "<b>x</b>")`): metin olarak gösterilir, hiç ayrıştırılmaz.
- Bileşeni `h(Button, props)` yerine doğrudan çağırmak (`Button(props)`): sahipsiz, eklentisiz, `m:parts`'sız ve hata
  bağlamsız çalışır.
