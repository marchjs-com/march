`menuItems(panel)`, bir menü panelindeki odak alabilen menü girdilerini belge sırasıyla döndürür. `role="menuitem"`,
`role="menuitemcheckbox"` ya da `role="menuitemradio"` taşıyan elementleri arar ve `disabled` özelliği doğru olanları
çıkarır. Sonuç, klavye gezinmesinin üzerinde dolaştığı listedir: `Menu` menü açılınca (tetikleyicide ↓ / ↑) ilk ya da
son girdiyi odaklamak için bunu kullanır ve ↑ ↓ Home End girdiler arasında gezsin diye `roving()`'e verir;
`ContextMenu` açılınca ilk girdiyi odaklamak için kullanır.

Kendi menü benzeri panelini kuran bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda `Menu` ve
`ContextMenu` bunu zaten yapar.

## Parametreler

- `panel` — panel elementi ya da `undefined` (panel henüz yokken). Ayraçlar, başlıklar ve menü girdisi rolü olmayan
  diğer elementler yok sayılır.

## Dönüş değeri

`HTMLElement` dizisi; boş olabilir. `undefined` ile `[]` döner; panel takılmadan önce de güvenle çağırabilirsin.

## Örnek

March menülerinin kullandığı girdiler üzerinde odağı gezdiren küçük, özel bir menü paneli:

```tsx
import { For } from "march";
import { menuItems } from "march/ui";

function ColorMenu(props: { colors: string[]; pick: (c: string) => void }) {
  let panel: HTMLElement | undefined;
  // move focus to the next / previous enabled entry, wrapping at the ends
  const move = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = menuItems(panel);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };
  return <div role="menu" on:keydown={move}
    ref={(el: HTMLElement) => { panel = el; queueMicrotask(() => menuItems(panel)[0]?.focus()); }}>
    <For each={props.colors}>{(c) => <button role="menuitem" tabindex="-1" on:click={() => props.pick(c())}>{c()}</button>}</For>
  </div>;
}
```

## Sık yapılan hatalar

- `aria-disabled="true"` taşıyan elementlerin atlanmasını beklemek: yalnızca `disabled` özelliği sayılır (devre dışı
  bir `<button>`). `aria-disabled` ile işaretli bir bağlantı girdisi listede kalır.
- Sonucu saklamak: girdiler açılışlar arasında değişir; bir tuşa basıldığında çağır.
