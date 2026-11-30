`textColumns(text, spacing = 1, own?)` bütün bir metni DotMatrix'in 5×7 yazı tipindeki nokta sütunlarına çevirir: her
karakterin 5 sütunu (`glyphOf`'tan) art arda, komşu karakterler arasında `spacing` boş sütun. Sonuçtaki her sayı 7
noktalık bir sütundur, bit 0 en üstte. DotMatrix'in çizdiği ve kaydırdığı "bit eşlem" budur.

## Ne zaman kullanılır

DotMatrix'in yapı taşıdır; aynı nokta metni başka bir yerde çizmek için dışa açılmıştır: canvas, Web Serial ya da
WebUSB ile sürdüğün donanım bir LED matrisi, piksel sanatı bir favicon ya da bir iletinin genişliğini denetleyen bir
test. Sayfadaki bir ekran için pencereyi, hizalamayı, kaymayı ve geçişleri de yöneten DotMatrix'i kullan.

## Parametreler

- `text` — metin. Kod noktalarına bölünür (`[...text]`); Temel Çok Dilli Düzlem dışındaki bir karakter tek karakter
  sayılır (ona bir glif vermedikçe kutu olur).
- `spacing` — karakterler arasındaki boş sütun. Varsayılan 1. DotMatrix kendi `spacing` prop'unu 0–4'e sıkıştırır;
  bu işlev her sayıyı alır.
- `own` — isteğe bağlı özel glifler (DotMatrix'in `glyphs` haritası); yazı tipinin önüne geçer.

## Dönüş değeri

Yeni bir sayı dizisi (0–127). Uzunluğu `5 × karakter + spacing × (karakter − 1)`'dir; boş metin için 0. İlk
karakterden önce ve son karakterden sonra boşluk yoktur.

## Örnek

```ts
import { textColumns } from "march/data";

const cols = textColumns("HADİ 14:05");
cols.length;   // 59: ten characters of 5 columns and 9 gaps

// draw the text on a canvas, 4 px per dot
function paint(ctx: CanvasRenderingContext2D, text: string) {
  textColumns(text, 1).forEach((col, x) => {
    for (let row = 0; row < 7; row++) if ((col >> row) & 1) ctx.fillRect(x * 4, row * 4, 3, 3);
  });
}
```

## Sık yapılan hatalar

- Sütun yerine karakter ölçmek: varsayılan boşlukla 16 karakterlik pencere 80 değil `16 × 6 − 1 = 95` sütundur.
- Harf aralığı ayarı (kerning) beklemek: her karakter tam 5 sütun geniştir; `I` ya da `.` gibi dar harfler boş
  sütunlarını korur.
- Sayı vermek: önce metne çevirip biçimlendir (DotMatrix bunu `format` ile yapar).
