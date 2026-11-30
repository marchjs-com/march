`normalizeShortcut(combo)`, istediğin gibi yazılmış bir kısayolu tek bir kanonik metne çevirir; böylece aynı kısayolun iki
yazımı eşit çıkar. `"Shift+Ctrl+K"`, `"ctrl+shift+k"` ve `"control+shift+K"` hepsi `"ctrl+shift+k"` olur. Komut
yöneticisi kısayol çakışmalarını bununla bulur; kısayolları karşılaştırırken ya da saklarken sen de kullanabilirsin.

## Ne zaman kullanılır

- İki kısayolu karşılaştırmak, birini harita anahtarı yapmak ya da kendi kayıt defterinde yinelenenleri bulmak için.
- Tuş bağlamak ya da etiket göstermek için kullanılmaz: `hotkeys.bind(...)` zaten kombinasyonu ayrıştırır, etiketi
  (`"Ctrl+K"` ya da Mac simgesi) `formatKey` üretir.

## Nasıl çalışır

Metin `+` işaretinden bölünür ve (büyük/küçük harf duyarsız) ayrıştırılır. `mod`, Windows ve Linux'ta Ctrl, Mac'te Cmd
(`meta`) demektir; `control` `ctrl`, `cmd` `meta`, `option` `alt` olur. Tuş takma adları çözülür: `esc` `escape`,
`del` `delete`, `up` `arrowup`, `return` `enter`, `space` bir boşluk karakteri, `plus` `+`. Sonuçta değiştiriciler sabit
sırayla yazılır: `ctrl`, `meta`, `alt`, `shift`, ardından tuş; hepsi `+` ile birleştirilir.

`mod` platforma bağlı olduğundan `"mod+s"` Windows'ta `"ctrl+s"`, Mac'te `"meta+s"` verir: normalleştirilmiş değerleri aynı
makinede karşılaştır, taşınabilir bir biçim olarak saklama.

## Parametreler ve dönüş değeri

- `combo`: `"mod+shift+k"` gibi bir metin.
- Kanonik metni döndürür, örneğin `"ctrl+shift+k"`. Boş ya da yalnız değiştiriciden oluşan kombinasyonda tuşsuz bir metin
  çıkar.

## Örnek

```ts
import { normalizeShortcut, command, commands } from "march/managers";

normalizeShortcut("Shift+Ctrl+K");  // "ctrl+shift+k"
normalizeShortcut("mod+Esc");       // "ctrl+escape" on Windows, "meta+escape" on a Mac

// Two commands with different spellings still conflict:
command({ id: "a", title: "A", shortcut: "mod+k", run() {} });
command({ id: "b", title: "B", shortcut: "Control+K", run() {} });
commands.conflicts(); // [{ shortcut: "ctrl+k", ids: ["a", "b"] }] on Windows or Linux
```

## Sık yapılan hatalar

- Ham metinleri karşılaştırmak (`"mod+k" === "Ctrl+K"` yanlıştır).
- Normalleştirilmiş değeri kaydedip başka bir platformda yüklemek.
