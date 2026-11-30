`Kbd` bir klavye tuşunu ya da kısayolu küçük, kabarık bir tuş başlığı olarak çizer: "Kapatmak için `<Kbd>Esc</Kbd>`",
"Ara `<Kbd keys="mod+k" />`". Klavye girdisi için olan HTML öğesini, gerçek bir `<kbd>` üretir. `keys` verirsen
kısayolu kullanıcının platformuna göre de yazar: tek bir dizgi Mac'te "⌘K", Windows ve Linux'ta "Ctrl+K" olur; March'ın
kısayol sistemi (`key()`, `formatKey`, kısayol listesi) de aynı biçimde okur ve gösterir.

## Ne zaman kullanılır

- Bir ipucunda, menü öğesinde, araç ipucunda ya da yardım sayfasında tuş veya kısayol: **Kbd**.
- Düğüm konamayan düz bir dizgi içinde kısayol (`title`, ipucu metni): `march/ui`'deki `formatKey("mod+s")` aynı
  metni döndürür ("Ctrl+S" / "⌘S").
- Terminal komutları bloğu: `lang="sh"` ile **CodeView**; cümle içindeki kod kelimesi: `<code>`.

## Nasıl çalışır

`Kbd` bir kez çalışır ve `<kbd class="m-kbd">` döndürür.

- `keys` verilmişse metin `formatKey(keys)` olur: dizgi `+` işaretinden bölünür, büyük/küçük harf ayrımı yapılmadan
  okunur ve platforma göre yazılır. Değiştirici tuşlar: `mod` (Apple platformlarında ⌘, diğerlerinde Ctrl),
  `ctrl` / `control`, `cmd` / `meta`, `alt` / `option`, `shift`. Tuş takma adları: `esc`, `del`, `space`,
  `up` / `down` / `left` / `right`, `return`, `plus`. Adlı tuşlar kısa etiket alır (Esc, Enter, Space, Del, oklar
  ↑ ↓ ← →); diğer tuşlar büyük harfe çevrilir (`k` → `K`). macOS'te değiştiriciler ayraçsız simgelerdir (`⌃⌥⇧⌘`);
  diğer sistemlerde `+` ile birleşen sözcükler (`Ctrl+Alt+Shift+Win`).
- `keys` erişimci ya da sinyal olabilir; değişince metin güncellenir.
- `keys` yoksa alt öğeler yazıldığı gibi gösterilir (`<Kbd>Tab</Kbd>`, bir ikon, herhangi bir şey).
- Görünüm `kbd.css`'ten gelir: alt gölgeli, kenarlıklı bir yüzey, küçük ve soluk yazı; tek harf kare bir tuş olsun
  diye en az 1.25rem genişlik.

## Prop'lar

- `keys` — `"mod+k"`, `"shift+enter"`, `"ctrl+alt+del"` gibi bir kısayol dizgisi. Dizgi ya da erişimci. Verilince alt
  öğeler yok sayılır.
- `children` — `keys` verilmediğinde tuş metni.
- `class` — `m-kbd`'nin yanına kendi sınıfların.

## Örnek

```tsx
import { Kbd, Button } from "march/ui";

function SearchHint(props: { open: () => void }) {
  return <p class="hint">
    {/* written per platform: ⌘K on a Mac, Ctrl+K elsewhere */}
    <Button variant="link" on:click={props.open}>Search</Button> with <Kbd keys="mod+k" />,
    close with <Kbd>Esc</Kbd>.
  </p>;
}

function SaveShortcut() {
  let $advanced = false;
  // a live shortcut: the label follows the signal
  return <label>
    <input type="checkbox" bind:checked={$advanced} /> Save as copy
    <Kbd keys={$advanced ? "mod+shift+s" : "mod+s"} />
  </label>;
}
```

## Erişilebilirlik ve klavye

`<kbd>`, bunu bildiren ekran okuyucularda klavye girdisi olarak duyurulur ve metni gerçek metindir. "⌘K" gibi bir macOS
simge dizisi harf harf okunabilir; kısayol bir öğenin asıl konusuysa yakınında sözle de yaz ya da `aria-label` ver.
`Kbd` odaklanmaz ve tek başına hiçbir şey yapmaz: yalnızca tuşu gösterir. Kısayolu ayrıca kaydet (`march/ui`'deki
`key()`).

## Sık yapılan hatalar

- Platformu kendin yazmak (`<Kbd>Ctrl+K</Kbd>`): Mac kullanıcısı yanlış tuşu görür. `keys="mod+k"` kullan.
- `Kbd`'nin kısayolu kaydetmesini beklemek: yalnız gösterir.
- Bir kısayolu aralarına `+` koyarak birkaç `Kbd`'ye bölmek: tek bir `Kbd keys="mod+shift+p"` birleşimin tamamını
  zaten yazar.
