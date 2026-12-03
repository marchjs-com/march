`CaptionSettings`, izleyicinin altyazı görünümünü bir panel olarak sunar: yazı tipi, boyut, metin rengi, kutu rengi ve saydamlığı, kenar (anahat, gölge, kabartma, çukur) ve konum; bir resmin üstünde canlı önizlemeyle. Her şey kaydedilir ve aynı anahtarı okuyan her `CaptionOverlay` ve `VideoPlayer` aynı anda değişir.

## Ne zaman kullanılır

- Bir oynatıcı menüsünde ya da ayar sayfasında "Altyazı görünümü" bölümü; altyazılar için erişilebilirlik ayarları.
- İnsanların okunabilirlik için daha büyük metin ya da daha güçlü arka plan seçmesine izin vermek.
- "Büyük metin" gibi tek bir hazır ayar için: değerleri `captionPrefs()` üstünde kendiniz ayarlayın.

## Nasıl çalışır

`captionPrefs(storageKey)` sinyalini düzenler. Kayıtlı değer anahtara göre paylaşılır; sayfadaki birkaç panel ve kaplama uyumlu olur. Yerel, kaydedilmeyen değer için `storageKey={false}` verin (bir pencere içindeki önizleme). Görünüm `--m-cap-*` değişkenlerine yazılır (bkz. `captionVars()`) ve önizleme örnek metni bunlarla çizer. `controls`, hangi parçaların gösterileceğini seçer (örneğin yalnız boyut ve kenar); `preview` örnek metindir.

## Prop'lar

- `storageKey`: Altyazılarla paylaşılan kayıt anahtarı (varsayılan "m-captions"); false: kaydedilmeyen yerel değer.
- `value`: Kayıtlı yerine kendi ayar sinyaliniz.
- `onChange`: Her değişiklikten sonra bütün ayarlarla çağrılır.
- `controls`: Gösterilen denetimler, sırayla (varsayılan hepsi).
- `preview`: Canlı önizleme: true (varsayılan), false ya da örnek metni.
- `colors`: Sunulan metin renkleri.
- `backgrounds`: Sunulan kutu renkleri.
- `fonts`: Sunulan yazı tipleri.
- `reset`: Sıfırlama düğmesi: true (varsayılan), false ya da metni.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { CaptionSettings } from "march/player";

// the saved look that every CaptionOverlay and VideoPlayer reads
export const Full = () => <CaptionSettings />;

// a compact version for a player menu
export const Small = () => <CaptionSettings controls={["size", "color", "edge"]} preview="Merhaba!" />;

// a preview inside a dialog that does not touch the saved look
export const Draft = () => <CaptionSettings storageKey={false} />;
```

## Sık yapılan hatalar

- Kaplamadan farklı bir `storageKey` kullanmak: panel, kaplamanın hiç okumadığı bir değeri düzenler.
- `false` değerinin kaydetmesini beklemek: yerel değer bileşenle birlikte atılır.
- Küçük bir menüde bütün denetimleri göstermek: `controls` ile birkaçını seçin.
