`CodeEditor`, küçük bir IDE'nin kolaylıklarıyla kod yazma alanıdır: metin yazdıkça renklenir (bitmemiş kod da), imleçte
bir öneri listesi açılır, Tab girinti verir, parantezler kendini kapatır, Ctrl+F arar ve sorunlar altı çizilerek
işaretlenip altta bir durum satırı gösterilebilir. Gerçek bir `<textarea>` üzerine kuruludur; yazma, seçim, IME,
yazım denetimi ve ekran okuyucular yerel davranır. Hiçbir şeyi **çalıştırmaz, derlemez ya da denetlemez**: kodun
`value`'yu okur, ne anlama geldiğine karar verir ve düzenleyiciye ne göstereceğini (`marks`, `message`, `status`,
`complete`… ile) söyler. Onu düzenleme yüzeyi olarak düşün; dil bilgisini takmak sana düşer.

## Ne zaman kullanılır

- İnsanların bir parça kod yazması ya da düzenlemesi: bir formül, süzme ifadesi, CSS kuralı, JSON ayarı, kısa betik, bir
  oyun alanında bir bileşenin prop'ları.
- Tek satırlık kod girişi (`multiline={false}`): sorgu ya da düzenli ifade gibi.
- Kimsenin düzenlemediği kodu yalnızca **göstermek** için **CodeView** kullan (kopyalama ve satır numaraları var,
  düzenleme maliyeti yok).
- Düz metin ya da uzun yazı için **TextArea**. Çok dosyalı bir IDE için: CodeEditor ile kendi sekmelerini ve dil
  servisini birleştirerek kur.

## Nasıl çalışır

Bileşen bir kez çalışır. Metin aynı yerde üç kez çizilir: işaretler için arka katman (girinti kılavuzları, imlecin
satırı, eşleşen parantezler, kelimenin diğer geçişleri, bulma eşleşmeleri), renkli kopya ve üstte metni saydam
`<textarea>` (imleç ve seçim tarayıcının kendisidir). Renkler `tokenize`'dan (CodeView ile aynı belirteçleyici) gelir
ve tema belirteçleridir (`--m-syn-kw`, `--m-syn-str`, …); değişkenleri ayarlayarak yeniden biçimlendirirsin.

Değer her March denetimi gibi çalışır: düz bir başlangıç değeri, `value` olarak bir sinyal ya da
`bind:value={$code}`. `onChange` her düzenlemede metnin tamamıyla çağrılır.

**Öneriler.** `complete(ctx)`'i sen verirsin; yazdıktan sonra ve Ctrl+Space'te `{ value, caret, before, forced, typed }`
ile çağrılır. `{ from, to?, items }` (satırlar ve seçilen satırın değiştireceği metin aralığı) ya da liste yoksa `null`
döndür. Bir söz de döndürebilir (worker'daki dil servisi): metin ve imleç kımıldamadıysa, çözülünce liste açılır. Bir
satır `{ label, hint?, insert?, back?, again?, source?, head?, group?, doc?, priority? }` biçimindedir. `jsxCompleter`
tek bir JSX etiketinin prop'ları için hazır bir `complete`'tir. `suggest="ghost"` ile en olası satır imleçten sonra soluk
yazılır ve Tab onu alır.

**Bilgi.** `describe` vurgulu satırın tanımını gösterir; `signature` parantez içinde bir işlevin parametrelerini
gösterir; `hover` işaretçinin altındaki kelimeyi belgelendirir; `definition` (F12 / Ctrl+tıklama), `rename` (F2),
`format` (Shift+Alt+F), `fixes` (Ctrl+.) ve `references` (Shift+F12) verdiğinde o komutları açar.

**İşaretler ve durum satırı.** `marks` aralıkların altını çizer ya da yakıp söndürür (`kind`: `flash` bir kez parlar,
`error` ve `warning` altı çizili kalır; `title` ipucudur). `message` alt satırdır, `status` onun noktasıdır (`ok`,
`error`, `false`), `onMessage` mesajı düğmeye çevirir. `goTo` imleci dışarıdan bir yere koyar.

## Prop'lar

Tam liste uzun; aşağıdaki gruplar hepsini kapsar.

- Değer: `value` / `bind:value`, `onChange`, `readonly`, `disabled`, `id`, `name`, `class`, `m:color`.
- Dil: `lang` (varsayılan `"tsx"`; ayrıca js, ts, jsx, css, html, json, sh; renk istemiyorsan `""`), `palette`
  (varsayılan `"ide"`, ya da CodeView renkleri için `"theme"`), `tabSize` (varsayılan 2), `multiline` (`false`: Enter
  yeni satır yazmaz).
- Öneriler: `complete`, `describe`, `signature`, `suggest` (varsayılan `"list"` ya da `"ghost"`), `listOn` (varsayılan
  `"."`), `listAfter` (varsayılan 2), `sources` / `source` / `onSourceChange` (satırları `source`'a göre süzen çipler),
  `suggestionsLabel`.
- Düzenleme yardımcıları, hepsi varsayılan olarak açık ve her biri bir boolean (ya da getter): `autoClose`,
  `bracketColors`, `matchBrackets`, `guides`, `currentLine`, `occurrences`, `pasteIndent`, `linkedTags`, `multiCursor`,
  `stickyScroll`, `folding`. `keys` `false` (düzenleyici tuşu yok: Tab odağı taşır) ya da tek tek komutları kapatan bir
  nesne alır (`{ comment: false }`).
- Oluk: `lineNumbers` (varsayılan kapalı), `lineMarks`, `activeLine` (hata ayıklayıcının satırı), `onGutter`.
- Görünüm: `fontSize` / `onFontSizeChange` (Ctrl+= / Ctrl+- / Ctrl+0), `lineHeight` (1.7), `flash`, `colorOf`, `inlays`.
- Alt çubuk: `message`, `status`, `onMessage`, `hint`, `copy` (varsayılan true), `copyLabel`, `shortcuts` (tuş menüsü,
  varsayılan true), `moreShortcuts`, `shortcutsLabel`.
- Geçmiş: `history` (`{ key?, limit? }`, varsayılan sınır 500; `key` onu `sessionStorage`'da tutar; `false`: tarayıcının
  geri alması).
- Diğer: `onSave` (Ctrl+S), `onBlur`, `inputRef`, `label` (varsayılan "Code").

## Örnek

```tsx
import { CodeEditor, jsxCompleter } from "march/ui";

function PropsEditor() {
  let $code = '<Button variant="primary">Save</Button>';
  // Your own check: here, a missing closing tag
  const bad = () => !$code.includes("</Button>");
  return <CodeEditor bind:value={$code} lang="tsx" lineNumbers
    status={bad() ? "error" : "ok"}
    message={bad() ? "Missing </Button>" : "Looks good"}
    marks={bad() ? [{ from: 0, to: $code.length, kind: "error", title: "Unclosed tag" }] : []}
    complete={jsxCompleter({ tag: "Button", props: [
      { name: "variant", hint: "look", values: ["primary", "secondary", "ghost"] },  // variant="…" offers its values
      { name: "disabled" },                                                          // a bare prop
    ] })}
    onSave={(code) => console.log("saved", code)} />;
}
```

## Erişilebilirlik ve klavye

Alan, `label` ile adlandırılmış yerel bir `<textarea>`'dır ve alt satırla tanımlanır (kibar bir canlı bölge: yeni mesaj
okunur). Renkli kopya yardımcı teknolojilerden gizlenir. Liste açıkken alan odağı tutar ve `aria-controls` /
`aria-activedescendant` alır: ↑ ↓ gezer, Enter ya da Tab seçer, Escape kapatır, Ctrl+Space açar. Düzenleyici tuşları bir
IDE'ninkilerdir: Tab / Shift+Tab girinti, Enter girintiyi korur, Ctrl+/ yorum, Alt+↑/↓ satır taşır, Ctrl+F / Ctrl+H bul ve
değiştir, Ctrl+G satıra git. Tab düzenleyiciye aittir ve klavye kullanıcılarını tuzağa düşürebilir: **Esc, sonra Tab**
düzenleyiciden çıkarır, `keys={false}` Tab'ı sayfaya geri verir. Alt satırdaki "Keyboard shortcuts" menüsü her tuşu
listeler. Yakıp söndürme animasyonu azaltılmış harekette atlanır.

## Sık yapılan hatalar

- Doğrulama yapmasını beklemek: `marks`, `message` ve `status`'u kendin hesaplamadıkça hiçbir şey denetlenmez.
- Yanlış `from` ile öneri döndürmek: seçim `[from, to)` aralığını değiştirir; `ctx.caret` eksi yazılan kelimenin
  uzunluğunu kullan.
- `onChange`'den her tuşta değeri yeniden yazmak (kırpmak, yeniden biçimlendirmek): imleç zıplar. Düzenlemeyi `onBlur`'da
  ya da `format` ile yap.
- Sayfanın zaten Ctrl+S, Ctrl+F ya da Tab kullandığı bir yere koymak: düzenleyici odaktayken bunları alır; tek tek
  `keys` ile kapat.
