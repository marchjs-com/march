`RecordListEditor`, bir formun içinde küçük nesnelerin ("kayıtların") listesini düzenler: adı ve URL'si olan kargo
firmaları, adedi ve fiyatı olan fatura satırları, adı ve telefonu olan kişiler. Her kayıt, alan başına etiketli bir
girdisi olan tek satırdır; kullanıcı satır ekleyebilir, silebilir ve sürükleyerek sıralayabilir. Kaydın alanlarını bir
alt şemada bir kez tanımlarsın; düzenleyici her alan için doğru girdiyi çizer ve her satırı doğrular.

## Ne zaman kullanılır

- Değeri, birkaç alanlı nesne dizisi olan bir alan: şemada `type: "records"` ya da bileşenin kendisi.
- Düz değerlerin listesi (etiketler, e-postalar): **ListEditor**.
- Serbest anahtar / değer çiftleri: **KeyValueEditor**.
- Çok sütunlu, sıralama ve süzgeçli uzun liste: düzenleme formlu bir **Table**.

## Nasıl çalışır

Bir form denetimidir; `bind:value`, `value` olarak bir sinyal ya da `value` + `onChange` ile çalışır (bkz. `model`).
Değer bir nesne dizisidir.

- `fields` bir **alt şemadır**: `{ name: { type: "text", required: true }, url: "url" }` gibi bir nesne ya da bir şema.
  İçindeki her alan için düzenleyici `inputFor`'dan doğru bileşeni ister ve ona alanın seçeneklerini (`min`, `max`,
  `options`…), kompakt bir etiket ve kendi hata satırını verir.
- Satırlar, değiştikçe alan alan doğrulanır; boş isteğe bağlı alan hata göstermez. Bir şemada `records` türü gönderimde
  her satırı da doğrular ve ilk sorunu "Row 2: Name: <ileti>" diye bildirir.
- **Ekle**, alt şemanın varsayılanlarından, `blank` ile (bir nesne ya da her satıra id gibi taze değerler vermek için bir
  fonksiyon) ezilerek oluşan yeni bir satır ekler. `max` kadar satır varsa düğme devre dışıdır.
- Her satırda, kapatılmadıkça, taşıma (tutamaçla sürükle ya da yukarı / aşağı düğmeleri) ve kaldırma araçları vardır.
- `when` koşullu bir alan yalnız o satırın değerleri için true dönerse gösterilir; `hidden` alanlar çizilmez ama
  değerde korunur.
- `readonly` iken ekle düğmesi ve araçlar yoktur; `disabled` iken denetimler devre dışıdır.
- Alanlar bir ızgarada dizilir; `cols` satır başına kaç alan olacağını belirler (varsayılan: alan sayısı, en çok 6).

## Prop'lar

- `fields` — alt şema (nesne ya da şema).
- `value`, `setValue`, `onChange` — kayıt dizisi (bkz. `model`); en kolayı `bind:value`.
- `blank` — yeni satırın değerleri (nesne ya da fonksiyon); şema varsayılanlarına eklenir.
- `max` — izin verilen en çok satır.
- `addLabel` — ekle düğmesinin metni (varsayılan "Add row").
- `removable` — kaldır düğmesini göster (varsayılan true).
- `sortable` — taşıma denetimlerini göster (varsayılan true).
- `cols` — satır başına alan sayısı.
- `readonly`, `disabled`, `class` — her denetimde olduğu gibi; ayrıca diğer denetimler gibi `id`, `labelledby` ve
  `aria-label` alır.

## Örnek

```tsx
import { RecordListEditor, Form, useForm } from "march/ui";

function Shipping() {
  let $carriers = [{ name: "Aras", url: "https://araskargo.com.tr" }];
  return <RecordListEditor
    bind:value={$carriers}
    aria-label="Carriers"
    fields={{
      name: { type: "text", label: "Name", required: true },
      url: { type: "url", label: "Tracking URL" },
      active: { type: "bool", label: "Active", default: true },
    }}
    blank={() => ({ name: "", url: "" })}
    max={5}
    addLabel="Add carrier"
  />;
}
```

Bir şemada: `carriers: { type: "records", label: "Carriers", fields: { name: { type: "text", required: true } } }`; form
bunun için bu düzenleyiciyi çizer.

## Erişilebilirlik ve klavye

Düzenleyici, etiketi ya da `aria-label`'ı ile adlandırılan bir `group`'tur; her satır bir liste öğesidir. Her girdinin
kendi etiketi vardır. Ekle ve kaldır düğmeleri gerçek düğmelerdir; satırları taşımak sürüklemenin yanı sıra yukarı /
aşağı düğmeleriyle klavyeden de çalışır.

## Sık yapılan hatalar

- Gruba ad vermeyi unutmak: Field'a etiket ya da `aria-label` ver, yoksa grubun erişilebilir adı olmaz.
- `value` satırlarını yerinde değiştirmek: düzenleyici yeni diziler ve yeni satır nesneleri yazar; durumunu yeni bir
  dizi atayarak güncelle.
- İçinde dizi tutan bir nesneyle `blank` kullanmak: her yeni satır onu paylaşır. Fonksiyondan taze nesne döndür.
