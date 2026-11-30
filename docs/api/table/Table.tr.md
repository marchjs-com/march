`Table`, kayıtları erişilebilir bir veri tablosu olarak gösterir: tıklayınca sıralayan başlık, arama, süzgeç, sütun ayarları ve
dışa aktarım içeren araç çubuğu, sayfalama; isteğe bağlı olarak satır seçimi ve toplu eylemler, satır eylemleri, açılır
ayrıntılar ve satır içi düzenleme. Dar ekranda kart listesine dönüşür. `createTable()` ile aynı mantığı çalıştırır; orada
verebildiğiniz her şeyi burada da verebilirsiniz ve yaygın durumlar için kendi durum kodunuza gerek kalmaz.

## Ne zaman kullanılır

- Kişinin karşılaştıracağı, sıralayacağı ya da süzeceği, birkaç alanlı kayıtlar: **Table**.
- Hücre hücre gezinen ve düzenlenen, elektronik tablo benzeri ızgara: `DataGrid`.
- Her öğenin bir kart ya da cümle olduğu kısa liste: bir `<For>` listesi çizin; sütunlara gerek yok.
- Tablonun durumunu dışarıda istiyorsanız (başka yerde bir "Süzgeçleri temizle" düğmesi): `createTable()` kurup `table` olarak
  verin.
- Tek tek, form olarak düzenlenecek kayıtlar: aynı `schema` ile `Form`.

## Nasıl çalışır

`Table` bir kez çalışır ve DOM'u kurar; sonraki değişiklikler yalnızca etkilenen parçaları günceller. Her `createTable()`
seçeneğini (ya da hazır bir `table`) ve aşağıdaki çizim prop'larını kabul eder. Veri `rows`'tan (istemci kipi: süzme,
sıralama ve sayfalama tarayıcıda olur) ya da `source`'tan (sunucu kipi: async fonksiyonunuz sayfa, sayfa boyu, sıralama,
süzgeç ve aramayı alır, sayfayı döndürür) gelir. Sütunlar `columns`'tan ya da bir `schema`'dan gelir.

- Sıralanabilir sütunların başlık hücreleri düğmedir: tıklama önce artan, sonra azalan, sonra kapalı sıralar; Shift-tıklama
  sütunu çoklu sıralamaya ekler (küçük sayılar sırayı gösterir). `aria-sort` buna ayak uydurur.
- Araç çubuğu (`toolbar={false}` ile kapatılır): arama kutusu (`search={false}` gizler), herhangi bir sütunda `filter` varsa
  Süzgeçler menüsü, Sütunlar menüsü (göster, gizle, taşı, sabitle, sıfırla), `storageKey` verirseniz Görünümler menüsü ve
  Dışa aktar menüsü (CSV, JSON; `exportable={false}` kaldırır). Menüler açılır pencere kodunu ilk açılışta yükler. Etkin
  süzgeçler "Tümünü temizle" ile kaldırılabilir çipler olarak görünür.
- Alt çubuk aralığı ("1–25 / 120"), sayfa boyu menüsünü (`pageSizes`, varsayılan 10, 25, 50, 100) ve Önceki / Sonraki
  düğmelerini gösterir; imleç sayfalamada ya da toplam bilinmediğinde yalnız iki düğme görünür. Sayfa değişince tablo
  bastığınız düğmeyi imlecin altında tutar. Sanal kaydırmada sayfalayıcı yoktur.
- Yüklenirken iskelet satırlar (`skeletonRows`), hatada sunucu kipinde Yeniden dene'li hata kutusu, satır yoksa "No data
  yet." ya da `empty` içeriğiniz görünür; nedeni süzgeçlerse "No matching rows." ve Süzgeçleri temizle düğmesi.
- Sütunlar kenarı sürüklenerek boyutlandırılır, başlığı sürüklenerek yeniden sıralanır (`resizable={false}` /
  `reorderable={false}` kapatır); düzen `storageKey`'de saklanır.
- `layout`: `"auto"` (`cardBreakpoint` altında, varsayılan 640 px, kartlar), `"table"` ya da `"cards"`. Sanal kaydırma
  yalnız tablo olarak vardır.

## Prop'lar

Tüm `createTable()` seçenekleri (orada anlatılır) ve ayrıca:

- `table` — hazır durum; verilirse veri seçenekleri yok sayılır.
- `selectable` — onay kutusu sütunu, sayfa için tümünü seç, aralık için Shift-tıklama ve sayıyı gösteren bir çubuk. Sayfanın
  tamamı seçiliyken daha fazla satır eşleşiyorsa "Select all N matching" önerilir.
- `bulkActions` — seçili satırlar üzerindeki eylemler, çubukta gösterilir; her biri `{ label, run(rows), visible?, disabled?,
  busy?, opts? }` ya da bir `action()` nesnesidir. Çalışma başarılı olunca seçim temizlenir.
- `rowActions` — tek satır eylemleri (`run(row)`), son sütunda: ikiye kadar satır içi düğme, fazlası ⋮ menüsünde
  (`rowActionsInline` birini zorlar).
- `onRowClick(row, event)` — satıra tıklama (düğme, girdi ya da bağlantıya değil) ya da üzerinde Enter.
- `expand(row)` — satırın altında gösterilen içerik; bir aç/kapa düğmesi ekler. `onRowClick` yoksa satır tıklaması onu açar.
- `empty`, `caption` (gizli tablo başlığı), `label` (erişilebilir ad), `class`, `rowClass(row)`.
- `height` (480), `rowHeight` (40), `overscan` (6) — sanal kaydırma; satırların yüksekliği sabit olmalı.
- `toolbarEnd` — araç çubuğunun sonunda kendi içeriğiniz; `searchDelay` — yazdıktan sonra aramadan önceki ms (sunucuda 300,
  istemcide 120).

Bir sütunun `editable: true` değeri, hücreyi çift tıklama, Enter ya da F2 ile düzenleyiciye çevirir.

## Erişilebilirlik ve klavye

Tablo etkileşimliyse (seçilebilir, satır eylemli, açılır, `onRowClick`'li ya da düzenlenebilir sütunlu) `aria-rowcount`,
`aria-colcount`, `aria-multiselectable` ve `aria-selected` ile `role="grid"` olur; değilse düz tablodur. Tab sırasında her
an tek hücre vardır; oklar hücreler arasında gezdirir, Home / End satırın uçlarına, Ctrl+Home / Ctrl+End ilk ya da son
satıra gider, Page Up / Page Down 10 satır atlar. Space seçimi değiştirir, Enter ya da F2 düzenlenebilir hücreyi düzenler,
diğer hücrede Enter satırı etkinleştirir. Düzenleyicide Enter kaydeder, Escape vazgeçirir. Metin girdileri kendi tuşlarını
korur. Sayılar ve aralık canlı bölge ile duyurulur; her simge düğmesinin bir etiketi vardır.

## Örnek

```tsx
import { Table } from "march/table";

type Order = { id: number; customer: string; total: number; status: "open" | "paid" | "late"; placed: string };

let $orders: Order[] = [];
let $busy = true;

fetch("/api/orders").then((r) => r.json()).then((rows) => { $orders = rows; $busy = false; });

const refund = { label: "Refund", run: (o: Order) => api.refund(o.id), opts: { danger: true } };
const markPaid = { label: "Mark as paid", run: (rows: Order[]) => api.markPaid(rows.map((r) => r.id)) };

export default () => (
  <Table
    label="Orders"
    rows={$orders}
    loading={$busy}
    selectable
    bulkActions={[markPaid]}
    rowActions={[refund]}
    storageKey="orders"
    columns={[
      { key: "customer", filter: "text" },
      { key: "total", format: ["money", "USD"], filter: "range" },
      { key: "status", filter: "select", options: ["open", "paid", "late"] },
      { key: "placed", type: "date", filter: "dateRange" },
    ]}
    sort={[{ key: "placed", dir: "desc" }]}
    expand={(o) => <p>Order #{o.id} for {o.customer}</p>}
  />
);
```

## Sık yapılan hatalar

- Sinyal yerine değerini vermek: tablo değişiklikleri izlesin diye `rows={$orders}` yazın; kopyalanmış bir dizi hiç
  güncellenmez.
- Kimlik alanı `"id"` değilken `rowKey` vermeyi unutmak: o alanı olmayan satır, satır nesnesinin kendisiyle tanımlanır;
  veri yeniden yüklenir yüklenmez seçim ve açma bozulur.
- Her yoklamada yeni nesnelerden oluşan yeni bir dizi vermek: seçim ve açık satırlar satır kimliğiyle izlenir; sabit bir
  kimlik onları korur, kimliksizlerde kaybolur.
- Bileşeni içe aktarıp stilleri unutmak: `import "march/css/table.css"` ekleyin.
- Hücre içindeki bir düğmeye basınca `onRowClick` beklemek: düğme, girdi, bağlantı ve etiket tıklamaları bilerek yok sayılır.
