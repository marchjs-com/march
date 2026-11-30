`expandAll(layout)`, **katlanmış her grubu** bir kerede açar: tüm şeritler yeniden normal grup olur. `DockLayout` bunu
"Open all panels" komutu ve `DockApi.expandAll` için kullanır.

## Ne zaman kullanılır

Kullanıcı her şeyi yeniden görmek istediğinde; örneğin odak kipinden sonra. Tek bir grubu açmak için `restoreGroup` ya da
`reveal` kullan.

## Parametreler

- `layout`: `DockTree`. Değiştirilmez.

## Dönüş değeri

Her grupta `collapsed = false` olan bir kopya. Büyütmeyi bitirmez (`max` korunur) ve saklı piksel boyutlarını yok sayar:
gruplar paylarını ağırlıkla alır.

## Örnek

```ts
import { expandAll, groups } from "march/app-ui";

const all = expandAll(layout);
console.log(groups(all.root).every((g) => !g.collapsed)); // true
```

## Sık yapılan hatalar

- Büyütülmüş grubun küçülmesini beklemek: değiştirmek için ona `maximize` uygula.
- Saklı `px` boyutlarının uygulanmasını beklemek: bunu yalnızca `geo` ile `restoreGroup` yapar.
