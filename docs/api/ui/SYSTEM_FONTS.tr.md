`SYSTEM_FONTS`, neredeyse her cihazda bulunan on altı yazı tipinin (System UI, Arial, Georgia, Courier New, Impact...)
hazır listesidir; her biri CSS yığınıyla bir `FontFamily` olarak tanımlıdır. Zaten kurulu oldukları için kullanmak indirme,
yazı tipi sunucusuna istek ve bekleme gerektirmez. FontPicker bunları varsayılan olarak "System" grubunda gösterir.

## Ne zaman kullanılır

- Anında yüklenen ve cihazdan hiç çıkmayan yazı tipi seçenekleri istiyorsun (gizliliğe duyarlı sayfalar, çevrimdışı
  uygulamalar).
- Kendi listeni yapıyorsun ve makul varsayılanlar istiyorsun: `filterFonts(SYSTEM_FONTS, { category: "serif" })`.
- FontPicker'a birkaç ek aile eklemek istiyorsun: `system={[...SYSTEM_FONTS, myBrandFont]}` ver (kendi kaydına
  `source: "system"` ve bir `stack` ver).
- Web yazı tiplerini de listelemek için **googleFonts()** ekle.

## Nasıl çalışır

Salt okunur, sabit bir dizidir. Her kaydın `source: "system"` değeri, bir `category`'si, ailenin genelde sunduğu
`weights` (çoğunda 400 ve 700, "System UI"da beş kalınlık, Impact ve Brush Script'te yalnızca 400), `italics` için aynı
liste ve boş bir `subsets` vardır (bilinmediği için alt küme süzgeci onları hiç gizlemez). Önemli olan `stack`'tir: her biri
sırayla denenecek adların listesidir; ilkine sahip olmayan cihaz yine yakın bir akrabasını gösterir. "Helvetica"
`"Helvetica Neue", Helvetica, Arial, sans-serif` listeler; "Rounded", sistem arayüzüne düşmeden önce `ui-rounded` ile Apple
ve Windows yuvarlak yüzlerini dener. Bazı kayıtlar tek bir yazı tipinden çok fikre göre adlandırılmıştır ("System UI",
"System Mono", "Rounded", Chalkboard SE'yi de listeleyen "Comic Sans"). Bir kaydı `fontStack(kayıt)` ile uygula; o
`stack`'i döndürür.

Liste neyin kurulu olduğuna dair bir tahmin olduğundan, cihaz addan farklı bir yazı tipi çizebilir; yığının amacı budur.
Ziyaretçinin gerçekten kurulu yazı tiplerinin listesi gerekiyorsa FontPicker bunu sunar (`deviceFonts` prop'u); tarayıcı
izin verirse ve ziyaretçi onaylarsa.

## Örnek

```tsx
import { FontPicker, SYSTEM_FONTS, fontStack } from "march/ui";

export function Settings() {
  let $font = "Georgia";
  // Only device fonts: no catalog, no font requests.
  return (
    <div style={{ fontFamily: fontStack(SYSTEM_FONTS.find((f) => f.family === $font)!) }}>
      <FontPicker bind:value={$font} system={SYSTEM_FONTS} catalog={false} source={false} />
      <p>The quick brown fox jumps over the lazy dog.</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Diziyi değiştirmek: her seçici onu paylaşır; kayıt eklemeden önce kopyala (`[...SYSTEM_FONTS]`).
- Bir adı garanti sanmak: "Garamond" belirli bir cihazda Baskerville'e ya da genel serif'e düşebilir.
- Kendi marka yazı tipini yüklemeden `SYSTEM_FONTS` tarzı bir kayda koymak: `source: "system"` "hiçbir şey yükleme"
  demektir; yazı tipi zaten sayfada olmalıdır.
