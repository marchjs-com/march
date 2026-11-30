`colorAt(gradient, position)` "bu gradyanın %37'deki rengi ne?" sorusunu yanıtlar. Gradyanın renk duraklarını okur,
konumun iki yanındaki durakları bulur ve aralarını doğrusal olarak karıştırır; yani çizilmiş gradyandan o noktadan bir
örnek alsaydın göreceğin rengi verir. `GradientEditor`, durak çubuğuna tıkladığında bunu kullanır: yeni durak, orada
zaten görünen renkle başlar; böylece durak eklemek gradyanın görünüşünü değiştirmez.

## Ne zaman kullanılır

- Elinde bir `Gradient` nesnesi var (bkz. `parseGradient`) ve ondan düz bir renk gerekiyor: araya eklenecek durak,
  gradyandan örnek alan bir renk kutusu, iki üç duraktan kurulmuş bir gösterge ya da ısı haritası ölçeği.
- Gradyanın tamamının CSS'i için `gradientCss`, CSS dizesinden nesne üretmek için `parseGradient` kullan.

## Parametreler

- `g` — bir `Gradient`: `{ type, angle, stops }`; her durak `{ color, at }` biçimindedir ve `at` 0–100 arası yüzdedir.
  Duraklar herhangi bir sırada olabilir; `colorAt` bir kopyayı sıralar. Burada `type` ve `angle` önemli değildir, yalnız
  duraklar sayılır.
- `at` — yüzde olarak konum. İlk durağın altında ilk durağın rengini, son durağın üstünde son durağın rengini alırsın.

## Dönüş değeri

Bir renk dizesi: `#rrggbb`; karışımın saydamlığı 1'in altındaysa `#rrggbbaa`. Karıştırma sRGB'de, kanal kanal yapılır
(kırmızı, yeşil, mavi ve saydamlık düz çizgide ilerler); `mix` ile aynı matematik, hareket motorundaki gibi OKLab değil.
Hiç durağı olmayan gradyan `"transparent"` verir. Rengi çözülemeyen durak opak siyah sayılır. Aynı konumdaki iki durak sorun çıkarmaz (sıfıra bölme olmaz): tam o noktada
öncekinin rengi, hemen sonrasında sonrakinin rengi döner.

## Örnek

```ts
import { colorAt, parseGradient } from "march/ui";

const g = parseGradient("linear-gradient(90deg, #000000 0%, #ffffff 100%)")!;

colorAt(g, 0);   // "#000000"
colorAt(g, 50);  // "#808080": halfway between black and white
colorAt(g, 150); // "#ffffff": past the last stop, the last colour holds

// Insert a stop that looks exactly like the gradient at 30%
const withStop = { ...g, stops: [...g.stops, { color: colorAt(g, 30), at: 30 }] };
```

## Sık yapılan hatalar

- Hiç durağı olmayan bir gradyan vermek: `parseGradient` asla böyle bir sonuç döndürmez (en az iki durak ister), ama
  elle kurulmuş `stops: []` nesnesi `"transparent"` verir; beklediğin bir renk değildir.
- Durak rengi olarak tema token'ı (`"brand-orange"`) vermek: çözümlenmez ve siyah sayılır. Önce `resolveColor` ile çöz.
- Renklerde saydamlık varken tarayıcının çizdiğiyle birebir aynı sonucu beklemek: kanallar saydamlıkla çarpılmadan
  karıştırılır; yarı saydam duraklarda çizilen görüntüden küçük farklar olabilir.
