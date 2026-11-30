`PanelHeader`, bir panelin üstünü boydan boya kaplayan çubuktur: bir ikon, bir başlık, belki ikinci bir satır, öbür
uçta birkaç düğme ve bir kapatma "×"ı taşıyan şerit. Bir uygulamadaki neredeyse her kutulu alanın bir tane vardır:
pencere (dialog), çekmece, kart, pano sütunu, kod düzenleyici, ayarlar bölümü, yüzen pencere. Her biri kendi flex
satırını kurmak, uzun başlığını kendisi kırpmak ve kendi kapatma düğmesini çizmek yerine March hepsini bu tek bileşenle
çizer; böylece hepsi aynı görünür ve aynı davranır. `Card`, `Dialog`, `Popover`, `Kanban` ve `Window` içeride onu
kullanır; sen kendi panelini kurarken kullanırsın. `as="footer"` ile aynı çubuk panelin altına gelir (bir yanda durum
metni, öbür yanda düğmeler).

## Ne zaman kullanılır

- Kendi kurduğun bir panelin üst çubuğu (yan panel, düzenleyici bölmesi, başlığı ve eylemleri olan bir liste):
  **PanelHeader**.
- Kart ya da pencere: `Card` / `Dialog`'a `title` ve eylemlerini ver; onlar zaten bir PanelHeader çizer.
- Bütün sayfanın başlığı (sayfa adı, içerik yolu, ana eylem): bu değil, **Page**'in başlığı.
- Başlığı olmayan bir sıra araç düğmesi: **Toolbar**.
- Bir düzenleyicinin en altındaki ince durum metinleri şeridi: **StatusBar**.

## Nasıl çalışır

`PanelHeader` bir kez çalışır ve flex satırı olarak dizilmiş tek bir element (varsayılan `<header>`) döndürür. Baştan
sona şunları taşır: `lead`, `icon`, bir başlık bloğu (`title` üstte, `subtitle` altta), `meta`, alt öğe olarak
verdiğin serbest içerik, `actions` ve kapatma düğmesi. Her parça yalnızca verdiğinde çizilir; `false` verilen bir parça
(ör. `subtitle={hasDraft && "Taslak"}`) verilmemiş sayılır. Bir parçanın olup olmadığına çubuk oluşturulurken karar
verilir; `title`, `subtitle`, `meta` ve `actions`'ın **içeriği** ise canlıdır, yani `title={() => $name}` metni
yerinde günceller.

Başlık bloğu boş alanı alır ve uzun metin üç noktayla kesilir; böylece eylemler çubuğun dışına itilmez. `actions` ve
kapatma düğmesi son tarafa (soldan sağa sayfada sağa, sağdan sola sayfada sola) itilir.

Tanımadığı prop'lar (`onPointerDown`, `onKeyDown`, `onDblClick`, `role`, `tabindex`, `aria-*`, `id`, `data-*`) kök
elemente gider, `ref` de sana kökü verir. Bir pencere başlık çubuğunu bu yolla sürükleme tutamacı yapar: işaretçi
olaylarını çubuk alır. Kapatma düğmesi kendi `pointerdown` ve `click` olaylarının çubuğa ulaşmasını durdurur; "×"a
basmak asla sürükleme başlatmaz ya da çubuğun çift tıklamasını tetiklemez.

## Prop'lar

- `title` — başlık; metin, düğüm ya da erişimci. Bir `<h3>` içinde (footer'da `<span>`) çizilir; sayfandaki başlık
  düzeylerine uyması için `titleAs` ile değiştir (`"h1"`…`"h6"`, `"span"`, `"div"`, `"p"`).
- `titleId` — başlık elementinin `id`'si; panel `aria-labelledby` ile ona işaret edebilsin diye.
- `subtitle` — başlığın altında daha küçük, soluk ikinci satır. Canlıdır.
- `icon` — başlıktan önce ikon: `march/icons`'tan bir ikon nesnesi, ikon adı, emoji ya da düğüm. Çubukta bir `m:color`
  varsa vurgu rengini alır.
- `lead` — her şeyden önce gelen düğüm: geri düğmesi, durum noktası, sürükleme tutamacı.
- `meta` — başlığın hemen ardından: sayı, rozet, durum ("12", `<Badge>Beta</Badge>`). Canlıdır.
- `actions` — son taraf: düğmeler, bir menü. Düğümler ya da onları döndüren bir erişimci.
- `children` — başlıklar ile eylemler arasındaki serbest içerik: sekmeler, arama kutusu, filtre çipleri.
- `onClose` — verilince kapatma düğmesi görünür; tıklamanın `MouseEvent`'iyle çağrılır.
- `close` — `false`, `onClose` olsa bile kapatma düğmesini gizler; bir ikon ya da düğüm "×"ın yerini alır; `true`
  onu `onClose` olmadan da gösterir (o zaman tıklama bir şey yapmaz, `onClose` ile birlikte kullan).
- `closeLabel` — kapatma düğmesinin erişilebilir adı ve ipucu. Varsayılan çevrilmiş "Close" ("Kapat").
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`: en küçük yükseklik (2.25 / 2.75 / 3.25 rem), iç boşluk ve başlık
  boyu.
- `divider` — `true`, çubuk ile içerik arasına bir çizgi çeker (footer'da çubuğun üstüne).
- `sticky` — `true`, çubuğu kayan bir panelin üstünde (footer için altında), yüzey renginde sabit tutar.
- `tone` — `"plain"` (varsayılan) ya da `"muted"`: düzenleyicilerin ve kod bloklarının üstündeki renkli çubuk.
- `drag` — `true`, çubuğu sürükleme tutamacı yapar: metin seçilmez, dokunma hareketleri sayfayı kaydırmak yerine senin
  işleyicilerine gider.
- `align` — `"center"` (varsayılan) ya da `"start"`: yüksek bir çubukta parçalar üste hizalanır.
- `as` — `"header"` (varsayılan), `"footer"` ya da `"div"`. Footer biçiminde başlık daha küçük ve soluktur.
- `ref` — kök elementle çağrılır.
- `class` — köke (`.m-panel-header`) eklenen sınıflar. `partClass` tek bir parçaya sınıf ekler:
  `{ titles, title, subtitle, meta, actions }`; kendi sınıf adlarını koruyan bir ana bileşen için.
- `size`, `sticky`, `divider`, `tone`, `drag`, `align` ve `class` erişimci kabul eder ve canlı kalır.

## Olaylar

Kapatma düğmesi için `onClose(e)`. Herhangi bir DOM olay prop'u (`onClick`, `onDblClick`, `onPointerDown`, `onKeyDown`)
kök çubuğa bağlanır.

## Örnek

```tsx
import { PanelHeader, Button, Badge, IconButton } from "march/ui";
import { fileText, refresh } from "march/icons";

function FilePanel(props: { name: () => string; changes: () => number; reload: () => void; save: () => void; close: () => void }) {
  return <section class="panel" aria-labelledby="file-title">
    {/* the title and the count follow the signals; the bar stays at the top while the body scrolls */}
    <PanelHeader
      icon={fileText}
      title={props.name}
      titleId="file-title"
      subtitle={() => (props.changes() ? "Unsaved changes" : "Saved")}
      meta={<Badge>{props.changes()}</Badge>}
      actions={[
        <IconButton icon={refresh} label="Reload" on:click={props.reload} />,
        <Button size="sm" variant="primary" on:click={props.save}>Save</Button>,
      ]}
      onClose={props.close}
      sticky
      divider
    />
    <div class="panel-body">…</div>
    {/* the same bar under the panel */}
    <PanelHeader as="footer" divider title="Line 12, column 4" actions={<Button size="sm" on:click={props.save}>Apply</Button>} />
  </section>;
}
```

## Erişilebilirlik ve klavye

Kök gerçek bir `<header>` / `<footer>`, başlık da gerçek bir başlık elementidir; ekran okuyucu kullananlar ona
atlayabilir. Paneli adlandırmak için ona `aria-labelledby={titleId}` ver. Kapatma düğmesi erişilebilir adı olan bir
IconButton'dır. Çubuğun kendisi odaklanamaz; klavye girdisi alması gerekiyorsa (bir pencere başlık çubuğu gibi)
`tabindex="0"` ve `"toolbar"` gibi bir `role` ver; o zaman odak halkası gösterir.

## Sık yapılan hatalar

- Başta boş olup sonra dolan başlığı `title={$name || undefined}` diye vermek: çubuk oluşturulurken başlık yoksa başlık
  elementi hiç yapılmaz. Bir erişimci ver ve boş metin döndürsün.
- Kendi kapatma düğmeni `actions` içine yazmak: "×"ın sürükleme başlatmasını da önleyen `onClose`'u kullan.
- Başka düzeyler gerektiren bir sayfada her çubuğu `<h3>` bırakmak: `titleAs` ver.
- `as="footer"`'ın çubuğu yerleştireceğini sanmak: yalnızca görünümü değiştirir; çubuğu içerikten sonra sen koy.
