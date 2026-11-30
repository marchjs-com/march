`Combobox`, altında öneri listesi olan bir metin alanıdır: kullanıcı birkaç harf yazar, liste eşleşen seçeneklere
daralır, ok tuşları ve Enter (ya da tıklama) birini seçer. Seçenekler verdiğin sabit bir liste olabilir ya da kullanıcı
yazdıkça sunucuna soran eşzamansız bir `search(q)` işlevinden gelebilir. `multiple` ile seçilenler alanda chip olur ve
değer bir dizidir; `allowCustom` ile yazılan metnin kendisi de değer olabilir.

## Ne zaman kullanılır

- Kaydırmaktansa yazmanın daha hızlı olduğu uzun bir listeden tek değer (ülkeler, ilçeler, ürünler): **Combobox**.
- Sunucuda duran ve aranması gereken seçenekler: `search` ile **Combobox**.
- Uzun bir listeden chip olarak gösterilen birden çok değer: **MultiSelect** (`multiple` hazır ayarlı Combobox) ya da
  `multiple`.
- Kısa sabit bir liste (yaklaşık ona kadar): **Select**, **Segmented** ya da **ChoicePicker**; kimse üç öğe arasından
  seçmek için yazmak istemez.
- Önerileri olan ama zorunlu tutmadığın serbest metin (herkesin uydurabildiği etiketler): `allowCustom` ile Combobox.

## Nasıl çalışır

Bileşen bir kez çalışır ve bir sarmalayıcı `div` döndürür: içinde (`multiple` kipinde) chip'ler, `<input
role="combobox">` ve açıkken `OptionList` taşıyan yüzen bir panel vardır. Odak girdiden hiç ayrılmaz: vurgulanan satır,
`aria-activedescendant` ile duyurulan bir sinyaldir.

- **Sabit seçenekler** `options` her değiştiğinde bir kez normalleştirilir ve her tuş vuruşunda süzülür: etikette ya da
  ipucunda büyük/küçük harf ve aksan duyarsız eşleşme (`"ist"`, "İstanbul"u bulur). En fazla `limit` satır gösterilir.
- **Eşzamansız arama.** Yazmak `debounce` ms sonra `search(q)`'yu çağırır; ama yalnızca metin `minChars` karaktere
  ulaşınca. Daha kısa metinde "Type to search" görünür. İstek sürerken liste "Searching…" der; fırlatılan bir hata
  "Search failed: …" gösterir. Her istek bir numara alır ve yalnızca en son yanıt kullanılır; yavaş gelen eski bir yanıt
  yenisinin üstüne asla yazmaz. Bileşen kaldırılınca bekleyen istekler iptal edilir.
- **Değerlerin etiketleri.** Alan geçerli değerin etiketini gösterir: önce sabit seçeneklerde, sonra aramadan daha önce
  seçilmiş seçeneklerde, sonra `labelOf(value)` ile arar; hiçbiri yoksa `String(value)`.
- **Tekli kip.** Seçmek seçeneğin değerini yazar, listeyi kapatır ve etiketini alana koyar. Seçmeden alandan çıkmak (ya
  da Escape) geçerli değerin etiketini geri koyar; yarım yazılmış metin atılır. Metni silmek, denetim `required`
  değilse `null` yazar.
- **Çoklu kip.** Seçmek değeri dizide açıp kapatır (ikinci seçim çıkarır), metni temizler ve listeyi açık tutar. Boş
  alanda Backspace son chip'i siler; her chip'in bir kaldırma düğmesi vardır.
- **Serbest değerler.** `allowCustom` ile hiçbir seçenek vurgulanmamışken (eşleşme yoksa ya da liste kapalıysa) Enter,
  kırpılmış metnin kendisini yazar (tekli) ya da ekler (çoklu). Bir seçenek vurgulanmışsa Enter onu seçer.

## Prop'lar

- `value` / `bind:value` — seçilen seçeneğin değeri (varsayılan `null`), ya da `multiple` ile dizi (varsayılan `[]`).
- `options` — `[value]`, `[{ value, label, hint?, disabled? }]` ya da virgülle ayrılmış metin. Sinyal / erişimci alır.
- `search(q)` — yazılan metin için seçenekleri (ya da onların Promise'ini) döndürür; verilince `options` süzülmez.
- `debounce` — son tuş vuruşundan sonra `search` öncesi beklenen ms. Varsayılan `250`.
- `minChars` — aramadan önce gereken karakter sayısı. Sabit seçeneklerde varsayılan `0`, `search` ile `1`.
- `limit` — sabit seçeneklerden gösterilen en fazla satır. Varsayılan `50`.
- `placeholder` — girdinin yer tutucusu.
- `renderOption(option)` — satırı kendin çiz (avatar + ad). Varsayılan: etiket ve sonunda ipucu.
- `labelOf(value)` — hiçbir seçenekte olmayan bir değerin etiketi (adres çubuğundan yüklenen bir id).
- `allowCustom` — yazılan metin değer olabilir.
- `multiple` — chip'li dizi değer. Bir kez okunur.
- `onSelect(option)` — her seçimde seçenek nesnesinin tamamıyla çağrılır (serbest metinde değil).
- `labels` — hazır metinler için `{ searching, typeToSearch, noResults, searchFailed(message), remove(label) }`.
- `removeIcon` — chip'in kaldırma düğmesi: `false` gizler (Backspace yine siler), ya da düğüm / metin / `() => node`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onFocus`,
  `onBlur`, `class` — girdideki ortak denetim prop'ları.

## Olaylar

Değerin her değişiminden sonra `onChange(value)`; bir seçenek seçilince `onSelect(option)`; girdi odağı kaybedince
(liste kapandıktan sonra) `onBlur(e)`.

## Örnek

```tsx
import { Combobox } from "march/ui";
import { Field } from "march/forms";

type User = { id: number; name: string; email: string };

function AssignForm(props: { findUsers: (q: string) => Promise<User[]>; towns: string[] }) {
  let $town: string | null = null;
  let $owner: number | null = null;
  let $tags: string[] = [];
  return <>
    <Field label="District">
      {/* static list, filtered as you type */}
      <Combobox bind:value={$town} options={props.towns} placeholder="Start typing" />
    </Field>
    <Field label="Owner">
      {/* server search: results become { value, label, hint } */}
      <Combobox bind:value={$owner} minChars={2}
        search={async (q) => (await props.findUsers(q)).map((u) => ({ value: u.id, label: u.name, hint: u.email }))} />
    </Field>
    <Field label="Tags">
      {/* chips; new tags can be typed and confirmed with Enter */}
      <Combobox bind:value={$tags} multiple allowCustom options="bug, feature, docs" />
    </Field>
  </>;
}
```

## Erişilebilirlik ve klavye

WAI-ARIA combobox kalıbı: girdide `role="combobox"`, `aria-expanded`, `aria-controls` ve `aria-autocomplete="list"`
vardır; liste bir `role="listbox"`'tur ve etkin satır `aria-activedescendant` ile duyurulur. Tuşlar: ↓ / ↑ listeyi açar
ya da gezinir (sona gelince başa döner), Ctrl+Home / Ctrl+End ilk / son, PageUp / PageDown on satır, Enter seçer,
Escape kapatır ve metni geri koyar, Tab kapatır. Yükleniyor, boş ve hata durumları `role="status"`'tur; ekran okuyucu
bunları duyurur. Chip'lerin kaldırma düğmeleri "Remove Ada" diye adlandırılır (`labels.remove` ile değiştir).

## Sık yapılan hatalar

- Değeri dışarıdan (ör. sayfa yenilenince) verip alanın arama sonucundaki etiketi göstermesini beklemek: aranmış bir
  değerin etiketi ancak seçildikten sonra bilinir. Dışarıdan verilen değerler için `labelOf` ver.
- `options` ve `search`'ü birlikte kullanmak: `search` varken sabit seçenekler yalnızca etiket bulmak için kullanılır,
  hiç gösterilmez.
- `allowCustom` olmadan tekli bir alanda yazılan metnin kalmasını beklemek: alan odağı kaybedince geçerli etiketle
  değiştirilir.
- `multiple` dizisini yerinde değiştirmek: yeni bir dizi ata (`$tags = [...$tags, "x"]`).
