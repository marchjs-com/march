`MultiSelect` kişinin tek bir alanda birden çok değer seçmesini sağlar: konuştuğu diller, bir belgeyi gören ekipler,
bir kaydın etiketleri. Seçilen değerler alanın içinde, her biri kendi kaldırma düğmesiyle chip olarak görünür; yazmak
alanın altındaki listede seçenekleri süzer, bir seçeneği seçmek onun chip'ini ekler (ya da kaldırır). `multiple`'ı açık
bir `Combobox`'tır; bu yüzden aynı iki seçenek kaynağına — yazarken süzülen sabit bir `options` listesi ya da
sunucuna soran eşzamansız bir `search(q)` — ve aynı klavyeye sahiptir.

## Ne zaman kullanılır

- Uzun ya da aranabilir bir listeden birkaç değer: **MultiSelect**.
- Kısa, hep görünen bir listeden birkaç değer (~7'ye kadar): her seçeneği bir kerede gösteren **CheckboxGroup**.
- Aranabilir listeden tek değer: **Combobox**; kısa listeden: **Select**, **RadioGroup** ya da **Segmented**.
- Kişinin uydurduğu serbest metin öğeleri (etiketler, e-posta adresleri): `allowCustom`'lı MultiSelect ya da sıra ve
  yerinde düzenleme önemliyse **ListEditor**.

## Nasıl çalışır

`MultiSelect(props)`, `multiple`'ı zorla açık ve `m-multiselect` sınıfı eklenmiş olarak `Combobox`'ı çağırır. Geri
kalan her şey Combobox'tır:

- Değer bir dizidir (varsayılan `[]`). Zaten seçili bir seçeneği seçmek onu kaldırır; liste aç/kapa gibi çalışır.
  Seçimden sonra liste açık kalır ve yazılan metin temizlenir.
- Seçenekler `[value]`, `[{ value, label, hint?, disabled? }]` ya da virgülle ayrılmış bir metindir. Değerler türünü
  korur (sayı sayı kalır; nesneler içeriğe göre karşılaştırılır).
- Sabit `options` ile liste etikete ve ipucuna göre, büyük/küçük harf ve aksan gözetmeden süzülür ve en fazla `limit`
  (50) öğe gösterir.
- `search(q)` ile çağrı geciktirilir (`debounce`, 250 ms), `minChars` (1) karakterden sonra başlar, "Searching…"
  gösterir, geç gelen yanıtlar yok sayılır. Seçilen seçenekler arama sonuçlarından çıksa da etiketlerini korur; hiç
  sonuçta yer almamış değerler için chip metnini `labelOf(value)` verir.
- Boş alanda Backspace son chip'i kaldırır. `allowCustom` ile Enter yazılan metni değer olarak ekler.
- `disabled` / `readonly` chip'leri tutar ama kaldırma düğmelerini gizler ve listenin açılmasını durdurur.

## Prop'lar

- `value` / `bind:value` — `T[]`, varsayılan `[]`; `onChange(values)` yeni diziyle çağrılır.
- `options` — sabit seçenekler (yukarıya bak); canlı liste için işlev olabilir.
- `search` — `(q) => options | Promise<options>`, sunucundan gelen seçenekler.
- `debounce` (250), `minChars` (sabitte 0 / eşzamansızda 1), `limit` (50) — arama zamanlaması ve liste uzunluğu.
- `placeholder` — boş alanın metni.
- `labelOf` — `(value) => string`, seçeneklerde olmayan bir değerin chip metni.
- `allowCustom` — Enter yazılan metni ekler.
- `renderOption` — `(option) => node`, listenin bir satırını kendin çiz.
- `onSelect` — `(option) => void`, her seçimde çağrılır.
- `removeIcon` — `false` chip'lerin kaldırma düğmelerini gizler (Backspace yine siler); bir düğüm "×"'in yerine geçer.
- `labels` — `{ searching, typeToSearch, noResults, searchFailed(message), remove(label) }`.
- Ortak denetim prop'ları: `id`, `name`, `required`, `invalid`, `aria-label`, `onBlur`, `class`.

## Olaylar

Her ekleme ya da kaldırmadan sonra `onChange(values)`; listeden bir seçenek seçilince `onSelect(option)`.

## Örnek

```tsx
import { MultiSelect, Field } from "march/ui";

function ShareDialog(props: { findTeams: (q: string) => Promise<{ id: number; name: string }[]> }) {
  let $languages = ["en"];
  let $teamIds: number[] = [];
  return <div>
    <Field label="Languages">
      <MultiSelect bind:value={$languages}
        options={[{ value: "en", label: "English" }, { value: "tr", label: "Turkish" }, { value: "de", label: "German" }]} />
    </Field>
    {/* async: the server returns teams for the typed text */}
    <Field label="Teams with access">
      <MultiSelect bind:value={$teamIds} placeholder="Search teams"
        search={async (q) => (await props.findTeams(q)).map((t) => ({ value: t.id, label: t.name }))} />
    </Field>
  </div>;
}
```

## Erişilebilirlik ve klavye

Alan WAI-ARIA combobox desenini izler: odak metin girdisinde kalır (`role="combobox"`, `aria-expanded`,
`aria-controls`), vurgulanan seçenek `aria-activedescendant` ile duyurulur, liste `aria-multiselectable` bir
listbox'tır. ↓ / ↑ listeyi açar ve gezer, Enter seçer, Escape kapatır, Tab çıkar, boş girdide Backspace son chip'i
kaldırır. Her chip'in kaldırma düğmesi "Remove English" diye adlandırılır; uzun chip etiketleri satır kırmak yerine
kayar. Yükleniyor, boş ve hata durumları `role="status"`'tur.

## Sık yapılan hatalar

- Tek bir değer bağlamak: değer her zaman dizidir; tek değer için Combobox kullan.
- Bağlı diziyi yerinde değiştirmek (`$langs.push("fr")`): chip'ler güncellensin diye yeni bir dizi ata.
- `search`'ten çıplak id'ler döndürüp chip'lerde ad beklemek: `{ value, label }` döndür ya da `labelOf` ver.
- Yedi öğelik bir listeyi MultiSelect'te göstermek: CheckboxGroup kişinin yazmadan tüm seçenekleri görmesini sağlar.
