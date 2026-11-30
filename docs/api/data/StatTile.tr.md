`StatTile`, bir rakamı neyi saydığıyla birlikte gösterir: "128 · Gönderi", "1,2 B · Takipçi", "₺4.250 · Bu ay". Bir
profilin sayılarının, bir istatistik sırasının tek ögesinin ya da bir listenin üstündeki özet rakamın arkasındaki
karodur. Değer düz metin ya da bir düğüm olabilir (yeni sayıya dönerek geçen bir `Counter`), altına küçük bir ipucu
satırı eklenebilir; kullanıcı saydığı şeyi açabilmeliyse aynı karo düğme (`onClick`) ya da bağlantı (`href`) olur.

## Ne zaman kullanılır

- Bir bakışta okunan rakam ve etiketi: **StatTile**.
- Önceki döneme göre değişimi ve küçük çizgi grafiği olan KPI kutusu: `march/charts`'tan **Stat** (değerini ve
  etiketini StatTile ile çizer).
- Görünüme girince sayarak artan büyük açılış sayfası rakamları: `march/landing`'den **StatsBand**.
- Tek bir kayda ait çok sayıda etiket / değer bilgisi: **KeyValue** (satırları metin biçimli StatTile'lardır).
- Bir üst sınıra göre düzey: **Progress** ya da **LevelMeter**.

## Nasıl çalışır

`StatTile` bir kez çalışır ve elementini seçer: `href` → bağlantı (uygulamada yönlendirici varsa onun `Link`'i, yoksa
`<a>`); `onClick` → `<button type="button">`; yoksa bir `<div>`. İçinde en fazla üç parça olur, her biri yalnızca
verildiğinde: `.m-stat-tile-value`, `.m-stat-tile-label` ve `.m-stat-tile-hint`.

- `value`, `label` ve `hint` erişimci alır; her parça kendi başına güncellenir (`value={$followers}` yalnızca sayının
  metnini değiştirir). Görünüm prop'ları (`align`, `size`, `variant`, `order`, `disabled`) da reaktiftir.
- Görsel sıra CSS `order` ile kurulur, böylece DOM sırası anlamlı kalır: değer, etiket, ipucu (`term` ile tanım
  listesinin istediği gibi önce etiket). `order="label"` yalnızca ekranda etiketi değerin üstüne taşır.
- `term`, bir `<dl>` içinde kullanmak için `<dt>` (etiket) ve `<dd>` (değer ve ipucu) çizer; düğme ya da bağlantıda yok
  sayılır. `hintIn="value"` ipucunu değer ögesinin içine koyar; terim başına tek `<dd>` olur.
- `emphasis="text"` kalın sayıyı alt satıra geçen gövde metnine çevirir (KeyValue ayrıntılar için bunu kullanır).
- Karoya `m:color` verilirse değer o renkte çizilir.
- Devre dışı bağlantı `href`'ini kaybeder ve `aria-disabled="true"` alır; devre dışı düğme yerel olarak devre dışıdır.
  İkisi de soluklaşır ve işaretçiye tepki vermez.
- Tanımadığı öznitelikler (`data-*`, `aria-*`, `title`, `id`, dinleyiciler) kök ögeye geçer.

## Prop'lar

- `value` — rakam: metin, sayı, düğüm (`<Counter value={$n} mode="roll" />`) ya da erişimci.
- `label` — neyi saydığı ("Takipçi"). Fazla uzunsa üç noktayla kesilir (`emphasis="text"` hariç).
- `hint` — altlarında küçük bir satır ("son 30 gün").
- `align` — `"start"`, `"center"` (varsayılan) ya da `"end"`.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`, `"xl"`: değerin yazı boyu büyür; `lg`'den itibaren etiket de büyür.
- `variant` — `"plain"` (varsayılan, kutusuz), `"tile"` (hafif arka plan) ya da `"card"` (kenarlık ve yüzey).
- `order` — ekranda hangi satırın önce geldiği: `"value"` (varsayılan) ya da `"label"`.
- `onClick` — karoyu düğme yapar. `href` — bağlantı yapar.
- `disabled` — düğme ya da bağlantı karosu kullanılamaz: soluklaşır, tıklanmaz.
- `term` — bir `<dl>` ebeveyni içinde `<dt>` / `<dd>` çizer. Varsayılan `false`. Reaktif değildir.
- `hintIn` — `"tile"` (varsayılan: ipucu kendi satırı, en sonda) ya da `"value"` (değer ögesinin içinde).
- `emphasis` — `"figure"` (varsayılan: kalın bir sayı) ya da `"text"` (alt satıra geçen gövde metni).
- `partClass` — `{ value?, label?, hint? }`: kendi sınıf adlarını koruyan bir kapsayıcı bileşen için bir parçaya ek
  sınıf.
- `class` — karoya eklenen sınıflar.

## Olaylar

`onClick(event)` karoyu düğmeye çevirir ve `MouseEvent`'i alır; Enter ve Boşluk da tetikler. Bağlantı karosunda
`onClick` bağlantıya sıradan bir tıklama dinleyicisi olarak eklenir.

## Örnek

```tsx
import { StatTile } from "march/data";
import { Counter } from "march/landing";

function ProfileNumbers(props: { posts: number; followers: number; openFollowers: () => void }) {
  return <div class="profile-stats">
    <StatTile value={props.posts} label="Gönderi" />
    {/* the number rolls digit by digit when it changes; the tile is a button */}
    <StatTile value={<Counter value={props.followers} mode="roll" />} label="Takipçi"
      variant="tile" onClick={props.openFollowers} />
    <StatTile value="12" label="Etkinlik" href="/events" />
  </div>;
}

function MonthSummary(props: { revenue: string }) {
  // a bigger, left-aligned figure with a hint, coloured with the success token
  return <StatTile value={props.revenue} label="Bu ay" hint="geçen aydan %12 fazla"
    align="start" size="lg" variant="card" m:color="success" />;
}
```

## Erişilebilirlik ve klavye

Durağan karo DOM sırasıyla okunan düz metindir: değer, etiket, ipucu (`term` ile etiket terim, değer onun
açıklamasıdır). Tıklanabilir karo, erişilebilir adı kendi metni ("128 Gönderi") olan gerçek bir `<button>` ya da
`<a>`'dır; klavyeyle odaklanınca odak halkası görünür, `disabled` onu kullanım dışı bırakır. Değer yalnızca bir simge ya
da ikonsa, karoya rakamı tam söyleyen bir `aria-label` ver.

## Sık yapılan hatalar

- Eğilim oku olan bir KPI için StatTile kullanmak: o, `march/charts`'taki `Stat`'tır.
- Tıklanabilir karonun `value`'su içine `<button>` koymak: düğme içinde düğme geçersizdir. Karonun kendisini `onClick`
  ile düğme yap.
- `term`'ün düğme ya da bağlantı karosunda çalışmasını beklemek: orada yok sayılır; tıklanabilir karo `<dt>` olamaz.
- Rakamı bileşenin başında biçimlemek (`const text = format($n)`): o satır bir kez çalışır, karo hiç güncellenmez.
  İfadeyi JSX içine yaz (`value={format($n)}`) ya da erişimci ver.
- `label`'a uzun cümleler yazmak: tek satıra kesilir. Açıklama için `hint` kullan.
