`DataGrid`, büyük veri için elektronik tablo benzeri bir tablodur. Yalnızca görünen satır ve sütunları çizer; bu yüzden çok
sütunlu 100 000 satır bile akıcı kayar. Bunun üstüne bir veri aracından beklenenleri verir: başlığa tıklayınca sıralama,
araç çubuğunda arama ve süzgeçler, toplamlarla gruplama, toplam alt satırı, sabitlenmiş sütunlar, sürükleyip yeniden
sıralanan ve boyutlandırılan sütunlar, hücrede düzenleme, satır seçimi, CSV dışa aktarma ve hücreden hücreye giden klavye
imleci. Tablo motoru (`march/table`'daki `createTable`) üzerine kuruludur; o motorun her sütun seçeneği burada da çalışır.

## Ne zaman kullanılır

- İnsanların elektronik tablo gibi gezdiği, sıraladığı, gruplayıp düzenlediği büyük ya da geniş tablo: **DataGrid**.
- Birkaç düzine satırlık, çoğunlukla veri gösteren normal tablo: `march/table`'daki daha hafif ve sayfayla akan **Table**.
- Satır ve sütun değil hiyerarşi: **TreeView**.
- Sunucu verisi, kayıtlı görünümler ya da URL ile eşitlenen süzgeçler: durumu kendin `createTable()` ile oluştur ve `table`
  olarak ver.

## Nasıl çalışır

`DataGrid` bir kez çalışır ve sabit `height`'lı bir kaydırma alanı kurar. Sanal pencere DOM'da yalnızca görünen hücreleri
tutar ve kaydırdıkça iki yönde geri dönüştürür; maliyet veri boyutuna değil, görünene bağlıdır.

- **Veri ve sütunlar.** `rows` dizi, sinyal ya da getter'dır; değişince ızgara güncellenir. `columns` sütun anahtarlarının
  (`"name"`) ya da sütun nesnelerinin listesidir. `columns` bir getter ya da sinyal de olabilir; sütun tanımları ve toplamlar canlı kalır. Tablo motorunun her sütun
  seçeneğine (`label`, `width`, `format`, `render`, `align`, `pin`, `filter`, `editable`, `validate`, `hidden`,
  `sortable`…) ek olarak bir sütunda `aggregate` ve `groupable` olabilir.
- **Kimlik.** `rowKey` (varsayılan `"id"`) satırı hangi alanın ya da fonksiyonun tanımladığını söyler; böylece veri
  değişince seçim ve düzenlemeler satırı izler.
- **Sıralama, arama, süzgeçler.** Başlığa tıklamak sıralar, Shift+tıklama ikinci bir sıralama düzeyi ekler. Araç çubuğunda
  arama kutusu, süzgeç denetimleri ve CSV düğmesi vardır; `toolbar={{ csv: false }}` tek tek araçları kapatır,
  `toolbar={false}` çubuğu kaldırır. Her başlıkta sıralama, gruplama, sabitleme ve gizleme için bir ⋮ menüsü bulunur
  (`columnMenu={false}` kapatır).
- **Gruplama ve toplamlar.** `groupBy` sütun anahtarı listesidir; satırlar bu sırayla gruplanır ve grup satırları
  toplamları gösterir. `aggregate` `"sum"`, `"avg"`, `"min"`, `"max"`, `"count"`, `"distinct"` ya da bir fonksiyondur
  `(values, rows) => result`. Herhangi bir sütunda `aggregate` varsa alt satır, süzülen tüm satırların toplamlarını gösterir
  (`footer` açıp kapatmaya zorlar). Gruplamanın sahibi olmak için `onGroupBy` ver: o zaman `groupBy` denetimli olur ve
  kullanıcı menüden ya da araç çubuğundan değiştirince ızgara `onGroupBy(keys)` çağırır.
- **Düzenleme.** `editable: true` olan sütunda çift tıklama, Enter, F2 ya da yazmaya başlama bir düzenleyici açar. Enter
  kaydeder ve aşağı iner, Tab kaydeder ve ilerler, Escape iptal eder. Izgara `onEdit(row, key, value)` çağırır; kaydı
  beklemek için promise döndür, hata iletisini hücrede göstermek için hata fırlat. Kaydedilen hücre bir an parlar.
- **Seçim.** `selectable` onay kutuları ile Space, Shift+↑↓, Ctrl+tıklama ve Ctrl+A tuşlarını ekler.
- **Metinler.** Izgaranın yazdığı her metin `labels` içindedir (arama yer tutucusu, menü öğeleri, boş durumlar, "Toplam",
  toplama adları ve `rows(n)`, `selected(n)` gibi fonksiyonlar); çevirebilir ya da değiştirebilirsin. `empty` `true`
  (yerleşik boş durum), `false` ya da kendi düğümündür.

## Prop'lar

- `rows`, `columns`, `rowKey`, `table` — veri. `table`, var olan bir `createTable()` durumudur; verilince `rows` yok sayılır.
- `height` (px, varsayılan 480) — kaydırma alanının sabit yüksekliği. `rowHeight` (px ya da erişimci, varsayılan 36) —
  yoğunluk.
- `groupBy`, `onGroupBy`, `footer` — gruplama ve toplamlar.
- `selectable`, `onEdit`, `onActivate` — seçim ve düzenleme. `onActivate(row, key)`, düzenlenemeyen bir hücrede Enter ya da
  çift tıklamada çalışır.
- `toolbar`, `columnMenu`, `empty`, `labels`, `animate` (varsayılan `true`: satır girişi, sütun kayması, kayıt parlaması),
  `filename` (CSV adı, varsayılan "data"), `label` (erişilebilir ad, varsayılan "Data grid"), `class`.

## Örnek

```tsx
import { DataGrid } from "march/components/data/data-grid";

type Order = { id: number; customer: string; region: string; amount: number };

function Orders(props: { orders: Order[]; save: (id: number, key: string, value: unknown) => Promise<void> }) {
  let $grouping: string[] = ["region"];
  return <DataGrid rows={props.orders} rowKey="id" selectable height={520}
    groupBy={$grouping} onGroupBy={(keys) => { $grouping = keys; }}
    columns={[
      // pinned and editable: the name stays in view while the other columns scroll
      { key: "customer", label: "Müşteri", pin: "left", editable: true },
      { key: "region", label: "Bölge", filter: "select" },
      // group rows and the footer show the sum of this column
      { key: "amount", label: "Tutar", format: ["money", "USD"], aggregate: "sum" },
    ]}
    // throwing inside onEdit would show the message in the cell
    onEdit={(row, key, value) => props.save(row.id, key, value)}
    labels={{ rows: (n) => `${n} sipariş` }} />;
}
```

## Erişilebilirlik ve klavye

Izgara `role="grid"`'dir; `aria-rowcount` ve `aria-colcount` yalnızca çizilen pencereyi değil tam boyutu söyler, satır ve
hücrelerde `aria-rowindex` ile `aria-colindex`, başlıklarda `aria-sort`, seçili satırlarda `aria-selected`, grup
satırlarında `aria-expanded` ve `aria-level` vardır. Izgaranın tamamı tek bir Tab durağıdır; imlecin olduğu hücre
`aria-activedescendant` ile duyurulur. Ok tuşları imleci taşır; Enter, F2 ya da yazmak düzenler; grup satırları Enter ya da ←
→ ile açılıp kapanır; Ctrl+C seçili satırları (sekmeyle ayrılmış, başlıklı) ya da imlecin olduğu hücreyi kopyalar. Boyutlandırma
tutamakları genişliğini söyleyen ayırıcılardır; odaktaki tutamakta ← → sütunu boyutlandırır. Hareket, hareket motoruna
bağlıdır; azaltılmış hareket tercihi geçerlidir.

## Sık yapılan hatalar

- Izgaranın kabını doldurmasını beklemek: `height` (px sayısı) vermezsen 480 px yüksekliğindedir.
- Benzersiz `id` alanı olmayan satırlar ve `rowKey` vermemek: seçim ve düzenlemeler yanlış satıra bağlanır. `rowKey` ver.
- Düz bir `columns` dizisini yerinde değiştirmek: ızgara yeni bir diziyi, getter'ı ya da sinyali görür, yerinde düzenlemeyi
  görmez. `columns={() => list}` (ya da sinyal) ver ve listeyi değiştir.
- `rows`'u diziyi değiştirerek güncellemek: sinyal fark etsin diye diziyi yenisiyle değiştir (`$rows = [...$rows, row]`).
- `onEdit`'te hatayı yutmak: promise döndür ve hatada fırlat; hücre iletiyi gösterir.
