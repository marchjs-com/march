`decodeEntities()` bir metindeki HTML karakter referanslarını temsil ettikleri karakterlere çevirir: `&amp;` → `&`,
`&#39;` → `'`, `&#x1F600;` → bir emoji, `&nbsp;` → bir boşluk. `parseHtml`, metni ve nitelik değerlerini tarayıcının HTML
ayrıştırıcısına hiç vermeden böyle okur; bu da onu Trusted Types altında güvenli tutar.

## Ne zaman kullanılır

- HTML kaynağından gelen bir metnin (kazınmış bir parça, bir besleme başlığı, bir nitelik değeri) okunabilir halini
  istiyorsan.
- Metni sayfaya koymak için `textContent` ata; çözüp sonra `innerHTML` kullanma.
- Tüm HTML belgeleri için `parseHtml` kullan; o senin yerine çözer.

## Nasıl çalışır

Her `&ad;`, `&#123;` ya da `&#x7B;` referansını karakteriyle değiştirir. Kapanış noktalı virgülü isteğe bağlıdır
(`&amp` de çözülür; tarayıcılar eski adlar için böyle yapar).

- Sayısal referanslar kod noktası geçerliyse çözülür (1 ile 0x10FFFF arası, yalnız vekil olmayan). `&#0;` gibi geçersiz
  olan `�` yerine koyma karakterine dönüşür.
- Adlı referanslar küçük bir tablodan çözülür: `amp`, `lt`, `gt`, `quot`, `apos`, `nbsp` (normal boşluğa), `copy`,
  `reg`, `trade`, `hellip`, `mdash`, `ndash`, kıvrık tırnaklar, `laquo`, `raquo`, `bull`, `middot`, `euro`, `deg`,
  `times` ve `shy` (silinir). Başka bir ad tahmin edilmez, yazıldığı gibi kalır.
- Sonuç metindir, işaretleme değil: `&lt;b&gt;` karakterler olarak `<b>` olur, asla öğe olmaz.

## Parametreler

- `s` — referanslı metin.

## Dönüş değeri

Çözülmüş metin.

## Örnek

```ts
import { decodeEntities } from "march/dom/sanitize";

decodeEntities("Tom &amp; Jerry &#8211; caf&#xe9;");  // "Tom & Jerry – café"
decodeEntities("5 &lt; 6");                            // "5 < 6"
decodeEntities("&unknown; &copy; 2026");               // "&unknown; © 2026"
```

## Sık yapılan hatalar

- İki kez çözmek: `&amp;lt;` tek geçişte `&lt;` olur, doğrusu budur; ikinci geçiş onu `<` yapar.
- Her adlı referansın çalışacağını sanmak: yalnızca yukarıdaki yaygın olanlar bilinir.
