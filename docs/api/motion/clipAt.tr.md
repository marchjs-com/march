`clipAt(p, options)` belirli bir andaki açılışın CSS `clip-path` değerini döndürür: `p = 0` tamamen gizli, `p = 1` tamamen
görünür, arası kısmen açık demektir. `clipReveal` ve sayfa geçişlerinin (`circle`, `curtain`, `blinds`, `wipe`, `morphPage`)
arkasındaki saf fonksiyondur. Şekle kendiniz ihtiyaç duyduğunuzda kullanın: tek bir kareyi çizmek, kendi anahtar karelerinizi
kurmak ya da açılışı kaydırma konumu veya bir sürgü ile sürmek için.

## Ne zaman kullanılır

- Hazır animasyonla bir öğeyi açmak: **clipReveal**.
- Bir açılışın iki anahtar karesi, `animate`'e vermek ya da kendi CSS'inize koymak için: **clipFrames**.
- Verilen ilerleme için tek bir clip-path metni (sürgü ile kontrol edilen açılış, önizleme, test): **clipAt**.

## Nasıl çalışır

`clipAt` yalnızca bir metin üretir; hiçbir şeye dokunmaz ve durumu yoktur. Şekil `options.shape` ile seçilir:

- `"circle"` (varsayılan): `origin` noktasında (varsayılan `{ x: 50, y: 50 }`, öğenin yüzdesi) bir daire. `p = 1`'de yarıçap
  en uzak köşeye küçük bir payla ulaşır; öğe tamamen görünür.
- `"diamond"`: `origin` çevresinde, öğeyi kaplayana kadar büyüyen bir elmas.
- `"curtain"`: dikey ortadan iki yana açılan `inset(...)`.
- `"blinds"`: `count` şerit (varsayılan 6); varsayılan olarak yatay bantlar, `vertical: true` ile dikey sütunlar. Her şerit
  başlangıç kenarından, hepsi birlikte açılır.
- `"inset"`: ortadan büyüyen yuvarlak köşeli dikdörtgen; `radius` köşe yarıçapını belirler (varsayılan `"12px"`).
- `"wipe"`: ilerleyen düz bir kenar. `from` başladığı taraftır: `"start"` (varsayılan), `"end"`, `"top"` ya da `"bottom"`.
  `"start"` ve `"end"` metin yönünü izler: aynalamak için `rtl: true` verin.

Aynı türdeki şekiller aynı sayıda noktayı korur; bu yüzden tarayıcı `clipAt(0)` ile `clipAt(1)` arasını JavaScript olmadan
ara değerleyebilir.

## Parametreler ve dönüş

- `p` (sayı): 0'dan 1'e ilerleme. Aralık dışındaki değerler aynı formülü sürdürür; 0..1'de kalın.
- `options` (`ClipOptions`): `shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`.
- Dönüş: `clip-path` için bir metin, örneğin `"circle(75.18% at 20% 80%)"`.

## Örnek

```ts
import { clipAt } from "march/motion";

// Scrub a reveal with a range slider: 0 = hidden, 100 = shown
slider.addEventListener("input", () => {
  const p = Number(slider.value) / 100;
  card.style.clipPath = clipAt(p, { shape: "circle", origin: { x: 20, y: 80 } });
});
```

## Sık yapılan hatalar

- `clipAt`'ın öğenin yönünü okumasını beklemek: okumaz; `rtl`'yi kendiniz verin (`clipReveal` sizin için okur).
- Elle yapılan animasyonda iki uçta farklı şekiller kullanmak (0'da `circle`, 1'de `inset`): tarayıcı farklı şekiller arasında
  ara değer üretemez.
- Metni gölge ve çerçeve düşünmeden kullanmak: kırpma kutu gölgelerini ve dış çizgileri de gizler.
