`KeyValue`, tek bir şeye ait bilgileri etiket / değer çiftleri olarak gösterir: bir müşteri, sipariş ya da sunucu
sayfasının "Ayrıntılar" kısmı ("E-posta: ada@example.com", "Paket: Business", "Oluşturulma: 3 Mart"). Gerçek bir tanım
listesi (`<dl>`) üretir; ekran okuyucu her etiketi değeriyle birlikte okur. Çiftleri iki ile dört sütuna dağıtabilir.
Ona satırları (ya da yalnızca bir nesne) verirsin; boş değerler boş bir delik yerine bir yer tutucuyla görünür.

## Ne zaman kullanılır

- Tek bir kaydın salt okunur ayrıntıları: **KeyValue**.
- Çiftleri düzenlemek (HTTP başlıkları, ortam değişkenleri): **KeyValueEditor**.
- Yan yana birkaç büyük sayı ("128 gönderi · 1,2 B takipçi"): **StatTile** (KeyValue satırları zaten daha sakin, metin
  biçimli StatTile'lardır).
- Aynı alanlara sahip çok sayıda kayıt: her kayda bir KeyValue değil, bir tablo (**DataGrid**).

## Nasıl çalışır

`KeyValue` bir kez çalışır ve bir `<dl class="m-kv">` döndürür. Her satır `term` açık bir `StatTile`'dır; yani içinde
bir `<dt>` (etiket) ve bir `<dd>` (değer, ipucu da içinde) bulunan bir `<div class="m-kv-row">` çizer. Karo
`emphasis="text"` ile çizilir: değer büyük bir sayı gibi değil, alt satıra geçen gövde metni gibi okunur.

- `items` bir satır dizisi ya da düz bir nesne olabilir. Nesnede her anahtar etiket, karşılığı değer olur; sıra
  nesnenin anahtar sırasıdır.
- Satır listesi canlı bir bloktur: `items` (sinyal ya da erişimci) değişince ya da bir satırın `hidden` erişimcisi
  değişince satırlar yeniden çizilir. Satırın içinde `label`, `value` ve `hint` ayrı ayrı erişimci olabilir ve kendi
  başlarına güncellenir.
- `null`, `undefined` ya da `""` olan değer yerine `empty` (varsayılan `"—"`) görünür. `0` ve `false` gerçek
  değerlerdir ve gösterilir.
- `columns` bir ızgara sınıfı ekler (`m-kv-cols-2` … `m-kv-cols-4`). 1024 px'ten dar ekranda üç ya da dört sütun ikiye,
  640 px'in altında ise çok sütunlu her liste tek sütuna iner.

## Prop'lar

- `items` — satırlar: `{ label, value, hint?, hidden? }` dizisi, bir nesne (`{ Paket: "Business", Koltuk: 48 }`) ya
  da bunlardan birini veren sinyal / erişimci. `null` ya da `undefined` boş liste çizer.
  - `label` — terim: metin, düğüm ya da erişimci.
  - `value` — açıklama: metin, sayı, düğüm (Badge, bağlantı, biçimlenmiş tarih) ya da erişimci.
  - `hint` — değerin altında, aynı `<dd>` içinde küçük, soluk bir satır ("KDV dahil", "doğrulandı").
  - `hidden` — `true` (ya da true döndüren erişimci) satırı etiketiyle birlikte tamamen çıkarır.
- `columns` — satırların dağıldığı sütun sayısı. `2`, `3` ya da `4`; 4'ten büyük değer 4 sayılır, 1 ya da boş bırakmak
  tek sütundur. Reaktif değildir.
- `empty` — boş değer yerine gösterilen. Varsayılan `"—"`. Metin ya da düğüm.
- `class` — `<dl>`'ye eklenen sınıflar.

Parçaların biçimlemek için kalıcı sınıfları vardır: `m-kv-row`, `m-kv-label`, `m-kv-value`, `m-kv-hint`.

## Örnek

```tsx
import { KeyValue } from "march/data";
import { Badge } from "march/ui";

function CustomerDetails(props: { customer: { email: string; phone?: string; plan: string; seats: number; vatId?: string } }) {
  let $showBilling = false;
  return <section>
    <KeyValue columns={2} items={[
      { label: "E-posta", value: () => props.customer.email, hint: "doğrulandı" },
      // an empty phone shows the placeholder, not a blank cell
      { label: "Telefon", value: () => props.customer.phone },
      { label: "Paket", value: <Badge tone="info">{props.customer.plan}</Badge> },
      { label: "Koltuk", value: () => props.customer.seats },
      // the row disappears while the accessor is false
      { label: "Vergi no", value: () => props.customer.vatId, hidden: () => !$showBilling },
    ]} empty="Girilmedi" />
    <button on:click={() => { $showBilling = !$showBilling; }}>Fatura bilgisi</button>
  </section>;
}

// the short form: an object, keys become labels
<KeyValue items={{ Bölge: "eu-west-1", Çalışma: "Node 22", Örnek: 4 }} />
```

## Erişilebilirlik ve klavye

Yerel bir `<dl>`'dir; `<dt>` / `<dd>` çiftlerinden oluşur (her çift bir `<div>` içinde, HTML buna izin verir). Bu
yüzden yardımcı teknoloji etiketi değeriyle birlikte okur. Değerlerinde bağlantı ya da düğme yoksa odaklanacak bir şey
yoktur. Uzun değerler taşmaz, alt satıra geçer (`overflow-wrap: break-word`). Etiket olarak metin kullan: yalnızca bir
ikon etiketi ekran okuyucuya okuyacak bir şey bırakmaz.

## Sık yapılan hatalar

- İç içe nesne ya da dizi içeren kaydın tamamını `items`'a vermek: her değer olduğu gibi çizilir, ekranda
  `[object Object]` görünür. Alanları seç ve biçimle.
- `customer` prop'u değişen bir bileşende `value: customer.email` yazmak: değer bir kez okunur. Canlı kalmak için
  erişimci kullan (`value: () => props.customer.email`).
- `0` ya da `false` için yer tutucu beklemek: yalnızca `null`, `undefined` ve `""` yer tutucu gösterir.
- `columns={6}` verip altı sütun beklemek: en fazla 4'tür.
- Satırı CSS ile gizlemek: `hidden` kullan; hem `<dt>` hem `<dd>` kalkar, ekran okuyucu yalnız kalmış bir etiket okumaz.
