`PropertyGrid` bir denetçi (inspector) panelidir: aranabilir, gruplanmış bir özellik listesi; her özellik türüne uyan
form kontrolüyle düzenlenir (metin kutusu, sayı, kaydırıcı, anahtar, seçim, bölümlü düğmeler, renk, metin alanı ya da
kendi kontrolün). Bir tasarım aracının ya da düzenleyicinin sağ paneli olarak düşün: tuvalde bir şey seç, genişliğini,
rengini ve görünürlüğünü burada göster. Bu alanların çevresinde bir düzenleyicinin ihtiyaç duyduğu şeyleri de verir: her
düzenleme için geri al / yinele, kayıtlı değerlerden farklı satırlarda işaret ve her birinde sıfırlama düğmesi, bir
Revert / Save alt çubuğu ve sayfadan kaydedilmemiş değişiklikle çıkılırken uyarı.

## Ne zaman kullanılır

- Bir nesnenin çok sayıda adlandırılmış değerini gruplar halinde, anında geri bildirimle düzenlemek: **PropertyGrid**.
- Kullanıcının bir kez gönderdiği form (kayıt, ayarlar sayfası): şemalı **Form**; doğrular ve gönderir, denetçi tarzı
  geri alması yoktur.
- Kayıt tablosu: **DataGrid**.
- Kendi etiketi olan tek bir değer: bir **Field** içinde tek kontrol (**NumberInput**, **Toggle**...).

## Nasıl çalışır

Izgarayı iki girdi tanımlar. `properties` satır listesidir (`PropertySpec`), `value` ise onların düzenlediği nesnedir;
her satır `value[spec.key]`'i okur ve yazar. `value` ortak kontrol modelini izler: `bind:value={$obj}`, bir sinyal ya da
`onChange` ile canlı bir değer. Her düzenleme **yeni bir nesne** üretir (`{ ...old, [key]: v }`).

Bir `PropertySpec` şunlara sahiptir: `key`, `label`, `type` (`"text"` varsayılan, `"textarea"`, `"number"`, `"int"`,
`"slider"`, `"switch"`, `"select"`, `"segmented"`, `"color"`) ya da `control` (`value`, `setValue`, `id`, `labelledby` ve
satırın seçenekleriyle çağrılan herhangi bir bileşen); ayrıca `group`, `description`, `name`, `options`, `min`, `max`,
`step`, `unit`, `placeholder`, `readonly`, `keywords`, `hidden(values)` ve `validate(value, values)`.

- **Satırlar bir kez kurulur** ve arama ile `hidden` onları yalnızca gösterir ya da gizler; böylece sürüklenen bir
  kaydırıcı, çevresindeki değerler değişirken odağını ve işaretçisini korur.
- **Gruplar.** Aynı `group`'taki satırlar katlanabilir bir bölümü paylaşır; `groups` sırayı, `openGroups` başta hangilerinin
  açık olacağını belirler, `persist` açık / kapalı durumunu `localStorage`'da `m.pg.<persist>` altında tutar. Birden çok
  grup varsa bir araç satırı çıkar (hepsini aç / kapat, her grup için bir çip; `groupTools`). Arama sürdükçe bütün
  gruplar açılır.
- **Arama** etiket, anahtar, grup, `keywords` ve açıklamayla eşleşir (`search={false}` kaldırır).
- **Kayıtlı değerler ve değişiklikler.** Izgara `value`'yu `saved` ile karşılaştırır (varsayılan: başlangıçtaki değer,
  sonra `onSave`'in kaydettiği). Değişen satırlar bir nokta ve sıfırlama düğmesi alır, gruplar bir sayı gösterir,
  `api.changes()` anahtarları listeler.
- **Geri alma.** Her düzenleme uygulamanın geri alma yığınına eklenir (`history`; bir alanda kısa süre içinde yazmak tek
  adımda birleşir); `history={false}` kapatır. Geri al / Yinele düğmeleri başlıkta görünür (`historyButtons`).
- **Kaydetme ve ayrılma.** `onSave` varsa bir Save düğmesi çıkar (kaydedilecek bir şey yokken devre dışı); ızgara
  ayrıca kirli durum yöneticisine (`dirty`) kaydolur: sayfadan çıkarken uyarı verilir ve `saveAll()` `onSave`'i
  çalıştırır. `api` sana `changes()`, `save()`, `revert()`, `markSaved()` ve `focus(key)` verir.
- **Hatalar.** `validate` bir mesaj (ya da null) döndürür; satırın altında görünür, satırı geçersiz işaretler ve
  duyurulur. Doğrulama `onSave`'i engellemez; kaydederken `api.changes()` ve kendi kurallarına bak.

## Prop'lar

- `properties`, `value` / `bind:value` / `onChange`, `saved`, `onSave`, `api`.
- `label` — erişilebilir ad ve geri alma / kirli durum etiketi (varsayılan "Properties"). `id` — kirli durum kimliği.
- `groups`, `openGroups`, `persist`, `groupTools`; `layout` (`"auto"`: etiket düzenleyicinin yanında, dar alanda üst
  üste; ya da `"stacked"`).
- `search`, `historyButtons`, `resetButtons`, `changeMarks`, `footer` (hepsi varsayılan true).
- `history`, `dirty` — kendi `UndoStack` / `DirtyState`'in, ya da hiçbiri için `false`.
- `labels` — kendi metinlerin (search, general, empty, noMatch, changed, revert, save, undo, redo, reset...). `class`.

## Örnek

```tsx
import { PropertyGrid, type PropertySpec } from "march/ui";

const specs: PropertySpec[] = [
  { key: "label", label: "Label", group: "Content" },
  { key: "size", label: "Size", type: "segmented", group: "Look", options: ["sm", "md", "lg"] },
  { key: "radius", label: "Radius", type: "slider", group: "Look", min: 0, max: 24, unit: "px", hidden: (v) => !v.border },
  { key: "border", label: "Border", type: "switch", group: "Look" },
  { key: "tint", label: "Colour", type: "color", group: "Look",
    validate: (v) => (v ? null : "Pick a colour") },
];

function Inspector(props: { save: (v: Record<string, unknown>) => Promise<void> }) {
  let $values: Record<string, unknown> = { label: "Buy", size: "md", border: true, radius: 8, tint: "#4f7cff" };
  return <PropertyGrid label="Button properties" properties={specs} bind:value={$values} onSave={props.save} persist="button" />;
}
```

## Erişilebilirlik ve klavye

Izgara, adı `label` olan bir `<section>`'dır. Her satırın adı düzenleyicisine bağlıdır (düzenleyici tek alansa gerçek bir
`<label for>`, çok seçenekli kontrollerde `aria-labelledby`); açıklamalar ve hatalar `aria-describedby` ile bağlanır,
hatalar `role="alert"`'tür, alt çubuk bir durum bölgesidir. Sıfırlama düğmeleri yalnızca satır değişmişken Tab sırasına
girer. Grup başlıkları açılır-kapanır düğmelerdir.

## Sık yapılan hatalar

- `value` nesnesini yerinde değiştirmek ya da aynı nesneyi yeniden kullanmak: ızgara değerleri derin karşılaştırır ama
  fark etmesi için yeni bir nesne gerekir.
- İki tanıma aynı `key`'i vermek: tek bir değeri ve tek bir satır yerini paylaşırlar.
- `hidden`'ın özelliği kaldıracağını beklemek: değer nesnede kalır, yine değişiklik sayılır ve yine doğrulanır; yalnızca
  satır gösterilmez.
- `saved`'i `value` ile aynı sinyalden vermek: hiçbir şey asla farklı olmaz. `saved`, son kaydedilen kopyadır.
