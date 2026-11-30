`Textarea`, birden çok satıra yayılan metin için alandır: bir açıklama, bir yorum, bir özgeçmiş, bir JSON parçası, bir
adres listesi. Temanın çerçevesi ve odak halkasıyla yerel bir `<textarea>` çizer ve varsayılan olarak yazılanla birlikte
büyür; kişi küçük bir kutunun içinde kaydırmak zorunda kalmaz. Diğer March metin alanlarının değer modelini ve Field
bağlantısını paylaşır ve teknik metin için iki seçenek ekler: eş aralıklı yazı (`mono`) ve alandan çıkmak yerine
girinti yapan bir Tab tuşu (`tabIndent`).

## Ne zaman kullanılır

- Birden çok satırlık serbest metin: **Textarea**.
- Tek satır (ad, başlık): **TextInput**.
- Sözdizimi renkleri, satır numaraları ve aramalı kod: textarea değil, **CodeEditor**.
- Biçimli metin (kalın, bağlantı, liste): zengin metin düzenleyicisi.
- Her satırın kişinin ayrıca düzenlediği bir öğe olduğu liste: **ListEditor**.

## Nasıl çalışır

Bileşen bir kez çalışır ve `<textarea>` öğesini döndürür.

- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `""`. Her tuş
  vuruşu metni yazar. Dışarıdan gelen değişiklik öğeyi yalnızca metin farklıysa günceller; imleç sıçramaz.
- **Büyüme.** `autosize` ile (varsayılan `true`) her girişten ve dışarıdan gelen her değişiklikten sonra yükseklik
  sıfırlanıp içeriğin kaydırma yüksekliğine ayarlanır. `rows` (varsayılan `3`) başlangıç yüksekliğidir.
  `autosize={false}` yüksekliği sabit tutar, textarea kaydırılır.
- **Tab ile girinti.** `tabIndent` ile (`true` = iki boşluk ya da boşluk sayısı) Tab imlece (ya da seçimin yerine)
  boşluk ekler ve değeri yazar. Shift+Tab odağı yine geri taşır; önce Escape'e basmak bir sonraki Tab'in alandan
  çıkmasını sağlar, klavye kullanıcıları hiç kapana kısılmaz. `readonly` girintiyi kapatır.
- `onKeyDown` girintiden önce çalışır; Tab'i kendin işlemek için içinde `preventDefault()` çağır.
- Bir `<Field>` içinde id, etiket, `aria-invalid` ve `aria-describedby` alandan gelir.

## Prop'lar

- `value` / `bind:value` — `string`, varsayılan `""`; her değişiklikte `onChange(text)`.
- `rows` — satır cinsinden başlangıç yüksekliği, varsayılan `3`.
- `autosize` — içerikle büyü, varsayılan `true`.
- `mono` — kod, JSON, günlükler için eş aralıklı yazı.
- `tabIndent` — `true` (iki boşluk) ya da boşluk sayısı.
- `placeholder`, `maxLength`, `minLength`, `spellcheck`, `autocomplete`, `autofocus`, `readonly` — textarea'ya geçer.
- `onKeyDown` — girintiden önce çalışan tuş işleyicisi. `ref` — öğeyle `(el) => void`.
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class`.

## Olaylar

Her tuş vuruşunda ve her girintide `onChange(text)`; `onKeyDown(e)`, `onFocus(e)`, `onBlur(e)`.

## Örnek

```tsx
import { Textarea, Field } from "march/ui";

function ProfileAbout() {
  let $about = "";
  let $config = '{\n  "theme": "dark"\n}';
  const $valid = (() => { try { JSON.parse($config); return true; } catch { return false; } })();
  return <div>
    {/* the help line counts characters live */}
    <Field label="About you" help={`${$about.length} / 280`}>
      <Textarea bind:value={$about} rows={3} maxLength={280} placeholder="A few words about your work" />
    </Field>
    {/* code-like text: monospace, Tab indents (Escape, then Tab, leaves), no spell check */}
    <Field label="Settings (JSON)" error={$valid ? null : "This is not valid JSON"} help="Press Escape, then Tab, to leave">
      <Textarea bind:value={$config} mono tabIndent rows={6} spellcheck={false} />
    </Field>
  </div>;
}
```

## Erişilebilirlik ve klavye

Field'ı (ya da `aria-label`) ile adlandırılan yerel bir `<textarea>`; hatalar `aria-invalid` ve `aria-describedby` ile
bağlanır. Büyüme odağı ya da imleci hiç taşımaz. `tabIndent` ile Tab artık alandan çıkmaz: Shift+Tab yine geri gider,
Escape ardından Tab ileri geçer. Bunu alanın yakınında söyle (bir yardım metni); klavye kullanıcıları Tab'in alandan
çıkmasını bekler.

## Sık yapılan hatalar

- `autosize` açıkken CSS'te sabit `height` vermek: her girişten sonra yazılan satır içi yükseklik kazanır; sabit kutu
  için `autosize`'ı kapat.
- Düz yazı için `tabIndent` açmak: insanlar Tab'in sonraki alana geçmesini bekler; onu kod benzeri metne sakla.
- Kişiye söylemeden `maxLength` kullanmak: yazma sessizce durur; Field'ın yardım metninde bir sayaç göster.
- Satır sonlarını korumak için değeri HTML olarak çizmek: bunun yerine `white-space: pre-wrap` ile metin olarak göster.
