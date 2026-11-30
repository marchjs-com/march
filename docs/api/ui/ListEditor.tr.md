`ListEditor` bir metin dizisini yerinde düzenler: etiketler, izin verilen alan adları, bir kontrol listesinin
adımları, bir anketin seçenekleri. Her öğe kendi metin alanı olan bir satırdır; kişi bir yazım hatasını olduğu yerde
düzeltir. Listenin altındaki alan, Enter'a ya da "Add" düğmesine basılınca yeni öğe ekler; satır araçları öğeleri
yukarı ve aşağı taşır (ya da bir tutamaktan sürükletir) ve kaldırır. Birden çok satır yapıştırmak her satır için bir
öğe ekler; bir tablodan listeyi aktarmak tek bir yapıştırmadır.

## Ne zaman kullanılır

- Kişinin yazdığı, sıralı kısa metinler listesi: **ListEditor**.
- Bilinen bir listeden birden çok değer seçmek: **MultiSelect** (chip'ler, arama) ya da **CheckboxGroup**.
- Anahtar ve değer çiftleri: **KeyValueEditor**; birkaç alanlı satırlar: **RecordListEditor**.
- Sıranın ve satır satır düzenlemenin önemli olmadığı, her satırda bir öğe olan tek bir metin bloğu: **Textarea**.

## Nasıl çalışır

Değer dizinin kendisidir; her değişiklik yeni bir dizi yazar (`set([...])`), bağlı sinyal her seferinde taze bir kopya
alır.

- **Ekleme.** Ekleme alanında Enter ya da Add düğmesi kırpılmış metni sona ekler. Boş metin yok sayılır. `unique={false}`
  verilmedikçe yinelenenler atlanır. `max` listeyi sınırlar: fazlası atılır, liste dolunca ekleme alanı ve düğmesi
  devre dışı kalır.
- **Yapıştırma.** Ekleme alanına yapıştırılan birkaç satır, boş olmayan her satır için bir öğe ekler; bir satıra
  yapıştırılınca o satırın yerine bu satırlar gelir.
- **Düzenleme.** Bir satıra yazmak diziyi hemen yazar. Metni boş kalan bir satırdan çıkılınca satır kaldırılır.
- **Sıralama.** Satır araçlarında Move up / Move down düğmeleri ve bir sürükleme tutamağı vardır. Bir satır
  sürüklenirken satırlar bırakmanın oluşturacağı sırayı gösterir; değer yalnızca bir kez, bırakınca değişir; Escape
  vazgeçer.
- **Field bağlantısı.** Bir `<Field>` içinde ekleme alanı alanın id'sini, `aria-invalid` ve `aria-describedby`'ını
  alır; satırlar alan bağlamının dışında tutulur, alanın hatası her satırda tekrarlanmaz.
- `disabled` ya da `readonly` ekleme satırını ve satır araçlarını gizler, satırları salt okunur yapar.

## Prop'lar

- `value` / `bind:value` — `string[]`, varsayılan `[]`.
- `onChange` — `(items) => void`, her değişiklikte yeni diziyle çağrılır.
- `placeholder` — ekleme alanının yer tutucusu (ve yedek erişilebilir adı), varsayılan "Add an item".
- `addLabel` — ekleme düğmesinin metni, varsayılan "Add".
- `max` — en fazla öğe.
- `unique` — listede zaten olan öğeleri atlar (varsayılan `true`).
- `sortable` — `false` taşıma düğmelerini ve sürükleme tutamağını kaldırır.
- `removable` — `false` kaldırma düğmesini kaldırır (boşaltılan satır odaktan çıkınca yine kaldırılır).
- `addable` — `false` ekleme satırını kaldırır: kişi yalnız var olan öğeleri düzenler.
- `labels` — erişilebilir adlar: `item(position)` (varsayılan "Item 2"), `drag`, `moveUp`, `moveDown`, `remove`.
- `icons` — `{ up, down, remove }`: satır düğmelerinde ↑ ↓ × ikonları yerine içerik.
- Ortak denetim prop'ları: `id`, `disabled`, `readonly`, `invalid`, `describedby`, `aria-label`, `onBlur`, `class`.

## Olaylar

Ekleme, düzenleme, yapıştırma, taşıma, bırakma ya da kaldırmadan sonra `onChange(items)`.

## Örnek

```tsx
import { ListEditor, Field } from "march/ui";
import { Icon, trash } from "march/icons";

function PollOptions() {
  let $options = ["Monday", "Wednesday"];
  return <div>
    <Field label="Answer options" help="Paste a list to add several at once" group>
      <ListEditor bind:value={$options} max={8} placeholder="Add an option" addLabel="Add option"
        icons={{ remove: () => <Icon of={trash} /> }} labels={{ item: (n) => `Option ${n}` }} />
    </Field>
    <p>{$options.length} of 8 options</p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Düzenleyici, Field'ı tarafından adlandırılan bir `role="group"`'tur; her satırın alanı "Item 1", "Item 2"… (ya da
senin `labels.item`'ın) diye adlandırılır, her satır düğmesi ne yaptığını söyler ("Move up", "Move down", "Remove").
Taşıma düğmesi ilk / son satırda gizlenmez, devre dışı kalır. Sürükleme tutamağı işaretçi, dokunma ve kalem içindir,
ekran okuyuculardan gizlidir; klavye taşıma düğmeleriyle sıralar. Ekleme alanında Enter, çevredeki formu göndermeden
ekler.

## Sık yapılan hatalar

- Bağlı diziyi yerinde değiştirmek (`$tags.push("x")`): düzenleyici bunu görmez; yeni bir dizi ata.
- Varsayılan ayarlarla yinelenen öğe beklemek: tutmak için `unique={false}` ver.
- `max`'ın hata göstermesine güvenmek: sessizce eklemeyi durdurur; sınırı kişiye söyle (yardım metni, sayaç).
- Nesne listesiyle `bind:value` kullanmak: ListEditor metin saklar; nesneler için RecordListEditor kullan.
