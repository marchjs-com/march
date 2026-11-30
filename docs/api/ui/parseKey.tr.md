`parseKey`, `"mod+shift+k"` gibi bir kısayol metnini okur ve hangi tuşu, hangi değiştirici tuşlarla kastettiğini söyleyen
düz bir nesne döndürür. March'ta kısayolla ilgili her şeyin ilk adımıdır: `key()` kaydetmek, eşleştirici klavye
olayıyla karşılaştırmak, `formatKey()` etiketi çizmek için bunu kullanır. Kendi kısayol işlemeni yazarken sen de
çağırırsın.

## Ne zaman kullanılır

- Bir `KeyboardEvent`'i bir kombinasyonla kendin karşılaştırmak: bir kez çözümle, sonra tuşu ve değiştiricileri
  karşılaştır.
- Bir kısayol metninin içeriğini okumak (kullanıcının tuşları yeniden atadığı bir ayar ekranı için).
- Yalnızca kısayol kaydetmek için **key()**, yalnızca etiketini çizmek için **formatKey()** kullan; ikisi de kodunda
  `parseKey` gerektirmez.

## Nasıl çalışır

Metin küçük harfe çevrilir ve `+` işaretinden bölünür. Her parça ya değiştirici tuştur ya da tuşun kendisi:

| Parça | Ayarlar |
|---|---|
| `mod` | Mac'te `meta`, diğerlerinde `ctrl` (bkz. `isMac`) |
| `ctrl`, `control` | `ctrl` |
| `cmd`, `meta` | `meta` |
| `alt`, `option` | `alt` |
| `shift` | `shift` |
| diğer her şey | `key` |

Tuş adları `KeyboardEvent.key`'in bildirdiği gibi küçük harflidir; kolay takma adlar vardır: `esc` → `escape`, `del` →
`delete`, `space` → `" "`, `up` / `down` / `left` / `right` → `arrowup` …, `plus` → `+`, `return` → `enter`. Sondaki boş
parça artı tuşunun kendisi demektir (`"ctrl++"`). Boş ya da yalnız değiştirici içeren metin `key: ""` verir.

## Parametreler

- `combo` — kısayol metni. Önce `String()` ile metne çevrilir.

## Dönüş değeri

Bir `ParsedKey`: `{ key: string, ctrl: boolean, meta: boolean, alt: boolean, shift: boolean }`. Her çağrıda yeni bir nesne.

## Örnek

```tsx
import { parseKey } from "march/ui";

// parse once, outside the handler
const openPalette = parseKey("mod+k");

function Editor() {
  return <div tabindex="0" on:keydown={(e: KeyboardEvent) => {
    const k = openPalette;
    if (e.key.toLowerCase() === k.key && e.ctrlKey === k.ctrl && e.metaKey === k.meta && e.altKey === k.alt) {
      e.preventDefault();
      console.log("open the palette", openPalette); // { key: "k", ctrl: true, meta: false, … } on Windows
    }
  }}>…</div>;
}
```

## Sık yapılan hatalar

- Modül yüklenirken çözümleyip `mod`'un sonradan platforma göre değişmesini beklemek: `mod` çözümleme anında belirlenir.
- `"g u"` gibi diziler yazmak: yalnızca tek bir akor (değiştiriciler artı tek tuş) desteklenir.
- Yalnızca `e.key` ile `parsed.key`'i karşılaştırmak: değiştiricileri de karşılaştır; yoksa `k` ile `Ctrl+K` aynı
  görünür. `?` gibi çoğu düzende Shift gerektiren sembol tuşlarında Shift'i karşılaştırmadan çıkar.
