`loadFontSheet(url, face?)`, bir web yazı tipi stil sayfasını sayfaya bir kez ekler ve yüklenip yüklenmediğini söyler.
`loadFont()`'un alt düzey yarısıdır: `loadFont` bir aile adından adresi çıkarır, `loadFontSheet` hazır bir adresi alıp
ekleme ve bekleme işini yapar. Stil sayfası URL'si zaten elinde olduğunda kullan.

## Ne zaman kullanılır

- Yazı tipi stil sayfasını kendin barındırıyorsun (`/assets/fonts.css`) ya da adresi `fontUrl()` ile kurdun ve tekrar
  olmadan eklenmesini, beklenebilir bir sonuç vermesini istiyorsun.
- Çizmeden önce belirli bir yüzün (bir kalınlık ve stil) gerçekten kullanılabilir olmasını beklemek istiyorsun.
- Adıyla bir yazı tipi için **loadFont()** çağır; adres işini senin yerine yapar.

## Nasıl çalışır

İşlev gördüğü adreslerin bir haritasını tutar. Bir `url`'yi ilk aldığında belge başlığında
`<link rel="stylesheet" href="..." data-m-font>` oluşturur ve link'in `load` (`true`) ya da `error` (`false`) olayında
tamamlanan bir promise döndürür. Aynı adresle sonraki çağrılar aynı promise'i alır; yani aynı yazı tipini isteyen iki
bileşen tek bir `<link>` ekler. Hata olursa link silinir ve adres unutulur; yeniden deneme başarılı olabilir.
`document` yoksa (sunucuda çizim) `false` döner ve hiçbir şey eklemez.

Yüklenen stil sayfası yalnızca yazı tipini bildirir; gerçek dosyayı tarayıcı bir metin onu kullanınca indirir.
`face` (`{ family, weight?, italic?, text? }`) verirsen işlev ayrıca o yüz için, verdiğin metinle (yoksa "Aa" ile)
`document.fonts.load()` çağırır ve yüz inene dek bekler. Bu bekleme elinden gelenin en iyisidir: yazı tipi API'si hata
verirse işlev, stil sayfası eklenir eklenmez yine `true` döner ve yüz ilk kullanıldığında gelir.

## Parametreler

- `url` - stil sayfası adresi.
- `face` - tek bir yüzü beklemek için isteğe bağlı `{ family, weight?, italic?, text? }`. `weight` varsayılanı 400.

## Dönüş değeri

`Promise<boolean>`: stil sayfası yüklendiyse `true`; başarısızsa ya da belge yoksa `false`.

## Örnek

```ts
import { loadFontSheet, fontUrl } from "march/ui";

// Bring Inter 400 and 700 and wait for the bold face before drawing a measured label on a canvas.
const url = fontUrl("google", { family: "Inter", weights: [400, 700] });
if (url && (await loadFontSheet(url, { family: "Inter", weight: 700, text: "Total" }))) {
  ctx.font = '700 16px "Inter"';
  ctx.fillText("Total", 8, 24);
}
```

## Sık yapılan hatalar

- Beklemeden sonra ailenin her kalınlığının hazır olduğunu sanmak: `face` olmadan yalnızca stil sayfasını bekler,
  `face` ile de yalnızca o kalınlığı ve stili.
- Aynı `<link>`'i ayrıca kendin de eklemek: işlev, kendisinin eklemediği link'leri bilemez.
