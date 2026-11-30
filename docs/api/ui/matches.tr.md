`matches(e, combo)` tek bir soruyu yanıtlar: bu klavye olayı bu tuş birleşimine mi basıldı? Birleşimi insanların
okuduğu gibi yazarsın (`"mod+s"`, `"shift+enter"`, `"escape"`); fonksiyon onu olayın tuşu ve değiştirici bayraklarıyla
karşılaştırır. Genel kısayol kaydının (`key()`) kullandığı eşleştirmenin aynısıdır; bir bileşen sayfa geneline hiçbir şey
kaydetmeden kendi `keydown` işleyicisinde kendi tuşlarını ele alabilsin diye ayrıca dışa aktarılır.

## Ne zaman kullanılır

- Yalnız bir öğe odaktayken anlamlı bir tuş (liste satırında Enter, açılır pencerede Escape, yorum kutusunda mod+Enter):
  o öğenin `onKeyDown`'ı içinde **matches**.
- Sayfanın her yerinde çalışması ve yardım penceresinde görünmesi gereken bir kısayol: `march/ui`'den **key()**; kaydeder,
  sahibiyle birlikte temizlenir ve açıklamalı kısayolları listeler.
- Bir düzenleyicinin geri al / yinele tuşları: **undoKeys** mod+Z, mod+Shift+Z ve mod+Y'yi tek çağrıda ele alır.
- Yalnızca kısayolun etiketi ("Ctrl+S" / "⌘S"): **formatKey** ya da **labelWithKey**.

## Nasıl çalışır

Birleşim önce `parseKey` ile `{ key, ctrl, meta, alt, shift }` nesnesine çevrilir: parçalar `+` ile bölünür, büyük-küçük
harf önemsizdir, `mod` Apple platformlarında Meta (⌘), diğerlerinde Ctrl olur ve takma adlar çözülür (`esc` → `escape`,
`del` → `delete`, `space` → `" "`, `up` / `down` / `left` / `right` → ok tuşları, `plus` → `+`, `return` → `enter`;
`ctrl++` Ctrl ve artı tuşu demektir). Sonra:

- olayın küçük harfe çevrilmiş `key` değeri ayrıştırılan tuşla birebir aynı olmalıdır (`"s"` hem `s`'yi hem `S`'yi
  yakalar);
- Ctrl, Meta ve Alt yazıldığı gibi olmalıdır: `"mod+s"` Ctrl+Alt+S'yi yakalamaz;
- Shift harf ve rakamlarda yazıldığı gibi olmalıdır ama **sembol tuşlarında yok sayılır**, çünkü `?`, `!` ya da `+`
  yazmak çoğu klavye düzeninde Shift ister.

Metin yerine önceden ayrıştırılmış bir nesne de verebilirsin; işleyici çok sık çalışıyorsa `parseKey` ile bir kez
ayrıştır. Hiçbir genel durumu okumaz, yan etkisi yoktur; senin yerine `preventDefault` çağırmaz.

## Parametreler

- `e` — `KeyboardEvent` (`onKeyDown`, `on:keydown` ya da `addEventListener("keydown", …)`'ten).
- `combo` — metin olarak birleşim (`"mod+k"`, `"alt+arrowup"`, `"/"`, `"shift+?"`) ya da `parseKey`'den bir `ParsedKey`.
  Yalnız tek akor: `"g u"` gibi diziler desteklenmez.

## Dönüş değeri

Olay o birleşimse `true`, değilse `false`.

## Örnek

```tsx
import { matches } from "march/ui";

function CommentBox(props: { send: (text: string) => void }) {
  let $text = "";
  const onKeyDown = (e: KeyboardEvent) => {
    // mod+Enter sends: Ctrl+Enter on Windows / Linux, Cmd+Enter on a Mac
    if (matches(e, "mod+enter")) {
      e.preventDefault();
      props.send($text);
      $text = "";
    }
    // Escape clears the draft
    else if (matches(e, "escape")) $text = "";
  };
  return <textarea bind:value={$text} onKeyDown={onKeyDown} aria-label="Comment" />;
}
```

## Sık yapılan hatalar

- `e.key`'i elle karşılaştırmak (`e.key === "s" && e.ctrlKey`): birincil değiştiricinin ⌘ olduğu Mac'te ve Caps Lock
  açıkken bozulur. `matches(e, "mod+s")` ikisini de kapsar.
- Bir dizinin (`"g g"`) eşleşmesini beklemek: yalnızca tek akorlar anlaşılır.
- Tarayıcının da kullandığı tuşlarda (mod+S sayfayı kaydeder, mod+P yazdırır) `e.preventDefault()`'u unutmak: `matches`
  yalnızca yanıt verir, tarayıcıyı durdurmaz.
- `?`'yi yakalamak için `"shift+/"` yazmak: olayın tuşu o zaman `/` değil `?`'dir. `"?"` yaz (sembollerde Shift yok
  sayılır).
