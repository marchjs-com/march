`SunburstChart`, bir hiyerarşiyi iç içe halkalar olarak çizer. En üst düzey ortanın etrafındaki halkadır, her derin düzey
bir halka daha dışarıdadır ve her yay değeri kadar geniştir; böylece hangi dalların büyük olduğunu ve neyden oluştuğunu
tek bakışta görürsün: departman ve kalem bazında bütçe, klasör bazında disk kullanımı, ekip bazında şirket. Bir yaya
tıklayınca o dala yakınlaşılır: yayın açısı tam daireye açılır ve altındaki düzeyler onu izler. Orta, baktığın şeyin adını
ve toplamını gösterir; grafiğin üstündeki yol (breadcrumb) seni geri götürür.

## Ne zaman kullanılır

- İç içe bir bütünün parçaları, her parçanın oranı önemliyse: **SunburstChart**.
- Aynı veri, boyutları kesin karşılaştırmak ya da çok sayıda küçük etiketi okumak gerekiyorsa: **Treemap** (dikdörtgenleri
  karşılaştırmak açılardan kolaydır).
- Tek düzey (kategoriler ve payları): pasta/halka grafiği ya da çubuk grafik.
- Yalnızca gezmek istediğin, ölçmek istemediğin hiyerarşi: **TreeView**.

## Nasıl çalışır

Grafik bir kez çalışır; `data`, `value`, `format` ve diğer prop'lar sinyal ya da getter olabilir, yaylar yeni duruma
animasyonla geçer.

- **Ağacı okumak.** `data` tek bir kök satır ya da üst satırların listesidir. Bir satırın çocukları `childrenOf`'tan gelir
  (varsayılan `children` anahtarı). Yaprağın değeri `value`'dan gelir (varsayılan `value`); üst düğümün değeri çocuklarının
  toplamıdır, yani sayıları yalnızca yapraklara yazarsın. Etiket `label`'dan gelir (varsayılan `label`, sonra `name`). `id`
  bir satırın kalıcı anahtarıdır (varsayılan: etiket yolu); veri değişince yayın kimliğini korur.
- **Halkalar ve renkler.** Yakınlaşılan düğümün altında en çok `maxDepth` düzey (varsayılan 3) çizilir. Her üst dal bir
  seri rengi alır; çocukları onun açık tonlarıdır. `innerRadius` (0–0,8, varsayılan 0,3) ortanın boyunu, `padAngle` yaylar
  arası boşluğu radyan olarak belirler (varsayılan 0,006).
- **Yakınlaşma.** `drill` ile (varsayılan `true`) çocuğu olan bir düğüme tıklamak ya da Enter, ona yakınlaşır. Escape ya da
  Backspace, ortaya tıklamak ya da yol (`breadcrumbs`, varsayılan `true`) geri götürür. `focus` ile dışarıdan düğüm
  anahtarıyla yakınlaştırabilirsin; `onDrill` yeni düğümle (en üstte `null`) çağrılır.
- **Etiketler ve orta.** `labels` (varsayılan `true`) yeterince geniş yaylara ad yazar; yay boyunca ya da ona dik. Orta,
  yakınlaşılan düğümün adını ve toplamını gösterir ya da `center` olarak verdiğini: herhangi bir değer, `(node) => content`
  fonksiyonu ya da hiçbiri için `false`. `rootLabel` ağacın tamamını adlandırır (varsayılan "All" ya da kök satırın etiketi).
- **Düğüm nesnesi.** `onSelect`, `onDrill` ve ipucu bir düğüm alır: `{ key, label, value, depth, path, share, total,
  hasChildren, datum }`; `datum` senin özgün satırındır.
- **Gösterge.** İki ya da daha fazla üst dal varsa görünür (`legend`: `true`, `false`, `"bottom"` ya da `"right"`); öğeler
  dalları açıp kapatır.

## Prop'lar

- `data`, `childrenOf`, `value`, `label`, `id` — ağaç ve nasıl okunacağı (yukarıya bak).
- `maxDepth`, `innerRadius`, `padAngle` — geometri.
- `labels`, `center`, `rootLabel`, `format` — metinler. `format` pipe adı, `[pipe, ...args]` ya da fonksiyondur (varsayılan
  `"number"`); orta, ipucu ve veri tablosunda kullanılır.
- `drill`, `breadcrumbs`, `focus`, `onDrill` — yakınlaşma denetimi.
- `tooltip` — `true` (varsayılan), `false` ya da `(node) => content`.
- `onSelect` — tıklama ya da Enter / Space'te, yakınlaşmadan önce düğümle çağrılır.
- `animate` — `true` (varsayılan, yay), `false`, easing adı, `{ duration, easing, stagger, delay, enter, update, exit }`
  (`stagger` halka halka ilerler) ya da `(ctx) => …`.
- `legend`, `title`, `description`, `empty`, `colors`, `width`, `height`, `class`, `export` — her March grafiğindeki gibi:
  erişilebilir ad, veri yok içeriği, dal başına renkler, boyut ve dışa aktarma düğmeleri.

## Örnek

```tsx
import { SunburstChart } from "march/charts";

type Row = { label: string; value?: number; children?: Row[] };

function Budget(props: { tree: Row[] }) {
  let $zoomed: string | null = null;
  return <section>
    {/* parents sum their children; click an arc to zoom, Escape to go back */}
    <SunburstChart data={props.tree} format={["money", "USD"]} title="Departmana göre bütçe"
      onDrill={(node) => { $zoomed = node ? node.path.join(" / ") : null; }} />
    <p>{$zoomed ? `Bakılan: ${$zoomed}` : "Tüm bütçe"}</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

SVG'nin başlığı ve açıklaması vardır; görünmez bir tablo her düğümü yolu, değeri ve payıyla listeler. Tab grafiğe gider;
← → bir halka boyunca gezer, ↓ ilk çocuğa, ↑ ebeveyne gider, Enter ya da Space seçer ve yakınlaşır, Escape ya da Backspace
uzaklaşır (en üstteki Escape seçimi temizler). İpucu klavyedeki düğümü izler; o düğüm çerçevelenir, yolunun dışındakiler
soluklaşır. Üstteki yol, düğmelerden oluşan bir `nav`'dır; gösterge öğeleri `aria-pressed` taşıyan düğmelerdir.
`animate={false}` ve azaltılmış hareket her değişimi anında çizer.

## Sık yapılan hatalar

- Üst düğümlerin toplamını kendin hesaplamak: üst düğüm çocuklarının toplamıdır; sayıları yalnızca yapraklara yaz.
- Etiketi kimlik saymak: iki kardeşin adı aynıysa ya da etiketler veriyle değişiyorsa her satıra kalıcı bir `id` ver; böylece
  yakınlaşma durumu ve animasyon doğru düğümü izler.
- Çok fazla düzey ve ince yaylar: `maxDepth`'i yalnızca yaylar okunur kaldıkça artır; ayrıntıyı görmenin yolu yakınlaşmaktır.
- Boyutların kesin karşılaştırılmasını beklemek: açılar tam karşılaştırmaya elverişli değildir; bunun için **Treemap** ya da
  çubuk grafik kullan.
