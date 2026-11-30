`labelWithKey(label, combo)` bir eylemin adını klavye kısayoluyla birlikte, ipucunda beklenen biçimde yazar: Windows ve
Linux'ta `"Kaydet (Ctrl+S)"`, Mac'te `"Kaydet (⌘S)"`. Kısayol `formatKey` ile yazılır; böylece `mod` platformun doğru
değiştiricisine dönüşür ve tuşlar alışılmış adlarını alır (Esc, Enter, oklar). Kısayol yoksa etiketi olduğu gibi
döndürür; bu yüzden her eylem için koşul yazmadan çağırabilirsin.

## Ne zaman kullanılır

- Eyleminin kısayolu olan bir düğmenin ya da menü öğesinin `title`'ı veya ipucu: **labelWithKey**. ActionButton,
  `opts.key` taşıyan bir eylem için bunu kendisi yapar.
- Etiketten ayrı gösterilen yalnızca kısayol (menü satırında bir `Kbd`, yardım penceresi): **formatKey(combo)**.
- Kısayolun kendisini kaydetmek: **key(combo, fn)**; `labelWithKey` yalnızca metin yazar.

## Nasıl çalışır

`combo ? \`${label} (${formatKey(combo)})\` : label`. `formatKey` birleşimi ayrıştırır ve değiştiricileri platformun
gösterdiği gibi yazar: Mac'te ⌃ ⌥ ⇧ ⌘ sırasıyla simgeler ve ardından ayırıcısız tuş (`⌘⇧Z`); diğerlerinde `+` ile
birleştirilmiş sözcükler (`Ctrl+Shift+Z`). Platform fonksiyon çağrıldığında (tarayıcının platform metninden) okunur; bu
yüzden sonuç düz bir metindir, reaktif bir değer değildir; etiket değişirse yeniden çağır.

## Parametreler

- `label` — eylemin görünen adı, çevrilmiş olarak (`t\`Save\``).
- `combo` — kısayol (`"mod+s"`, `"shift+?"`); eylemin kısayolu yoksa `null` / `undefined` / `""`.

## Dönüş değeri

Etiket ve parantez içinde biçimlendirilmiş kısayol; kısayol yoksa yalnızca etiket.

## Örnek

```tsx
import { IconButton, labelWithKey, key } from "march/ui";
import { t } from "march";
import { save } from "march/icons";

function SaveButton(props: { onSave: () => void }) {
  // the same combination drives the shortcut and its hint, so they cannot drift apart
  const combo = "mod+s";
  key(combo, () => props.onSave(), { description: t`Save` });
  return <IconButton icon={save} label={t`Save`} title={labelWithKey(t`Save`, combo)} on:click={props.onSave} />;
}
```

## Sık yapılan hatalar

- Kısayolu metne elle yazmak (`"Kaydet (Ctrl+S)"`): Mac kullanıcıları yanlış tuşu görür. Birleşimi ver.
- Kısayolu erişilebilir ada koymak: ekran okuyucular kısayolları `aria-keyshortcuts` ile duyurur; `aria-label`'ı düz
  etikette tut, `labelWithKey`'i görünen ipucu için kullan.
- Dil değişince metnin kendiliğinden güncellenmesini beklemek: bu bir metindir; onu reaktif bir ifadenin içinde kur
  (JSX'te `title={labelWithKey(t\`Save\`, combo)}` yeterlidir).
