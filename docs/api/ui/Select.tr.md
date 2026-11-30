`Select`, tarayıcının açılır listesidir — gerçek bir `<select>` — ve diğer March alanlarına uyacak biçimde
görünümlendirilmiştir. Telefonlarda sistemin kendi seçici çarkını ya da sayfasını açar; dokunmatik ekranda listeden
seçmenin en rahat yolu budur. March'ın eklediği değer işlemesidir: seçenek değerleri türünü korur. `3`'ü seçersen
`"3"` metnini değil `3` sayısını alırsın; bir nesneyi seçersen o nesneyi geri alırsın. Bir seçenek listesi verir ve bir
değer bağlarsın; ikisini eşit tutar.

## Ne zaman kullanılır

- Bilinen seçenekler listesinden tek seçim, özellikle mobilde: **Select**.
- Kişinin bir şey açmadan görmesi gereken iki ila altı seçenek: **RadioGroup** ya da **Segmented**.
- Kişinin aramak isteyeceği uzun bir liste ya da ikonlu, ipuçlu seçenekler: **Combobox**.
- Birden çok seçim: **MultiSelect** ya da **CheckboxGroup**.
- Tarih, saat, renk: özel seçiciler (**DatePicker**, **TimeInput**, **ColorInput**).

## Nasıl çalışır

Bileşen bir kez çalışır ve `<select>` öğesini döndürür.

- **Seçenekler.** `options`, `["Tea", "Coffee"]`, `[{ value, label, disabled }]`, virgülle ayrılmış bir metin
  (`"Tea, Coffee"`) ya da bir liste döndüren erişimcidir; değişen liste seçenekleri yeniden çizer. Her `<option>`
  `value` özniteliği olarak değerin metnini alır (yerel formun gönderdiği; nesneler JSON olarak); Select seçimi sıraya
  göre geri okur; sayılar ve nesneler böyle korunur.
- **Boş seçim.** Varsayılan olarak ilk seçenek, metni `placeholder` olan (verilmezse boş) bir boş seçenektir; onu
  seçmek değeri `null` yapar. `placeholder={false}` onu kaldırır; hiç boş kalmayan bir seçim için (dil, para birimi).
- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `null`. Değer ya da
  seçenekler her değiştiğinde select değeri eşit olan seçeneği gösterir (`===`, nesnelerde aynı JSON); listede olmayan
  bir değer boş seçeneği gösterir.
- **Durumlar.** `disabled` ve `readonly` ikisi de select'i devre dışı bırakır (yerel select'in salt okunur durumu
  yoktur). Bir `<Field>` içinde id, `aria-invalid` ve `aria-describedby` alandan gelir.

## Prop'lar

- `value` / `bind:value` — seçilen seçeneğin değeri, varsayılan `null`; her değişiklikte `onChange(value)`.
- `options` — yukarıya bak.
- `placeholder` — boş ilk seçeneğin metni ya da hiç olmaması için `false`.
- `disabled`, `readonly` — ikisi de select'i devre dışı bırakır.
- Ortak denetim prop'ları: `id`, `name`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`, `onBlur`,
  `class`.

## Olaylar

Kişi bir seçenek seçince türü korunmuş değerle (boş seçenek için `null`) `onChange(value)`; select'ten `onFocus` ve
`onBlur`.

## Örnek

```tsx
import { Select, Field } from "march/ui";

const currencies = [
  { value: "EUR", label: "Euro (€)" },
  { value: "USD", label: "US dollar ($)" },
  { value: "TRY", label: "Turkish lira (₺)" },
];
const sizes = [{ value: 10, label: "10 per page" }, { value: 25, label: "25 per page" }, { value: 50, label: "50 per page" }];

function ShopSettings() {
  let $currency = "EUR";
  let $pageSize = 25;
  let $country: string | null = null;
  return <div>
    {/* never empty: no placeholder option */}
    <Field label="Currency"><Select bind:value={$currency} options={currencies} placeholder={false} /></Field>
    {/* values stay numbers: $pageSize * 2 works */}
    <Field label="Products per page"><Select bind:value={$pageSize} options={sizes} placeholder={false} /></Field>
    <Field label="Ships from"><Select bind:value={$country} options="Germany, Netherlands, Turkey" placeholder="Choose…" /></Field>
    <p>Up to {$pageSize * 2} products on two pages</p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Yerel bir select'tir; her şey herhangi bir web sayfasındaki gibi çalışır: Tab odaklar, Boşluk / Enter ya da Alt+↓ açar,
ok tuşları ve ilk harfleri yazmak seçenekler arasında gezer, ekran okuyucu Field'dan gelen etiketi ve seçili seçeneği
duyurur. Devre dışı seçenekler duyurulur ve atlanır.

## Sık yapılan hatalar

- `FormData`'nın yazılı değerini vermesini beklemek: yerel form seçeneğin değerini metin olarak gönderir (sayı `"25"`,
  nesne JSON'u, boş seçenek `""`); geri çevir ya da bağlı değeri oku.
- `null` başlangıç değeriyle `placeholder={false}`: kişi seçene kadar hiçbir şey seçili görünmez ve hiçbir şey
  yazılmaz; bir başlangıç değeri ver.
- Salt okunur select'in odaklanabilir kalmasını beklemek: `readonly` onu devre dışı bırakır; okunup kopyalanması
  gerekiyorsa değeri metin olarak göster.
- Aynı değere sahip iki seçenek: yalnız ilki seçili gösterilebilir.
