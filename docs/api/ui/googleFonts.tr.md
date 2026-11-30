`googleFonts()`, March'ın yerleşik Google Fonts kataloğunu bir promise olarak döndürür: yaklaşık 1.900 açık lisanslı
aile, en çok kullanılan önde; her biri bir `FontFamily` (ad, kategori, kalınlıklar, italikler, alt kümeler, eklenme günü).
FontPicker'ın "Google Fonts" grubunun arkasındaki veridir; kendi kodunda bir liste, arama ya da rastgele "bir yazı tipi
seç" düğmesi yapabilmen için, liste için ağ isteği gerekmeden sunulur.

## Ne zaman kullanılır

- Kendi yazı tipi tarayıcını, bir tema düzenleyicisini ya da bir önizleme yapıyorsun ve aile listesine ihtiyacın var.
- Kayıtlı bir ayardaki adın gerçek bir aile olduğunu denetlemek ya da yüklemeden önce kalınlıklarına bakmak istiyorsun.
- Yalnızca bir seçici gerekiyorsa **FontPicker** kullan; bu kataloğu ilk açıldığında kendisi yükler.
- Farklı bir katalog (kendi marka yazı tiplerin) gerekiyorsa FontPicker'ın `catalog` prop'una kendi `FontFamily[]`'ini
  ver.

## Nasıl çalışır

Katalog, kendi tembel modülünde (`google-catalog.gen.ts`) tek bir sıkıştırılmış metin olarak saklanır; bu yüzden
`googleFonts()`'u hiç çağırmayan uygulamalar onu indirmez. İlk çağrı içe aktarmayı başlatır, metni `decodeCatalog()` ile
çözer ve sonuçtaki promise'i tutar; sonraki her çağrı aynı promise'i ve aynı diziyi döndürür; bu yüzden istediğin kadar
çağır ama sonucu değiştirme. Ağ erişimi gerekmez: liste March'ın parçasıdır; yalnızca gerçek yazı tipi dosyalarını
yüklemek (`loadFont()`) bir yazı tipi sunucusuyla konuşur. Katalog dosyası Google'ın herkese açık yazı tipi
meta verisinden üretilir; yeni aileler canlı değil, March dosyayı yeniden ürettiğinde görünür.

Her kaydın `source: "web"` değeri vardır; bu, FontPicker'a ve `loadFont()`'a onun kullanılmadan önce yüklenmesi gerektiğini
söyler (cihazda zaten bulunan sistem yazı tiplerinin aksine).

## Dönüş değeri

Bir `Promise<FontFamily[]>`. Tembel modül yüklenemezse (önbellekli bir uygulamada çevrimdışı, engellenmiş bir parça)
promise reddedilir ve sonraki bir çağrı yeniden denemez; FontPicker bu durumda "tekrar dene" iletisi gösterir.

## Örnek

```tsx
import { googleFonts, filterFonts, loadFont, fontStack, type FontFamily } from "march/ui";

export function MonoShowcase() {
  let $mono: FontFamily[] = [];

  googleFonts().then(async (all) => {
    // The ten most used monospace families, then load them so each name is drawn in its own type.
    const top = filterFonts(all, { category: "monospace" }).slice(0, 10);
    await Promise.all(top.map((f) => loadFont(f, { weights: [400], text: f.family })));
    $mono = top;
  });

  return (
    <ul>
      <For each={$mono} key="family">
        {(f) => <li style={{ fontFamily: fontStack(f()) }}>{f().family}</li>}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Eşzamansız olduğunu unutmak: `googleFonts()` bir dizi değil, bir promise'tir. `await` ya da `.then` kullan.
- Dönen diziyi değiştirmek (yerinde sıralamak): herkes aynı diziyi paylaşır. Kopyala ya da yeni dizi döndüren
  `filterFonts()`'u kullan.
- Listelenen bir ailenin hazır kullanılabilir olduğunu sanmak: katalog yalnızca yazı tiplerini anlatır; önce
  `loadFont()` ile yükle.
