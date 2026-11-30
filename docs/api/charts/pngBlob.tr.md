`pngBlob`, bir grafiği PNG resmine çizer ve resimle birlikte bir `Blob`'a çözülür. Grafiğin bağımsız SVG'sini (bkz. `svgText`)
daha yüksek piksel oranıyla bir canvas'a çizer; böylece resim retina ekranlarda ve baskıda keskin olur.

## Ne zaman kullanılır

- İndirilecek, panoya konacak ya da yüklenecek raster grafik resmi: `pngBlob`.
- Vektör çıktı ya da CSV: **svgText**, **csvText**. Kaydetmeyle birlikte hepsi: **exportChart**.

## Nasıl çalışır

1. `svgText(root, background)` ile SVG metnini kurar.
2. Onu bir nesne URL'si (`blob:`) ile resim olarak yükler; bu yüzden sıkı Content Security Policy'li bir sayfa
   `img-src blob:`'a izin vermelidir.
3. Resim yüklenince `genişlik × scale` ile `yükseklik × scale` boyutunda bir canvas açar (resim boyut bildirmiyorsa
   640 × 240), çizer ve PNG olarak kodlar.

Canvas'ın 2D bağlamı yoksa ("canvas 2d unavailable"), resim yüklenemezse ("the chart could not be drawn as an image";
genellikle engellenmiş `blob:` ya da geçersiz SVG) ya da PNG kodlaması başarısız olursa promise bir `Error` ile reddedilir.
Nesne URL'si her durumda serbest bırakılır.

## Parametreler

- `root` — grafik öğesi (sarmalayıcı ya da svg).
- `scale` — piksel oranı, varsayılan 2 (600 px'lik grafik 1200 px olur).
- `background` — CSS rengi ya da `"transparent"`; varsayılan grafiğin yüzey rengi.

## Dönüş değeri

Türü `image/png` olan `Promise<Blob>`.

## Örnek

```ts
import { pngBlob } from "march/charts";

async function copyChart(el: HTMLElement) {
  try {
    const blob = await pngBlob(el, 3, "transparent");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  } catch (err) {
    console.warn("Could not export the chart", err); // e.g. CSP without img-src blob:
  }
}
```

## Sık yapılan hatalar

- CSP'de `img-src blob:` unutmak: promise reddedilir.
- Büyük grafikte çok yüksek `scale`: canvas tarayıcı sınırlarını aşabilir.
- Reddi yakalamamak.
