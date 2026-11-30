`layeredLayout(flow, options?)`, bir akış için düzenli, soldan sağa bir yerleşim hesaplar: kaynaklar solda, her adım bir
sütun sağda, bir sütundaki düğümler üst üste dizilmiş ve ortalanmış. Yalnızca yeni konumları **döndürür**; hiçbir şeyi
taşımaz.

## Ne zaman kullanılır

- Özel bir "Düzenle" düğmesi ya da komutu için. (`FlowCanvas`'ın zaten biri var: yakınlaştırma çubuğundaki yerleşim
  düğmesi, Shift+L ve bağlam menüsü; taşımayı canlandırır ve tek bir geri alma adımı yapar.)
- Kodla üretilmiş ya da konumsuz içe aktarılmış bir akışı göstermeden önce yerleştirirken.
- Kullanıcı kabul etmeden önce yerleşimi önizlerken (dönen konumlara gölge çizerek).

## Parametreler ve dönüş değeri

- `flow`: düzenlenecek `FlowStore`.
- `options.gapX`: sütunlar arası boşluk (dünya birimi), varsayılan 96 (sütun `NODE_W` geniştir; yani sütunlar `NODE_W +
  gapX` arayla durur).
- `options.gapY`: bir sütundaki düğümler arası boşluk, varsayılan 32.
- `options.origin`: sonucun sol üst köşesi `{ x, y }`, varsayılan `{ x: 0, y: 0 }`.
- Düğüm kimliğinden `{ x, y }`'ye bir `Map` döndürür.

## Nasıl çalışır

1. **Sıra (rank)**: bir düğümün sütunu, herhangi bir kaynaktan (gelen kenarı olmayan düğüm) ona giden en uzun yolun
   uzunluğudur; böylece her kenar ileri bakar. Arayüzden döngü oluşamaz (`connect` yasaklar); bir belgede varsa dolaşım
   tekrarda durur.
2. **Dizilim**: sütun içinde başlangıç, mevcut dikey sıradır; sonra iki tarama her sütunu, önceki sütundaki
   ebeveynlerinin ortalama konumuna göre sıralar. Bu, kesişen kenarları azaltır.
3. **Yerleştirme**: sütunlar `NODE_W + gapX` arayla durur; sütundaki düğümler ölçülmüş yükseklikleri ve `gapY` ile
   üst üste dizilir, her sütun en uzun sütuna göre dikey ortalanır.

Konum ve yükseklikleri sinyallerle okur; bir effect içinde çağırıyorsanız `untrack` ile sarın.

## Örnek

```ts
import { layeredLayout, boundsOf } from "march/flow";

function arrange() {
  const b = boundsOf(flow);
  const pos = layeredLayout(flow, { gapX: 120, origin: { x: b?.x ?? 0, y: b?.y ?? 0 } });
  // One undoable step; the canvas redraws edges as the signals change.
  flow.change("Arrange", () => {
    for (const [id, p] of pos) {
      flow.node(id)?.x.set(p.x);
      flow.node(id)?.y.set(p.y);
    }
  });
  flow.view.peek()?.fit();
}
```

## Sık yapılan hatalar

- Çağrıdan sonra akışın kendiliğinden taşınmasını beklemek; konumları kendiniz uygulayın (ya da
  `flow.view.peek()?.layout()` çağırın).
- Tuval düğümleri ölçmeden çağırmak: yükseklikler varsayılandır ve satırlar biraz üst üste binebilir.
