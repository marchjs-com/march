`comboOf()`, bir öğenin duyurduğu klavye kısayolunu okur ve `"mod+shift+s"` gibi bir kombinasyon metni olarak döndürür.
Kısayol ipucu rozetleri her düğmenin yanına ne yazacağını bununla bilir; aynı yanıta ihtiyaç duyan bir araçta, örneğin
herhangi bir denetimin kısayolunu gösteren özel bir ipucunda, sen de kullanabilirsin.

## Ne zaman kullanılır

- Bir öğen var ve kısayol metnini istiyorsun: `formatKey(comboOf(el))` platforma göre "Ctrl+Shift+S" ya da "⌘⇧S" verir.
- Tüm uygulamanın kısayollarını (bir öğeye bağlı olmayanlar dahil) listelemek için `shortcutHints.entries()` kullan.

## Nasıl çalışır

Bir öğe kısayolunu iki yolla bildirebilir; `comboOf` bu sırayla bakar:

1. `data-hotkey="mod+shift+s"`: March'ın kendi niteliği; değer yazıldığı gibi döner.
2. `aria-keyshortcuts="Control+Shift+S"`: standart ARIA niteliği. Boşlukla ayrılmış birden çok kısayol listelenmişse
   ilki alınır ve sonuç küçük harfe çevrilir (`"control+shift+s"`).

`command:id` ile bir komuta bağlanan düğmeler `aria-keyshortcuts`'i kendileri koyar, onlar da bulunur. Öğede
ikisi de yoksa `null` döner. Yalnızca nitelik okur; kısayolun gerçekten bağlı olup olmadığına bakmaz.

## Parametreler

- `el` — okunacak öğe.

## Dönüş değeri

Kombinasyon metni ya da `null`.

## Örnek

```ts
import { comboOf } from "march/managers/shortcut-hint";
import { formatKey } from "march/ui";

const save = document.querySelector<HTMLElement>("#save")!;
save.setAttribute("data-hotkey", "mod+s");
const combo = comboOf(save);                       // "mod+s"
if (combo) save.title = `Save (${formatKey(combo)})`; // "Save (Ctrl+S)" or "Save (⌘S)"
```

## Sık yapılan hatalar

- İki niteliğin birleşmesini beklemek: `data-hotkey` kazanır, varsa `aria-keyshortcuts` okunmaz.
- Sonucu doğrudan ekrana vermek: `aria-keyshortcuts` değerleri ARIA adlarını (`Control`) kullanır; platforma uygun
  etiket için `formatKey`'den geçir.
