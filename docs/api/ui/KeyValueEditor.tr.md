`KeyValueEditor` bir nesneyi, her birinde bir anahtar ve bir değer alanı olan satırlar listesi olarak düzenler: HTTP
başlıkları, ortam değişkenleri, bir kaynağın etiketleri, üst veriler, plan başına sınırlar. Kişi bir satır ekler,
anahtarı ve değeri yazar, artık gerekmeyen satırları kaldırır; sen düz bir nesne alırsın
(`{ region: "eu", tier: "pro" }`). Satırlar yazıldıkları sırayı korur, anahtarı boş satır nesneye girmez, iki kez
geçen anahtar kendi satırında işaretlenir; kişi birinin neden yok sayıldığını görür.

## Ne zaman kullanılır

- Kişinin tanımladığı serbest bir ad → değer eşlemesi: **KeyValueEditor**.
- Düz bir metin listesi (etiketler, e-posta adresleri): **ListEditor**.
- İkiden fazla alanlı satırlar (ad, rol, e-posta): **RecordListEditor** ya da liste içinde bir form.
- Anahtarları belli, sabit bir küme: Form içinde her anahtar için bir sıradan alan (TextInput, NumberInput).
- Anahtar / değer çiftlerini düzenlemeden göstermek: **KeyValue** / bir tanım listesi.

## Nasıl çalışır

Bileşen kendi `[key, value]` satır listesini tutar ve bir satır her değiştiğinde onu nesneye çevirir:

- Anahtarlar kırpılır; boş anahtar atlanır; bir anahtar tekrar ederse ilk satır kazanır, sonrakilerin anahtar alanı
  "Duplicate key" uyarısı ve `aria-invalid` alır.
- Değerler metindir. `numbers` ile `Number()` ile okununca sayı olan bir değer (`"12"`, `"3.5"`) sayı olarak saklanır;
  boş değer `""` kalır.
- Bağlı değer dışarıdan değiştirilirse (başka bir nesne), satırlar ondan yeniden kurulur; senin düzenlemelerin onları
  yeniden kurmaz, yazarken odak ve imleç yerinde kalır.
- "Add row" sona boş bir satır ekler; satır anahtar alınca değere katılır.
- Her satır iki `TextInput` ve yalnızca kaldırma aracı olan bir `RowTools`'tur (sıralama yok). Satırların girdileri
  Field bağlamının dışındadır: çevreleyen Field'ın id'si ilk anahtar alanına gider, hatası her satıra kopyalanmaz.
- `disabled` ya da `readonly` kaldırma ve ekleme düğmelerini gizler, alanları salt okunur yapar.

## Prop'lar

- `value` / `bind:value` — `Record<string, string | number>`, varsayılan `{}`.
- `onChange` — `(object) => void`, her düzenlemede yeni nesneyle çağrılır.
- `keyPlaceholder` / `valuePlaceholder` — alanların yer tutucuları (varsayılan "Key" / "Value").
- `numbers` — sayıya benzeyen değerler sayı olur.
- `labels` — `{ key, value, remove, add, duplicate }`: alanların erişilebilir adları (aynı zamanda varsayılan yer
  tutucular), kaldırma düğmesinin adı, ekleme düğmesinin metni ("Add row") ve yineleme mesajı ("Duplicate key").
- `removable` — `false` her satırın kaldırma düğmesini kaldırır (varsayılan görünür).
- `addable` — `false` "Add row" düğmesini kaldırır; ikisi de kapalıyken kişi sabit bir satır kümesini doldurur.
- `removeIcon` — kaldırma düğmesinde "×" yerine içerik.
- Ortak denetim prop'ları: `id`, `disabled`, `readonly`, `labelledby`, `onBlur`, `class` (`role="group"` köke).

## Olaylar

Bir anahtar ya da değer her değiştiğinde ve bir satır kaldırıldığında `onChange(object)`; boş bir satır eklenince
çağrılmaz.

## Örnek

```tsx
import { KeyValueEditor, Field, Button } from "march/ui";

function WebhookHeaders(props: { headers: Record<string, string>; save: (h: Record<string, string | number>) => void }) {
  let $headers: Record<string, string | number> = { ...props.headers };
  return <form on:submit|prevent={() => props.save($headers)}>
    {/* group: the label names the whole editor, not a single input */}
    <Field label="Request headers" help="Sent with every delivery" group>
      <KeyValueEditor bind:value={$headers} keyPlaceholder="Header" valuePlaceholder="Value"
        labels={{ add: "Add header" }} />
    </Field>
    <Button type="submit" variant="primary">Save</Button>
  </form>;
}
```

## Erişilebilirlik ve klavye

Düzenleyici, Field'ı tarafından adlandırılan (`aria-labelledby`) bir `role="group"`'tur. Her anahtar alanı "Key", her
değer alanı "Value" (ya da senin `labels`'ın) diye adlandırılır; ekran okuyucu kullanıcısı hangi sütunda olduğunu
duyar. Yinelenen anahtar `aria-invalid` yazar ve satırın altında `role="alert"` bir mesaj gösterir. Tab anahtar →
değer → kaldır → sonraki satır sırasıyla ilerler; ekleme düğmesi en sondadır.

## Sık yapılan hatalar

- Yinelenen anahtarların birleşmesini beklemek: bir anahtarın yalnız ilk satırı tutulur; diğerleri işaretlenir,
  saklanmaz.
- Bağlı nesneyi yerinde değiştirmek (`$headers.x = "1"`): düzenleyici bunu görmez; yeni bir nesne ata.
- Yeni boş satırın değerde olmasını beklemek: satır ancak anahtar alınca sayılır.
- Bilinen bir şema için kullanmak (hep `host`, `port`): her değer kendi denetimini alsın diye ayrı etiketli alanlar
  kullan.
