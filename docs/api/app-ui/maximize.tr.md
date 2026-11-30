`maximize(layout, groupId)`, **bir grubu tüm çalışma alanını dolduracak biçimde açıp kapatır**. Diğer gruplar ağaçta ve
boyutlarıyla kalır ama bir grup büyütülmüşken gizlenir; aynı gruba yeniden uygulamak her şeyi geri getirir. Aynı anda en
çok bir grup büyütülmüş olur (`layout.max`).

## Ne zaman kullanılır

"Paneli büyüt" düğmesi ya da kısayolu için. Kullanıcının şeritlerle dolaşabildiği bir odak kipi için `focusOnly`; bir
grubu katlamak için `collapseGroup` kullan.

## Parametreler

- `layout`: `DockTree`.
- `groupId`: grubun id'si.

## Dönüş değeri

`max` değeri grubun id'si olan yeni bir `DockTree`; grup zaten büyütülmüşse `null` (açma/kapama). Katlanmış grup önce
açılır. Id bilinmiyorsa ya da grup değilse aynı `layout`.

## Örnek

```ts
import { maximize, groupOf } from "march/app-ui";

const g = groupOf(layout, "editor")!;
const filled = maximize(layout, g.id);
console.log(filled.max === g.id);          // true
console.log(maximize(filled, g.id).max);   // null: back to the normal layout
```

## Sık yapılan hatalar

- Panel id'siyle çağırmak: grup id'si ister.
- Diğer panellerin söküldüğünü ya da durumlarını yitirdiğini sanmak: yalnızca gizlenirler.
