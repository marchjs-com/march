`Treemap`, bir hiyerarşiyi iç içe dikdörtgenler olarak çizer: her kutunun alanı değeridir, gruplar kendi kutularını içeren
bir başlık taşır. Dikdörtgenler alanı tamamen doldurduğu için az yerde çok veri gösterir ve boyut farklarını
karşılaştırmayı kolaylaştırır: klasöre göre dosyalar, departman ve kaleme göre bütçe, sektör ve hisseye göre portföy. Bir
gruba tıklayınca o gruba yakınlaşılır; kutusu grafiğin tamamına büyür ve çocukları yeniden dizilir. Kutular dala göre ya da
satırdaki ikinci bir sayıya ("bugünkü değişim" gibi) göre bir renk ölçeğiyle boyanır.

## Ne zaman kullanılır

- Boyutlarını karşılaştırmak istediğin, kategorilere ayrılmış çok sayıda öğe: **Treemap**.
- Aynı iç içe veri, boyut karşılaştırmasından çok hiyerarşinin şekli (halkalar, derinlik) önemliyse: **SunburstChart**.
- Birkaç değerin düz sıralaması: çubuk grafik.
- Yalnızca gezdiğin, boyutu olmayan, adlardan oluşan hiyerarşi: **TreeView**.

## Nasıl çalışır

Grafik bir kez çalışır. `data`, `value`, `format` ve diğerleri sinyal ya da getter olabilir; değişince her kutu yeni
dikdörtgenine kayar.

- **Ağacı okumak.** `data` tek bir kök satır ya da üst satırların listesidir. Çocuklar `childrenOf`'tan (varsayılan
  `children`), yaprağın sayısı `value`'dan (varsayılan `value`) gelir; grubun değeri yapraklarının toplamıdır. Adlar
  `label`'dan gelir (varsayılan `label`, sonra `name`). `id` satırın kalıcı kimliğidir (varsayılan: etiket yolu); kutular
  veri değişince kimliğini bununla korur.
- **Yerleşim.** `depth`, geçerli kökün altında kaç düzey çizileceğidir: `1` düz kutular, `2` (varsayılan) başlıklı gruplar ve
  içlerindeki kutular verir. `padding` (varsayılan 2), `radius` (varsayılan 4) ve `headerHeight` (varsayılan 20) px'tir.
  Kutuya sığmayan etiket gizlenir; `labels` ve `valueLabels` (ikisi de varsayılan `true`) adları ve her adın altındaki değeri
  açıp kapatır.
- **Renk.** Varsayılan olarak her üst dal bir seri rengi alır. `colorValue` ile (her satırdaki bir sayının anahtarı ya da
  getter'ı) kutular `colorScale` ile boyanır: `"sequential"` (varsayılan), `"diverging"` ya da iki üç renk ya da token;
  `colorMid` ayrışan ölçeğin ortasıdır. Grafiğin altındaki küçük renk ölçeği (`colorLegend`, `colorValue` ile varsayılan
  açık) uçlarında `colorFormat`'ı (varsayılan `format`) kullanır.
- **Yakınlaşma.** `drill` ile (varsayılan `true`) bir gruba tıklamak ya da Enter, ona yakınlaşır. Yukarı çıkmak için: yol
  satırı (`breadcrumbs`, varsayılan `true`; ilk öğenin adı `rootLabel`, varsayılan "All"), arka plana tıklamak, Escape ya da
  Backspace. `focus` ile kökü dışarıdan (bir düğüm anahtarıyla) belirlersin; `onDrill` yeni kökle (en üstte `null`) çağrılır.
- **Seçim.** `onSelect` bir yaprak için tıklama ya da Enter / Space'te çağrılır; grup ise yakınlaşır. `onSelect`, `onDrill` ve
  ipucunun nokta nesnesi `{ key, label, value, share, depth, path, leaf, datum, node }`; `datum` senin satırındır.

## Prop'lar

- `data`, `childrenOf`, `value`, `label`, `id` — ağaç.
- `depth`, `padding`, `radius`, `headerHeight`, `labels`, `valueLabels` — yerleşim ve kutulardaki metin.
- `colorValue`, `colorScale`, `colorMid`, `colorLegend`, `colorFormat`, `colors` — renklendirme.
- `format` — pipe adı, `[pipe, ...args]` ya da fonksiyon; varsayılan `"number"`.
- `drill`, `breadcrumbs`, `rootLabel`, `focus`, `onDrill` — yakınlaşma.
- `legend` — `true`, `"bottom"` ya da `"right"`: üst dal başına bir düğme. Varsayılan kapalı, çünkü kutular adları taşır.
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `onSelect`, `animate` — seçim ve hareket (`true` varsayılan, `false`, easing adı,
  `{ duration, easing, stagger, delay, enter, update, exit }` ya da `(ctx) => …`).
- `title`, `description`, `empty`, `xLabel`, `yLabel`, `width`, `height`, `class`, `export` — erişilebilir ad, veri yok
  içeriği, veri tablosu başlıkları (varsayılan "Path" ve "Value"), boyut, ek sınıf ve dışa aktarma düğmeleri.

## Örnek

```tsx
import { Treemap } from "march/charts";

type Stock = { label: string; value?: number; change?: number; children?: Stock[] };

function Market(props: { sectors: Stock[] }) {
  let $picked = "";
  return <section>
    {/* area = market value; colour = today's change on a scale centred on zero */}
    <Treemap data={props.sectors} colorValue="change" colorScale="diverging" colorMid={0}
      format="compact" colorFormat="percent" title="Piyasa haritası"
      onSelect={(p) => { $picked = p.path.join(" / "); }} />
    <p>{$picked ? `Seçili: ${$picked}` : "Bir hisseye tıkla; yakınlaşmak için sektöre tıkla"}</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

SVG'nin başlığı ve açıklaması vardır; gizli bir tablo her düğümü yolu ve değeriyle listeler. Tab grafiğe gider; ok tuşları
kutular arasında gezer (önce gruplar, sonra içindeki kutular), Enter ya da Space bir yaprağı seçer ya da gruba yakınlaşır,
Escape ya da Backspace bir düzey yukarı çıkar (en üstteki Escape temizler). İpucu klavyedeki kutuyu izler; o kutu görünür
bir halka alır. Yol satırı düğmelerden oluşan bir `nav`'dır; geçerli düzeyde `aria-current` vardır. `animate={false}` ve
azaltılmış hareket kutuları anında yerleştirir.

## Sık yapılan hatalar

- `colorValue`'yu uygun ölçek olmadan kullanmak: iki yönlü değerlerde (kazanç ve kayıp) `colorMid={0}` ile `"diverging"`
  kullan; yoksa sıfır nötr renk olmaz.
- Her kutuda etiket beklemek: sığmayan adlar bilerek gizlenir; ipucuna bak ya da yakınlaş.
- Gruplara sayı yazmak: grubun değeri yapraklarının toplamıdır; sayıları yalnızca yapraklara yaz.
- Bir grupta çok sayıda minik yaprak: ince şeritler olur; onları birleştir ("Diğer" satırı) ya da `depth`'i düşür.
