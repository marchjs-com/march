`maskInput(el, spec, options?)`, bir maskeyi gerçek bir `<input>` öğesinde çalıştırır. `TextInput mask` ve
`use:mask`'in altındaki motordur: girdiyi ve bir maskeyi verirsiniz; her yazma, silme, yapıştırma, bırakma, kesme,
otomatik doldurma ve geri alma maskeden geçer, imleç kişinin beklediği yerde kalır. Durumu okumak ve dışarıdan değer
vermek için bir denetleyici döndürür.

## Ne zaman kullanılır

- Kendi denetlediğiniz herhangi bir düz `<input>`'ta ya da kendi bileşeninizde maske: **maskInput**.
- Sıradan formlarda: `<TextInput mask="…" />` ya da `<input use:mask="…" />`; bunu sizin yerinize çağırırlar, bileşen
  kaldırılınca temizlerler ve reddedilen karakter sarsıntısını eklerler.
- Yalnız değer biçimlendirme (girdi yok): `formatMask`, `unmask`, `maskInfo`.

## Parametreler

- `el` — bir `HTMLInputElement`.
- `spec` — herhangi bir `MaskSpec` (bkz. `compile`).
- `options.placeholder` — `"lazy"` (varsayılan: ayraçlar yazdıkça çıkar), `"eager"` (alan odaktayken ya da değer varken tüm
  şablon alanda durur: `(___) ___`), `"ghost"` (lazy gibi; kalanı çağıran soluk çizer), `"none"`.
- `options.value` — `onChange`'e giden: `"raw"` (varsayılan), `"masked"` (görünen metin) ya da `"parsed"` (sayı, ISO tarih).
- `options.onChange(value, state)` — değer değişti. `onComplete(state)` — tüm zorunlu yuvalar az önce doldu.
  `onReject(text, state)` — yazılan ya da yapıştırılan karakterler reddedildi. `onUpdate(prev, next, cause)` — her
  değişiklikten sonra; `cause` `"type"`, `"delete"`, `"paste"`, `"set"`, `"undo"` ya da `"blur"` (animasyonlar için).
- `options.history` — girdinin kendi geri al/yinele'si (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z); varsayılan `true`, çünkü değeri
  yeniden yazmak tarayıcının yerel geçmişini bozar.

## Dönüş: denetleyici

- `state()` — tepkisel okuyucu: `{ text, raw, complete, pos, rest, error, value, name }`. Etkide ya da JSX'te okuyun.
- `set(value)` — değeri koddan verir (`value`'nun dediği gibi ham, maskeli ya da ayrıştırılmış); `onChange` çağırmaz.
- `setMask(spec)` — başka maskeye geçer; ham değer ona yerleştirilir.
- `undo()`, `redo()` — yapacak bir şey yoksa `false` döner. `mask()` — derlenmiş maske. `destroy()` — dinleyicileri kaldırır.

## Nasıl çalışır

Her düzenleme `beforeinput`'tan gelir, maske tarafından ham değere uygulanır ve doğru imleçle geri yazılır; IME yazımı
bitene dek olduğu gibi bırakılır. Maskenin önerdiği öznitelikler (`inputmode`, `autocomplete`, `dir`) öğenin kendisinde
yoksa yazılır. Alandan çıkınca maske değeri toparlar (`commit`: ondalıkları tamamlar, sayıyı sınırlar) ve hata her değer
için gösterilir. Alanda hazır bir değer varsa denetleyici başlarken ayrıştırılır. Bileşen içinde sahiple birlikte temizlenir;
dışında `destroy()` çağırın.

## Örnek

```tsx
import { onCleanup } from "march";
import { maskInput } from "march/mask";
import { cardNumber } from "march/mask/presets";

function CardField() {
  let $type = "";
  let $ok = false;
  return <label>Card
    <input
      ref={(el) => {
        // $type shows "amex" / "visa" once the first digits are known
        const m = maskInput(el, cardNumber(), {
          placeholder: "eager",
          onUpdate: (_, next) => { $type = next.name ?? ""; $ok = next.complete && !next.error; },
        });
        onCleanup(() => m.destroy());
      }}
    />
    <span>{$type}</span>
  </label>;
}
```

## Sık yapılan hatalar

- `el.value = …` yazmak: `set()` kullanın; doğrudan yazım durumu atlar (yeniden ayrıştırılır ama geçmiş ve geri
  çağrılar uyumsuz kalır).
- Bileşen dışında `destroy()`'u unutmak: dinleyiciler öğede kalır.
- Her çizimde yeni satır içi spec ile çağırmak: maskeyi bir kez kurun (bkz. `compile`).
