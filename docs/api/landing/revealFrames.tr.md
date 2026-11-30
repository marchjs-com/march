`revealFrames(effect, distance, isRtl)`, Reveal'in hazır efektlerinden birinin başlangıç ve bitiş durumunu düz animasyon
özellikleri nesneleri olarak döndürür. `Reveal` ve `revealOnScroll`, `effect: "up"` değerini gerçek anahtar karelere
çevirmek için bunu çağırır. Hazır bir efekti kendi `{ from, to }` değerine başlangıç yapmak isteyenler ya da bir Reveal
hedefi olmayan bir şeyi canlandıranlar için dışa aktarılır.

## Ne zaman kullanılır

- Reveal'e kendi efektini veriyorsun ve yerleşik birini ayarlamak istiyorsun: `revealFrames(...)` al, bir değeri değiştir.
- Bir elementi hareket motoruyla canlandırıyorsun ve Reveal ile aynı görünümü istiyorsun.
- Sıradan uygulama kodunda çağırmazsın: `Reveal`'e `effect="up"` yaz.

## Parametreler

- `effect` — `"fade"`, `"up"`, `"down"`, `"start"`, `"end"`, `"scale"`, `"blur"` ya da `"flip"`. Bilinmeyen ad
  `"up"`'a döner.
- `distance` — up / down / start / end için px cinsinden yol (Reveal'in varsayılanı 28); diğerlerinde yok sayılır.
- `isRtl` — `true`, `start` ve `end`'i aynalar; böylece "start" hep satır başı demektir.

## Dönüş değeri

`{ from, to }`; ikisi de CSS benzeri özelliklerin kaydıdır: her zaman `opacity`, ayrıca `transform` (öteleme, ölçek ya
da perspektifli dönüş), `blur` için `filter`. `from` gizli durum, `to` durağan durumdur (`opacity: 1`, birim dönüşüm,
`blur(0px)`).

## Örnek

```tsx
import { Reveal, revealFrames } from "march/landing";

// start from the built-in "up" but travel twice as far and begin slightly rotated
const base = revealFrames("up", 56, false);
const effect = {
  from: { ...base.from, transform: `${base.from.transform} rotate(2deg)` },
  to: { ...base.to, transform: `${base.to.transform} rotate(0deg)` },
};

function Teaser() {
  return <Reveal effect={effect} stagger={100}><h2>Big news</h2><p>Details below.</p></Reveal>;
}
```

## Sık yapılan hatalar

- `isRtl`'yi tahminle vermek: Reveal elementin yönünü kendisi okur; yalnız yönü bilinen bir RTL bağlamı için kare
  üretirken ver.
- Sonucu başka bir `transform` ile üzerine yazarak karıştırmak: yukarıdaki gibi metinleri birleştir.
