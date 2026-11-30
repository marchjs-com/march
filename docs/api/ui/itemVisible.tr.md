`itemVisible(item, args)`, bir menü girdisinin şu anda gösterilip gösterilmeyeceğine karar verir. `Menu` ve
`ContextMenu` paneli her çizildiğinde her girdi için bunu çağırır ve `false` dönenleri dışarıda bırakır. Kural girdinin
türüne göre değişir:

- ayraç (`"-"` ya da `{ separator: true }`): her zaman `true` (Menu ayraçları korur; `OverflowToolbar`'ın More menüsü
  onları ayrıca toparlar);
- `action()` nesnesi: `action.visible(...args)`; geçerli kullanıcıda eylemin `can` yetkisi yoksa ya da `hidden(...args)`
  seçeneği true dönerse `false` olur;
- düz girdi: `hidden` (boolean ya da erişimci) doğru değilse ve kullanıcı `can` yetkisine sahipse `true` (erişim
  modülünün `can()`'i ile denetlenir).

Erişimcileri ve erişim durumunu okuduğundan, bir reaktif fonksiyon içinde çağrıldığında bir yetki ya da `hidden`
sinyali değişince menü güncellenir.

Bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda girdiye `hidden` / `can` (ya da eyleme
`can` / `hidden`) verirsin; bu kuralı Menu senin için uygular.

## Parametreler

- `it` — tek bir `MenuItem`.
- `args` — menünün argümanları (`Menu`'nün `args`'ı); bir eylemin `visible` kontrolüne verilir. Düz girdiler onları yok
  sayar.

## Dönüş değeri

Girdi çizilmeliyse `true`, dışarıda bırakılmalıysa `false`.

## Örnek

```tsx
import { itemVisible, type MenuItem } from "march/ui";

// a custom command list built from the same entries as a Menu
function QuickActions(props: { items: MenuItem[]; row: unknown }) {
  const shown = () => props.items.filter((it) => itemVisible(it, [props.row]));
  return <p class="quick">{() => shown().length} actions available</p>;
}
```

## Sık yapılan hatalar

- `disabled` bir girdinin gizlenmesini beklemek: `disabled` girdiyi görünür ve soluk bırakır; kaldırmak için `hidden`
  ya da `can` kullan.
- `hidden`'ı satıra bağlı eylemler için `args`'ı unutmak: eylem o zaman argümansız denetlenir.
