`loadFont(font, options)`, bir web yazı tipini sayfaya ekler; böylece `font-family: "Ad"` gerçekten o yazı tipiyle çizer.
Stil sayfasının adresini kurar, onu belge başlığına bir kez ekler ve yazı tipi yüzü gelene dek bekler. Yazı tipi hazırsa
`true`, yüklenecek bir şey yoksa ya da yükleme başarısız olduysa `false` veren bir promise döndürür.

## Ne zaman kullanılır

- Bir yazı tipini kendin uyguluyorsun (bir tema, bir başlık, bir `<canvas>`) ve onunla ölçmeden ya da çizmeden önce
  sayfada olduğundan emin olmalısın.
- Bir ekranın ihtiyaç duyacağı yazı tiplerini önceden yüklemek istiyorsun: `await loadFont("Inter", { weights: [400, 700] })`.
- FontPicker kullanıyorsan: `load` prop'u (varsayılan true) bir yazı tipi seçilince bunu zaten çağırır. Yalnızca seçiciden
  gelmeyen yazı tipleri için ya da `load={false}` verdiğinde kendin çağırırsın.
- Stil sayfasının adresi elinde (kendi yazdığın bir `<link>`, kendi barındırdığın bir dosya): **loadFontSheet()** ile ekle.

## Nasıl çalışır

`font` bir aile adı ya da bir `FontFamily`'dir (ya da `family` ve `source` taşıyan herhangi bir nesne). Sistem yazı tipi
(`source: "system"`) yüklenmeyi gerektirmez ve hemen `false` döner. Aksi hâlde `loadFont`, `options.source`'tan
(varsayılan: Google Fonts) adresi `fontUrl()`'den ister ve `loadFontSheet()`'e verir; o da o adresi ilk gördüğünde bir
`<link rel="stylesheet">` ekler ve `document.fonts.load()` ile yüzü bekler.

- `weights` - getirilecek dik kalınlıklar (kalınlık ve italik hiç verilmezse `[400]`).
- `italics` - italik olarak gelmesi gereken kalınlıklar. Yalnızca `italics` verirsen yalnızca italikler yüklenir.
- `text` - yalnızca bu metnin harflerini getir (önizleme için iyi, minik bir dosya); verilmezse yazı tipinin tamamı gelir.
- `source` - `"google"` (varsayılan), kendi `/css2` sunucunun adresi, adresi döndüren bir işlev ya da hiç yüklememek için
  `false` (çağrı `false` döner). Sayfa bir tarayıcı eklentisinde, bir kioskta ya da bir CSP arkasında çalışıyorsa bunu
  kendi sunucuna yönlendir.

Aynı seçeneklerle yeniden çağırmak ucuzdur: stil sayfası bir kez eklenir ve promise paylaşılır. İlk istek yazı tipi
sunucusuna ziyaretçinin adresini bildirir; bu önemliyse yazı tiplerini `source` ile kendin sun.

## Parametreler

- `font` - `string | FontFamily`.
- `options` - `{ source?, weights?, italics?, text? }`.

## Dönüş değeri

`Promise<boolean>`: stil sayfası yüklendiyse (ve yüz istendiyse) `true`; sistem yazı tipi, `false` kaynak, `document`
yokluğu (sunucuda çizim) ya da başarısız istek için `false`. Başarısız bir adres unutulur, sonraki çağrı yeniden dener.

## Örnek

```tsx
import { loadFont, fontStack } from "march/ui";

export function Poster() {
  let $ready = false;
  loadFont("Bebas Neue").then((ok) => ($ready = ok));

  return (
    <h1 style={{ fontFamily: $ready ? fontStack({ family: "Bebas Neue", category: "display" }) : "sans-serif" }}>
      SALE
    </h1>
  );
}
```

## Sık yapılan hatalar

- Bir ad verip elemanlara da yazı tipini uygulamasını beklemek: yalnızca yazı tipini kullanılabilir yapar.
  `font-family`'yi sen ayarla (bkz. `fontStack()`).
- Sunucuda beklemek: `document` yoksa `false` döner.
- Önizleme için bütün aileyi yüklemek: yalnızca gereken harfler insin diye `text` ver.
