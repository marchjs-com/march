`ICON_GROUPS`, `IconPicker`'ın varsayılan olarak ızgaranın üstünde gösterdiği süzgeç chip'lerinin listesidir: Arrows,
Files, Media, Messages, People, Layout ve Filled. Her öğe bir `IconGroup`'tur — `{ id, label, match }` — ve `match` bir
ikonun o gruba girip girmediğine karar verir. Kendi süzgeç listeni ondan kurabilmen için dışa aktarılır: yerleşik
gruplardan bazılarını tutar, sıralarını değiştirir ya da yanlarına kendi grubunu eklersin.

## Neler içerir

| `id` | Etiket (çevrilir) | `match` şu adlı ikonları tutar… |
|---|---|---|
| `arrows` | Arrows | arrow, chevron, corner, undo, redo, refresh, rotate içeren |
| `files` | Files | file, folder, archive, save, download, upload, clipboard, copy, book içeren |
| `media` | Media | play, pause, step, music, video, image, camera, mic, volume, film, monitor içeren |
| `messages` | Messages | mail, message, phone, bell, send, chat, inbox, share, at içeren |
| `people` | People | user, heart, smile, thumb, award, star içeren |
| `layout` | Layout | layout, panel, column, grid, sidebar, list, table, layers, maximize, minimize içeren |
| `filled` | Filled | dolgulu çizilen (ikon tanımında `fill` olan) |

RegExp olan `match` ikonun dışa aktarım adında (büyük/küçük harf duyarsız) denenir; işlev olan `match`
`(name, iconDef)` alır. Etiketler `t` çağıran işlevlerdir; uygulamanın dilini izlerler.

## IconPicker onu nasıl kullanır

`IconPicker`, `groups`'u bir kez okur: `undefined` `ICON_GROUPS` demektir, `false` hiç chip yok demektir, bir dizi
olduğu gibi kullanılır. Kişi birkaç chip'i birden açabilir; bir ikon seçili gruplardan **herhangi birine** (ve aramaya)
uyuyorsa gösterilir. Hiçbir chip açık değilse tüm ikonlar görünür. Eşleşme ada göre olduğundan başka adlar kullanan bir
ikon seti (Lucide paketi) de aynı sözcüklerle süzülür.

## Örnek

```tsx
import { IconPicker, ICON_GROUPS, type IconGroup } from "march/ui";

// keep three built-in filters and add one for commerce icons
const groups: IconGroup[] = [
  ...ICON_GROUPS.filter((g) => ["arrows", "files", "messages"].includes(g.id)),
  { id: "shop", label: "Shop", match: /cart|bag|tag|credit|wallet|receipt/i },
];

function MenuItemEditor() {
  let $icon: string | null = "file";
  return <IconPicker value={$icon} onChange={(name) => { $icon = name; }} groups={groups} />;
}
```

## Sık yapılan hatalar

- Diziyi değiştirmek (`ICON_GROUPS.push(…)`): paylaşılan, salt okunur bir listedir; yukarıdaki gibi yeni dizi kur.
- Kendi grubun için var olan bir `id`'yi kullanmak: chip'ler `id` ile izlenir; aynı id'li iki grup birlikte açılıp
  kapanır.
- `g` bayraklı RegExp yazmak: `test` son konumunu hatırlar ve ikon atlar; `g`'yi koyma.
