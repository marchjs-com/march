`timelineCode(model)`, bir `TimelineModel`'i onu oynatan hareket motoru kodu olarak bir metne yazar. Bir düzenleyicinin
"Kod" sekmesinin gösterdiği şeydir: kişinin az önce kurduğu animasyon, bir uygulamaya kopyalanmaya hazır. Dönen metin
kaynak koddur, işlev değildir; hiçbir şey çalıştırılmaz ya da değerlendirilmez.

## Parametreler ve sonuç

- `model` — bir `TimelineModel`. Yalnızca `tracks` okunur.
- `timeline()` ile başlayan ve her **parça** için (bir izin komşu iki anahtar karesi çifti, kareler zamana göre sıralı)
  bir `.add(...)` satırı olan bir metin döndürür:

```
timeline()
  .add("#logo", [{ translate: "-120px 0" }, { translate: "0px 0" }], { at: 0, duration: 800, easing: "out" })
  .add("#logo", [{ opacity: 0 }, { opacity: 1 }], { at: 0, duration: 600, easing: "in-out" })
```

Hedef adı bir id seçicisine dönüşür (`#logo`), `at` önceki karenin zamanıdır, `duration` sonraki kareye olan aralık,
`easing` ise sonraki karenin yumuşatmasıdır (varsayılan `"in-out"`). `x` ve `y` `translate`'i, `scale` `scale`'i,
`rotate` derece olarak `rotate`'i, `opacity` `opacity`'yi kullanır. Tek anahtar karesi olan iz satır üretmez.

Bir hedefin hem `x` hem `y` izi varsa ikisi aynı `translate` özelliğine yazar ve birbirini ezerdi. Bu yüzden kod onun yerine
`--x` ve `--y` CSS değişkenlerini canlandırır ve ikisini birleştiren tek kuralı veren bir yorum satırıyla başlar:

```
// #logo { translate: var(--x, 0px) var(--y, 0px) }
timeline()
  .add("#logo", [{ "--x": "-120px" }, { "--x": "0px" }], { at: 0, duration: 800, easing: "out" })
  .add("#logo", [{ "--y": "40px" }, { "--y": "0px" }], { at: 0, duration: 800, easing: "out" })
```

Bu `translate` kuralını stil dosyana koyarsan iki eksen düzenleyicinin önizlemesindeki gibi birlikte hareket eder.

## Örnek

```ts
import { timelineCode, type TimelineModel } from "march/ui";

const model: TimelineModel = {
  duration: 1200,
  tracks: [{ id: "t1", target: "card", prop: "scale", keys: [{ at: 0, value: 0.8 }, { at: 400, value: 1, easing: "back" }] }],
};

timelineCode(model);
// timeline()
//   .add("#card", [{ scale: 0.8 }, { scale: 1 }], { at: 0, duration: 400, easing: "back" })
```

## Dikkat edilecekler

- Sonuç bir başlangıç noktasıdır: `timeline()` duraklatılmış oluşturulur, yani uygulama kodunda yine `.play()`
  çağırman gerekir ve öğelerin id'leri hedef adlarına eşit olmalıdır.
- Hem `x` hem `y` izi olan bir hedef için üretilen kod `--x` / `--y` değişkenlerini canlandırır: ilk yorum satırındaki
  `translate: var(--x, 0px) var(--y, 0px)` kuralını CSS'ine kopyala, yoksa hiçbir şey hareket etmez.
- Aynı özelliğin çakışan parçaları birleştirilmez; kod onları yazıldığı gibi oynatır.
