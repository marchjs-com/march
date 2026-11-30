`pathSampler(d)`, bir SVG yolunu bir kez hazırlar ve sana bir `at(p)` fonksiyonu verir: yolun uzunluğunun herhangi bir `p`
kesrinde nerede olduğunu ve hangi yöne gittiğini söyler. `at(0)` başlangıç, `at(0.5)` mesafeye göre orta, `at(1)` bitiştir.
Sonuç `{ x, y, angle }` olur. `followPath`'in (bir güzergâhta giden eleman) arkasındaki motordur; birçok şeyi bir yola dizmek
için de doğrudan kullanabilirsin: grafik çizgisi üzerindeki etiketler, kolyedeki boncuklar, canvas'a çizilen yoldaki araba.

Yalnızca `d` metninden çalışır, DOM gerektirmez; canvas, WebGL, sunucu ya da testlerde kullanılabilir.

## Ne zaman kullanılır

- Canvas dahil, yol boyunca konumlara şeyler yerleştirmek ya da çizmek: **pathSampler**.
- Bir elemanı (SVG ya da HTML) animasyonla yol boyunca yürütmek: bunu kullanan **followPath**.
- Yalnızca uzunluk: **pathLength**.
- Sayfadaki eleman için tarayıcının canlı ölçüsü: `path.getPointAtLength()`.

## Nasıl çalışır

Yol bir kez çoklu çizgiye düzleştirilir (her eğri 16 parça olur) ve boyunca kümülatif uzunluk saklanır. Her `at(p)` çağrısı `p`'yi
0..1'e sınırlar, mesafeye çevirir, o mesafeyi içeren parçayı ikili aramayla bulur ve parça içinde ara değer alır. Yani
örnekleyiciyi kurmak biraz maliyetlidir, `at` çağrıları ucuzdur. Örnekleyiciyi sakla ve gerektiği kadar çağır.

Konum, yolun koordinat birimindedir. `angle` parçanın derece cinsinden yönüdür: 0, +x (sağ) boyuncadır, 90 +y boyuncadır; SVG ve
canvas'ta bu aşağıdır. Şeyleri ileri bakacak biçimde döndürmek için kullan. `p` uzunluğun kesridir; zamanın ya da parametrenin
değil: `p`'deki eşit adımlar eğri üzerinde eşit mesafedir; eğri sıkı olan yerde bile nesneler eşit aralıklı kalır.

Yolun birden çok alt yolu varsa tek bir akışta birbirini izler, aralarında çizgi yoktur: bir alt yoldan ötekine sıçramanın uzunluğu yoktur, bu yüzden toplam `pathLength` ile aynıdır.

## Parametreler

- `d` - yol verisi metni.

## Dönüş değeri

`(p: number) => { x: number; y: number; angle: number }` fonksiyonu. Boş yol için `{ x: 0, y: 0, angle: 0 }` döner.

## Örnek

```ts
import { pathSampler } from "march/motion";

const road = pathSampler("M20 160 C 80 20, 180 20, 240 160");

// draw 12 evenly spaced markers along the curve on a canvas, each turned along the road
function drawMarkers(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i <= 11; i++) {
    const { x, y, angle } = road(i / 11);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillRect(-6, -2, 12, 4);
    ctx.restore();
  }
}
```

## Sık yapılan hatalar

- Örnekleyiciyi döngüde ya da her karede kurmak: bir kez ayrıştır, `at`'i çok kez çağır.
- `p`'yi yumuşatmalı zaman saymak: `at` mesafede doğrusaldır. Yumuşatmayı `p`'ye çağırmadan önce uygula.
- Açıyı radyan beklemek: derecedir.
- Alt yollar arasındaki boşluğun yürünmesini beklemek: örnekleyici bir alt yolun sonundan ötekinin başına bedelsiz sıçrar; `p` boyunca giden nokta sonraki alt yolda yeniden belirir.
