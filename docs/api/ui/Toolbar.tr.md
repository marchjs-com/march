`Toolbar` iki gruplu, yatay bir denetim çubuğudur: başta alt öğeler, en uçta da isteğe bağlı `end` grubu. Bir tablonun
üstündeki şerit (solda arama ve filtreler, sağda "Dışa aktar" ve "Yeni"), bir düzenleyicinin eylem satırı, bir grafiğin
üstündeki denetimler budur. `role="toolbar"` ve erişilebilir bir ad taşır; böylece yardımcı teknoloji çubuğu birbiriyle
ilgili denetimlerden oluşan tek bir küme olarak duyurur.

## Ne zaman kullanılır

- Aynı şey üzerinde iş gören, birbiriyle ilgili denetimler (alttaki tablo, düzenlenen belge): **Toolbar**.
- Ortak anlamı olmayan birkaç düğmenin düz aralıklandırılması: satır yönlü bir **Stack**.
- Tek bir seçim oluşturan düğmeler (Gün / Hafta / Ay): araç çubuğunun içinde bir **ButtonGroup** ya da **Segmented**.
- Yer bitince fazla düğmeleri bir "daha fazla" menüsüne katlaması gereken araç çubuğu: **OverflowToolbar**.
- Başlığı ve kapatma düğmesi olan bir panelin kalın başlığı: **PanelHeader**.

## Nasıl çalışır

`Toolbar` bir kez çalışır ve bir `<div class="m-toolbar" role="toolbar">` döndürür; içinde alt öğeleri taşıyan bir
`.m-toolbar-start` grubu ve `end` verildiyse bir `.m-toolbar-end` grubu vardır. Baş grubu boş yeri alacak kadar büyür,
böylece son grubu en uçta durur (sağdan sola sayfalarda aynalanır). Çubuk dar gelince iki grup da denetimler arasında
0.5rem boşlukla alt satıra kayar. `label` bir bağlamadır (bir sinyal `aria-label`'ı günceller); son grubun olup
olmayacağına araç çubuğu oluşturulurken bir kez karar verilir.

## Prop'lar

- `label` — erişilebilir ad (`aria-label`), ör. `"Tablo eylemleri"`. Metin ya da erişimci. Verilmezse `aria-label`
  yazılmaz.
- `end` — son taraftaki denetimler: bir düğüm ya da parça (fragment).
- `class` — köke (`.m-toolbar`) eklenen sınıf.
- `children` — baş taraftaki denetimler.

## Örnek

```tsx
import { Toolbar, SearchBox, Select, Button } from "march/ui";
import { plus, download } from "march/icons";

function OrdersToolbar(props: { exportCsv: () => void; create: () => void }) {
  let $query = "";
  let $status = "open";
  return <Toolbar label="Order list" end={<>
      <Button variant="ghost" icon={download} on:click={props.exportCsv}>Export</Button>
      <Button variant="primary" icon={plus} on:click={props.create}>New order</Button>
    </>}>
    {/* start side: what narrows the list */}
    <SearchBox bind:value={$query} placeholder="Search orders" />
    <Select aria-label="Status" placeholder={false} options="open, shipped, cancelled" bind:value={$status} />
  </Toolbar>;
}
```

## Erişilebilirlik ve klavye

Çubuk `label`'ıyla bir araç çubuğu olarak duyurulur; sayfada birden çok araç çubuğu varsa her zaman bir ad ver. Her
denetim kendi klavye davranışını korur ve Tab sırasında kalır: Toolbar denetimleri arasında ok tuşlarıyla gezinme
eklemez. Tek Tab durağı ve ok tuşları istiyorsan araç çubuğu elementinde `march/behaviors/roving-focus`'taki
`rovingFocus(el)`'i çağır.

## Sık yapılan hatalar

- `label`'ı vermemek: ekran okuyucular hiçbir şey anlatmayan adsız bir araç çubuğu duyurur.
- `end`'i bir sinyale bağlı yapmak (`end={$canEdit ? <Button /> : null}`): son grup bir kez oluşturulur. `end`'i
  koru ve içindeki denetimi gizle (`m:can`, `<If>`) ya da `disabled`'ı değiştir.
- Araç çubuğuna ilgisiz sayfa içeriği (başlık, paragraflar) koymak: denetimler içindir; başlık satırı için Stack ya da
  PanelHeader kullan.
