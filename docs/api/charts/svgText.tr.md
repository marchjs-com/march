`svgText`, bir grafiğin SVG çizimini bağımsız bir SVG dosyasının metni olarak döndürür. Sayfadaki grafik renklerini, yazı
tiplerini ve çizgi biçimlerini CSS sınıflarından ve tema değişkenlerinden alır; işaretlemeyi başka yere kopyalarsanız
bunları kaybeder. `svgText`, hesaplanmış boyamayı her öğeye düz öznitelik olarak yazar; dosya bir resim görüntüleyicide,
sunumda ya da belgede aynı görünür.

## Ne zaman kullanılır

- Grafiği kaydedilecek, kopyalanacak ya da yüklenecek vektör dosya ya da metin olarak istiyorsanız: `svgText`.
- PNG: **pngBlob** (önce bunu çağırır). Verinin CSV'si: **csvText**. Üçü de indirme ile: **exportChart**.
- Grafik araç çubuğundaki dışa aktarma düğmesi bunu zaten yapar; kendi dışa aktarma arayüzünüz için kendiniz çağırın.

## Nasıl çalışır

`root`, grafiğin sarmalayıcısı ya da doğrudan `<svg>` olabilir. `svg`'yi bulur (`svg.m-chart-svg`, yoksa ilk `svg`); yoksa
`""` döner.

Svg'yi klonlar ve her öğe için şu hesaplanmış özellikleri öznitelik olarak kopyalar: `fill`, `fill-opacity`, `stroke`,
`stroke-width`, `stroke-dasharray`, `stroke-opacity`, `stroke-linecap`, `stroke-linejoin`, `opacity`, `font-family`,
`font-size`, `font-weight`, `visibility`, `text-anchor`, `dominant-baseline`. `display: none` olan öğelere `display="none"`
yazılır. CSS değişkenleri hesaplanmış değerlerde zaten çözülmüştür. Kök öğe `xmlns`'i, ekrandaki `width`/`height`'ı alır ve
`class`'ını kaybeder.

`background` `"transparent"` değilse en başa tam boyutlu bir `<rect>` eklenir. Rengi `background`, yoksa `root`'un
`--m-surface`'ı, o da yoksa beyazdır. Sayfanın kendisi değişmez.

## Parametreler

- `root` — grafik öğesi (sarmalayıcı ya da svg).
- `background` — bir CSS rengi ya da arka plansız için `"transparent"`.

## Dönüş değeri

String olarak SVG (svg bulunamazsa `""`).

## Örnek

```ts
import { svgText } from "march/charts";

const chart = document.querySelector<HTMLElement>("#revenue")!;
const text = svgText(chart, "transparent");
const blob = new Blob([text], { type: "image/svg+xml" });
const url = URL.createObjectURL(blob); // use as the href of a download link, then revoke it
```

## Sık yapılan hatalar

- Grafik çizilmeden önce çağırmak: kopyalanacak bir şey yoktur ya da boyutlar 0'dır.
- Çıktıda HTML parçalarını (gösterge, ipucu balonu) beklemek: yalnız SVG dışa aktarılır.
- Listelenenler dışındaki özelliklerle biçimlenen özel öğeler o biçimi kaybeder.
