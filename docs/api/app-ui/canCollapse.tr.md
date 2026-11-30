`canCollapse(layout, groupId)`, "bu grup şeride katlanabilir mi?" sorusunu yanıtlar. Kural, **en az bir grubun açık
kalması** olduğundan, son açık grup için `false` döner. `DockLayout` katla düğmesini ve menü girdisini devre dışı
bırakmak için kullanır.

## Ne zaman kullanılır

Kendi "katla" kontrolünü göstermeden önce ya da `collapseGroup` çağrısının bir şey yapıp yapmayacağını bilmek için
(`false` iken `collapseGroup` düzeni değiştirmeden döndürür).

## Parametreler

- `layout`: `DockTree`.
- `groupId`: grubun id'si; örneğin `groupOf(layout, "console")?.id`.

## Dönüş değeri

Başka bir grup açıksa (katlanmamışsa) `true`. Bilinmeyen id, herhangi bir grup açıksa `true` verir; çünkü kontrol yalnızca
diğerleriyle ilgilidir.

## Örnek

```ts
import { canCollapse, groupOf } from "march/app-ui";

const g = groupOf(layout, "console");
const showCollapse = !!g && !g.collapsed && canCollapse(layout, g.id);
```

## Sık yapılan hatalar

- `false`'u "zaten katlanmış" saymak: "son açık grup" demektir; bunun için `group.collapsed`'a bak.
- Eski bir düzene bakarak karar vermek: güncel düzenle çağır.
