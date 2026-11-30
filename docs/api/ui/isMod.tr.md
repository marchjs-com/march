`isMod(e)` bir olay sırasında platformun birincil değiştiricisinin basılı olup olmadığını söyler: Windows ve Linux'ta
Ctrl, Mac'te ⌘ (Meta). March'ın tuş birleşimlerindeki "mod"un (`"mod+s"`) karşılığıdır; klavye ya da işaretçi, her olay
işleyicisinde kullanabileceğin düz bir denetim olarak: yeni sekmede açmak, seçime öğe eklemek ya da menüyü açık tutmak
için Ctrl / ⌘ ile tıklama.

## Ne zaman kullanılır

- Değiştiriciyle davranışı değişen bir işaretçi eylemi (mod+tıklama birden çok satır seçer, mod+tekerlek tuvali
  yakınlaştırır): `click`, `pointerdown` ya da `wheel` işleyicisinde **isMod**.
- Tam bir tuş birleşimi (mod+S, mod+Shift+Z): tuşu ve diğer değiştiricileri de denetleyen **matches(e, "mod+shift+z")**.
- Sayfa genelinde bir kısayol: **key("mod+k", fn)**.

## Nasıl çalışır

`e.ctrlKey || e.metaKey` döndürür. Bu bilerek gevşektir: platformu sormaz, iki tuştan birini kabul eder. Mac'te
Ctrl+tıklama sistemin sağ tıklamasıdır ve beklenen değiştirici ⌘'dir; Windows'ta Meta tuşu Windows tuşudur ve sayfaya
nadiren ulaşır. İkisini de kabul etmek, denetimin insanların gerçekte kullandığı klavyeyle (Mac'te Windows klavyesi,
uzak masaüstü) platformu tahmin etmeden çalışmasını sağlar. Yalnızca iki bayrağı okur; bu yüzden `ctrlKey` ve `metaKey`
taşıyan her nesneyle çalışır: `KeyboardEvent`, `MouseEvent`, `PointerEvent`, `WheelEvent`.

## Parametreler

- `e` — boolean `ctrlKey` ve `metaKey` taşıyan bir olay (ya da herhangi bir nesne).

## Dönüş değeri

Ctrl ya da ⌘ basılıysa `true`, değilse `false`.

## Örnek

```tsx
import { isMod } from "march/ui";
import { For } from "march";

function FileList(props: { files: { id: string; name: string }[] }) {
  let $selected: string[] = [];
  const pick = (e: MouseEvent, id: string) => {
    // mod+click adds to (or removes from) the selection; a plain click selects only this file
    if (isMod(e)) $selected = $selected.includes(id) ? $selected.filter((x) => x !== id) : [...$selected, id];
    else $selected = [id];
  };
  return <ul role="listbox" aria-multiselectable="true">
    <For each={props.files} key="id">{(f) =>
      <li role="option" aria-selected={$selected.includes(f().id)} onClick={(e: MouseEvent) => pick(e, f().id)}>{f().name}</li>}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- Yalnızca `e.ctrlKey`'e bakmak: Mac kullanıcıları ⌘'e basar, özellik onlar için hiç çalışmaz.
- Bir kısayolu tanımak için `isMod` kullanmak: mod+Alt+S de bundan geçer. Tuşlar için `matches(e, "mod+s")` kullan.
- Bir eylemi yalnız mod+tıklamaya bağlamak: klavye ve dokunmatik kullanıcılarının başka bir yola (onay kutusu, menü
  öğesi) ihtiyacı vardır.
