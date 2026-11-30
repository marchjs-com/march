`Card`, tek bir içerik parçasını taşıyan çerçeveli bir yüzeydir: bir proje, bir ürün, bir grafik, bir ayar grubu, bir
gönderi. En fazla üç alanı vardır: başlık, alt başlık ve sağda eylemler taşıyan isteğe bağlı **başlık bölümü**; alt
öğelerinin durduğu **gövde**; ve isteğe bağlı **alt şerit**. Arka plan, kenarlık, köşe yuvarlaklığı, gölge ve iç boşluk
temadan gelir; böylece kartlar sen hiç CSS yazmadan uygulamanın her yerinde aynı görünür.

## Ne zaman kullanılır

- Bir panoda ya da öğe ızgarasında kendi başına duran bir blok: **Card**.
- Bütün yüzeyi başka bir sayfaya bağlantı olan kart: **LinkCard**.
- Etiketi ve eğilimiyle önemli bir sayı: **StatTile** (Card içinde de durabilir).
- Kutu gibi görünmemesi gereken bir sayfa bölümü: düz bir öğe ya da başlık / gövde / alt şerit yapısını yine
  istiyorsan `<Card plain>`.
- Sayfanın üstünde açılan içerik (pencere, açılır kutu): Card değil **Dialog** ya da **Popover**.

## Nasıl çalışır

`Card` bir kez çalışır ve bir `<section class="m-card">` (ya da `as`'taki etiketi) döndürür. İçinde:

- yalnızca kart oluşturulurken `title`, `subtitle` ya da `actions` verilmişse çizilen bir başlık bölümü. Bu bir
  PanelHeader'dır: başlık bir `<h3>`'tür (kartlara başlık gezintisiyle ulaşılabilir), alt başlık altında daha küçük
  bir satırdır, eylemler satırın sonunda durur. `actions` içindeki `action()` nesneleri çalıştıran, onay soran ve
  sonucu bildiren düğmelere dönüşür; düz düğümler olduğu gibi yerleşir.
- alt öğelerini taşıyan gövde, `<div class="m-card-body">`. `min-width: 0` olduğundan uzun içerik kartı sütunundan
  geniş itmez.
- yalnızca `footer` verilmişse çizilen `<footer class="m-card-foot">`.

`title`, `subtitle`, `actions` ve `plain` sinyal ya da erişimci olabilir ve yerinde güncellenir. Diğer her öznitelik
(`id`, `aria-*`, `data-*`, `onClick` gibi olay işleyicileri) kök öğeye geçer. Köşeleri daha yuvarlak temalarda iç
boşluk biraz büyür (`--m-radius-pad`); içerik köşelere sıkışmaz.

## Prop'lar

- `title` — başlık bölümündeki başlık (metin ya da düğüm).
- `subtitle` — başlığın altındaki küçük satır.
- `actions` — başlığın sonundaki `action()` nesneleri ya da düğümler (dizi, tek öğe ya da erişimci).
- `footer` — gövdenin altındaki şeridin içeriği.
- `children` — gövde.
- `as` — kök etiketi. Varsayılan `"section"`; gönderi ya da ürün için `"article"`, liste içinde `"li"` kullan.
- `flush` — gövdenin iç boşluğunu kaldırır (kenarlara kadar uzanan tablo ya da liste için); başlık bölümünün altına
  ayırıcı çizgi gelir.
- `plain` — çerçeveyi (arka plan, kenarlık, köşe, gölge) kaldırır ama yapıyı korur: gönderi akışı, sade bir düzen.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Card, Badge } from "march/data";
import { Button, action } from "march/ui";

function ProjectCard(props: { project: { id: string; name: string; owner: string; status: string } }) {
  // an action() in the header becomes a button that asks first, shows its busy state and reports the result
  const archive = action("Archive", () => api.archive(props.project.id), { confirm: "Archive this project?" });
  return <Card
    as="article"
    title={props.project.name}
    subtitle={`Owner: ${props.project.owner}`}
    actions={[archive]}
    footer={<Button variant="link" href={`/projects/${props.project.id}`}>Open project</Button>}
  >
    {/* the body: anything you like */}
    <Badge tone="success" dot>{props.project.status}</Badge>
  </Card>;
}
```

## Erişilebilirlik ve klavye

Kartın kendisi yer imi olmayan bir kapsayıcıdır (adı olmayan `<section>` bir bölge olarak duyurulmaz). Başlık bir
`<h3>`'tür; ekran okuyucu kullananlar kartlar arasında başlıkla atlayabilir. `as`'ı anlama göre seç (kendi başına
duran öğe için `article`). Başlıktaki eylem düğmeleri Tab sırasındaki sıradan düğmelerdir. Kartın kendisi odak almaz;
bütün kart tıklanabilir olmalıysa LinkCard kullan.

## Sık yapılan hatalar

- Başlık bölümünü sonradan eklemek: başlık yalnızca kart oluşturulurken `title`, `subtitle` ya da `actions`
  verildiyse yaratılır. Prop'u sonradan eklemek yerine bir erişimci ver (`title={() => $name}`).
- Card'a `onClick` verip bağlantı yapmak: klavye kullananlar ona ulaşamaz. LinkCard kullan.
- Boşluk için kartları iç içe koymak: içtekine `plain` ver ya da Stack kullan.
- Tablo için `.m-card`'ın iç boşluğunu CSS ile ayarlamak: `flush` kullan.
