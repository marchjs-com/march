`boundsOf(flow, ids?)`, bir akışın bazı ya da tüm düğümlerini içeren dikdörtgeni dünya biriminde döndürür: `{ x, y, w, h
}`. "Ekrana sığdır", mini harita ve "seçimi çerçevele" komutunun bilmesi gereken şey budur.

## Ne zaman kullanılır

- Görünümü çizime sığdırırken (`flow.view.peek()?.fit()` bunu sizin için yapar).
- Yalnızca birkaç düğümü çerçevelerken; örneğin seçimi ya da bir grubun düğümlerini.
- Dışa aktarma boyutunu (akışın PNG ya da SVG'si) belirlerken ya da testte bir yerleşimin kutu içinde kaldığını
  denetlerken.

## Parametreler ve dönüş değeri

- `flow`: `FlowStore`.
- `ids`: isteğe bağlı düğüm kimlikleri (herhangi bir yinelenebilir). Verilmezse tüm düğümler sayılır. Düğüm olmayan
  kimlikler yok sayılır.
- `{ x, y, w, h }` (sol üst köşe ve boyut) döndürür; ölçülecek bir şey yoksa `null` (boş akış ya da `ids`'in hiçbiri
  düğüm değil).

Genişlik en soldaki düğümün `x` değerinden en sağdaki `x + NODE_W` değerine, yükseklik en alttaki `y + node.h()`
değerine kadar gider; `h` düğümün ölçülmüş yüksekliğidir (tuval ölçene kadar varsayılan değer).

## Nasıl çalışır

Her düğümün konum ve yükseklik sinyallerini okur; bu yüzden bir `effect` ya da reaktif çocuğun içinde dikdörtgen
sürüklemeyi ve boyut değişimini izler. Yalnızca anlık görüntü istiyorsanız çevresine `untrack` koyun.

## Örnek

```ts
import { boundsOf } from "march/flow";
import { effect } from "march";

// Log the size of the selection whenever it moves or changes.
effect(() => {
  const b = boundsOf(flow, flow.selection());
  if (b) console.log(`${Math.round(b.w)} x ${Math.round(b.h)} units`);
});
```

## Sık yapılan hatalar

- `ids` içine grup ya da kenar kimliği vermek: yalnızca düğüm kimlikleri sayılır. Grubun `nodes` listesini kullanın.
- `null` durumunu unutmak: boş akışın sınırı yoktur.
- Sonucu piksel sanmak; görünümün yakınlaştırmasıyla çarpın.
