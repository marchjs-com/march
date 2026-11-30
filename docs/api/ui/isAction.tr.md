`isAction(value)`, bir değerin `action()` nesnesi olup olmadığını söyler: March'ın düğmelerde, menülerde, tablo
satırlarında ve komut paletinde çizdiği korumalı kullanıcı komutu. Bir tür koruyucusudur (type guard): `true` dönerse
TypeScript değeri `Action` olarak ele alır.

## Ne zaman kullanılır

- Hem eylemi hem başka bir şeyi (düz bir menü öğesi, bir fonksiyon) kabul eden bir prop ya da liste: nasıl
  çizileceğine ya da çalıştırılacağına `isAction(item)` ile karar ver.
- `items: (Action | MyItem)[]` alan ve yalnızca eylemler için `action.run()` çağırmak isteyen bir bileşen yazmak.
- Eylem oluşturmak: bu `action(label, fn, options)`'dır; `isAction` yalnızca sonucu tanır.
- Çalıştırmak: `action.run(...args)` (onay, yetki denetimi, meşgul durumu, bildirimler ve geri alma içeride olur).

## Nasıl çalışır

Her eylem `kind: "march.action"` işaretini taşır. `isAction`, değer `kind`'ı o metin olan bir nesne (ya da fonksiyon)
ise `true` döner; `null`, `undefined`, metin, sayı ya da sıradan nesneler için hata fırlatmadan `false` döner. Öbür
metotlara bakmaz; aynı `kind` ile elle yazdığın bir nesne de geçer.

## Parametreler

- `value` — herhangi bir şey.

## Dönüş değeri

Değer bir eylemse `true` (türünü `Action`'a daraltır); değilse `false`.

## Örnek

```tsx
import { action, isAction, Button, type Action } from "march/ui";

const remove = action("Delete", (id: string) => api.remove(id), { danger: true, confirm: "Delete it?" });

type Item = Action | { label: string; run: () => void };

function Toolbar(props: { items: Item[] }) {
  return <div class="toolbar">
    <For each={props.items}>{(item) => isAction(item())
      // an action knows its label, whether it is allowed and busy
      ? <Button disabled={(item() as Action).busy()} on:click={() => (item() as Action).run()}>{(item() as Action).label()}</Button>
      : <Button on:click={(item() as { run: () => void }).run}>{(item() as { label: string }).label}</Button>}
    </For>
  </div>;
}
```

## Sık yapılan hatalar

- `typeof item === "function"` ile denetlemek: eylem bir fonksiyon değil, nesnedir.
- `isAction`'ı yetki denetimi olarak kullanmak: yalnızca değerin ne olduğunu söyler; kullanıcının çalıştırıp
  çalıştıramayacağını `action.allowed()` söyler.
