`isSep(item)`, bir menü girdisinin ayraç olup olmadığını söyler. Bir `MenuItem` listesinde (`Menu`, `ContextMenu` ve
`OverflowToolbar`'ın More menüsü kullanır) ayraç iki şekilde yazılabilir: `"-"` metni ya da `{ separator: true }`
nesnesi. `isSep` ikisini de tanır ve onlar için `true`, diğer her girdi (düz öğe, `action()`) için `false` döner. Aynı
zamanda bir TypeScript tür korumasıdır: `if (isSep(it))` sonrasında derleyici `it`'in ayraç olduğunu, `else` kolunda
ise etiketi olan gerçek bir girdi olduğunu bilir.

Menü girdilerini kendisi çizen ya da işleyen bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama
kodunda `items` içine yalnızca `"-"` yazarsın.

## Parametreler

- `it` — tek bir `MenuItem`: `MenuItemSpec`, `Action`, `"-"` ya da `{ separator: true }`.

## Dönüş değeri

Girdi ayraçsa `true`, değilse `false`.

## Örnek

Menünün gerçekten göstereceği girdileri ayraçları saymadan sayıp menüyü hiç çizip çizmeyeceğine karar vermek:

```tsx
import { If } from "march";
import { Menu, isSep, itemVisible, type MenuItem } from "march/ui";
import { more } from "march/icons";

function RowMenu(props: { items: MenuItem[]; row: unknown }) {
  // hide the trigger when no real entry is left for this row
  const real = () => props.items.filter((it) => !isSep(it) && itemVisible(it, [props.row])).length;
  return <If when={real() > 0}>
    <Menu icon={more} label="Row actions" items={props.items} args={[props.row]} />
  </If>;
}
```

## Sık yapılan hatalar

- Ayraç olarak `"—"` ya da `"---"` kullanmak: yalnızca tek `"-"` metni ayraçtır. Başka bir metin ne ayraçtır ne de
  geçerli bir girdi.
- `it === "-"` kontrolünü kendin yazmak: `{ separator: true }`'yu kaçırır. `isSep` kullan.
