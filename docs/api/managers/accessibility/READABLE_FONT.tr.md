`READABLE_FONT`, erişilebilirlik yöneticisinin varsayılan kolay okunur yazı tipidir: kişide kuruluysa açık lisanslı okuma
yazı tiplerini (OpenDyslexic, Atkinson Hyperlegible, Lexend) yeğleyen, yoksa geniş ve net sistem yazı tiplerine (Verdana,
Tahoma) düşen bir CSS yazı tipi yığını. `dyslexiaFont` tercihi açılınca tüm uygulama buna geçer. Hiçbir yazı tipi
dosyası gönderilmez ya da indirilmez.

## Ne zaman kullanılır

- Varsayılanı koru ve insanlar açsın: yapacak bir şey yok, `a11y.set({ dyslexiaFont: true })` bunu kullanır.
- Kendi yazı tipini getir: `configureA11y({ readableFont: { family: "Lexend, sans-serif", url: "/fonts/lexend.css" } })`;
  `url`'deki stil dosyası, tercih ilk açıldığında bir kez eklenir.
- Varsayılanın üstüne kur: kendi yazı tipini `READABLE_FONT.family`'nin önüne koy.

## Nasıl çalışır

`dyslexiaFont` açıkken yönetici `<html>` üzerinde `--m-a11y-font`'u yığına ayarlar ve stil dosyası temanın yazı tipi
belirteçlerini (`--m-font`, `--m-font-display`) ve her metni ve form denetimini ona yöneltir. Kapatınca değişken kalkar;
sayfanın kendi yazı tipleri geri gelir. Kod (`--m-font-mono`) eş aralıklı yüzünü korur.

## Değer

`ReadableFont` — `{ family: string; url?: string | null }`; varsayılanda `url` yoktur.

## Örnek

```tsx
import { configureA11y, READABLE_FONT } from "march/managers/accessibility";

// a reading font the app hosts itself, the default stack behind it
configureA11y({ readableFont: { family: `"Atkinson Hyperlegible", ${READABLE_FONT.family}`, url: "/fonts/atkinson.css" } });
```

## Sık yapılan hatalar

- Yazı tipini üçüncü taraf bir sunucudan yüklemek: sayfanın CSP'si buna izin vermeli ve ziyaretçinin adresi oraya
  gider; dosyayı kendin barındır.
- Tercih açıkken `--m-font`'u elle değiştirmek: tercih açıkken o değişken yöneticinindir.
