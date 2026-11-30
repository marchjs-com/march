`ActivityBar`, bir kod düzenleyicinin ya da araç uygulamasının kenarındaki, hangi yan görünümün açık olduğunu
belirleyen dar ikon şerididir: Dosyalar, Arama, Kaynak denetimi, Eklentiler. Görünümlerin listesini ve açık olanın
id'sini verirsin; bileşen her görünüm için bir ikon düğmesi, etkin ikona kayan bir çizgi, istersen sayı rozetleri ve
şeridin öbür ucuna yerleşen öğeler (ayarlar, hesap) çizer. Zaten açık olan görünümün ikonuna yeniden basmak yan
görünümü kapatır; yani aynı çubuk hem görünüm değiştirir hem de yanındaki paneli katlar.

## Ne zaman kullanılır

- Bir yan panelin birkaç görünümden birini gösterdiği düzenleyici benzeri bir yerleşim: **ActivityBar**.
- İçeriğin üstünde, her sekmenin kendi paneli olan bir sekme sırası: **Tabs** (yalnız şerit için **TabList**).
- Sayfaları, grupları ve süzgeci olan uygulama ana menüsü: **NavMenu** ya da **NavSidebar**.
- Her biri bir komut çalıştıran, "geçerli" durumu olmayan araç düğmeleri: **ButtonGroup** / **IconButton**.

## Nasıl çalışır

ActivityBar bir kez çalışır ve **TabList** üzerine kuruludur: çubuk `role="tablist"`, her görünüm `role="tab"` olan
bir düğmedir; odak çubuğun içinde dolaşır ve Tab sırasında tek bir durak vardır. Açık görünümü bileşen tutmaz:
`value`'yu okur, bir görünüm seçilince `onChange(id)`, açık olan yeniden seçilince `onChange(null)` çağırır
(`collapsible` `false` değilse). Bu değeri bir sinyalde saklar, yan paneli ondan çizersin.

- `items` dizi ya da erişimci olabilir; görünüm eklenip çıkarılınca çubuk yeniden çizilir. `position: "end"` olan
  öğeler diğerlerinin arkasına alınır ve çubuğun öbür ucuna itilir.
- `onSelect`'i olan öğe bir görünüm değil, eylemdir: basınca `onSelect()` çalışır, `onChange` çağrılmaz ve öğe asla
  seçili görünmez (Ayarlar ya da Hesap düğmesi gibi).
- `badge` (sayı ya da erişimci) küçük bir primary `Badge` gösterir; `0`, `null` ve `undefined` onu gizler.
- `shortcut` (örneğin `"mod+shift+e"`) ipucuna ve erişilebilir ada eklenir, `aria-keyshortcuts`'a yazılır. Tuşu
  çubuk kendisi kaydetmez; kısayolu kendi kodunla bağlarsın.
- Gösterge bir `<span>`'dir; `value`, `items` ya da `orientation` her değiştiğinde hareket motorunun kayan
  göstergesi onu yeni yerine taşır. `motion="fade"` onu yeni yerde belirtir, `"none"` animasyonsuz yerleştirir.
- `orientation` canlıdır: `"vertical"` ile `"horizontal"` arasında geçmek aynı öğeyi döndürür, göstergeyi öbür
  kenara taşır ve odağı hangi ok tuşlarının taşıdığını değiştirir.
- `subItems`: seçili öğenin `children`'ı varsa hemen altında daha küçük düğmeler olarak çizilir (üst öğenin adını
  taşıyan bir grup). `subValue` geçerli alt öğeyi `aria-current="page"` ile işaretler; birine basmak
  `onSubSelect(child, parent)`'ı, o verilmediyse `onChange(child.id)`'yi çağırır.

## Prop'lar

- `items` — görünümler: `{ id, label, short?, icon, badge?, position?, shortcut?, onSelect?, children? }`. `label`
  erişilebilir ad ve ipucudur; `short`, `showLabels` açıkken ikonun altında görünen kısa metindir. Zorunlu.
- `value` — açık görünümün id'si; yan görünüm kapalıyken `null`. Sinyal alabilir. Zorunlu.
- `onChange` — `(id: string | null) => void`; bir görünüm seçilince ya da kapanınca çağrılır. Zorunlu.
- `collapsible` — `true` (varsayılan): açık görünümü yeniden seçmek `null` gönderir. `false`: aynı id yine gelir.
- `orientation` — `"vertical"` (varsayılan) ya da `"horizontal"` (telefonda alt çubuk). Sinyal alabilir.
- `controls` — yan panelin DOM id'si; her sekmenin `aria-controls`'üne yazılır.
- `label` — çubuğun erişilebilir adı. Varsayılan `"Views"` (çevrilir: "Görünümler").
- `indicator` — `false` kayan çizgiyi kaldırır. Varsayılan `true`.
- `motion` — `"glide"` (varsayılan), `"fade"` ya da `"none"`: göstergenin yeni görünüme nasıl geçtiği.
- `tooltips` — `false` ad ipuçlarını kaldırır; erişilebilir ad kalır. Varsayılan `true`.
- `showLabels` — `true` her ikonun altına adı (`short`, yoksa `label`) yazar; çubuk genişler.
- `glass` — `true` (ya da sinyal): `--m-glass-tint` ve `--m-glass-blur` ile ayarlanan buzlu, yarı saydam çubuk.
- `subItems`, `subValue`, `onSubSelect` — seçili öğenin alt öğeleri, yukarıda anlatıldı.
- `class` — çubuğa eklenen sınıf. Renk, her bileşende olduğu gibi `m:color` ile gelir.

## Olaylar

Yalnız geri çağırmalar vardır: `onChange(id | null)`, öğe başına `onSelect()`, `onSubSelect(child, parent)`.

## Örnek

```tsx
import { ActivityBar } from "march/ui";
import { files, search, gitBranch, settings } from "march/icons";

function EditorShell(props: { openSettings: () => void; changes: () => number }) {
  let $view: string | null = "files";
  return <div class="shell">
    <ActivityBar
      value={$view}
      onChange={(id) => { $view = id; }}   // null when the open view is pressed again
      controls="side-view"
      items={[
        { id: "files", label: "Files", icon: files, shortcut: "mod+shift+e" },
        { id: "search", label: "Search", icon: search },
        // the badge follows the accessor; 0 hides it
        { id: "git", label: "Source control", icon: gitBranch, badge: props.changes },
        // an action at the far end: never becomes the selected view
        { id: "settings", label: "Settings", icon: settings, position: "end", onSelect: props.openSettings },
      ]}
    />
    {/* the side panel exists only while a view is open */}
    <If when={$view}>
      <aside id="side-view">{$view === "files" ? <FileTree /> : <SearchPanel />}</aside>
    </If>
  </div>;
}
```

## Erişilebilirlik ve klavye

Çubuk, `label` ile adlandırılmış ve `aria-orientation` taşıyan bir `tablist`'tir. Tab sırasında yalnız seçili görünüm
(hiçbiri açık değilse ilki) bulunur. Dikey çubukta ↑ / ↓, yatayda ← / → odağı taşır (sağdan sola yazıda yön
yansır); Home ve End uçlara atlar, odak başa sarar. Etkinleştirme elle yapılır: oklar yalnız odağı taşır, görünümü
Enter ya da Space açar. Her sekmenin kısayolu da içeren bir `aria-label`'ı vardır, rozet de onunla birlikte okunur.

## Sık yapılan hatalar

- `onChange={(id) => $view = id!}` yazmak: "kapalı" anlamına gelen `null` bozuk bir id olur. Sinyali
  `string | null` tut ve `null` için hiçbir şey çizme.
- `shortcut`'ın tuşu bağladığını sanmak: yalnız belgeler. Kısayolu kendin kaydet.
- Bir eylem öğesine `onSelect` verip seçili görünmesini beklemek: `onSelect`'i olan öğe asla `value` olmaz.
- `color="…"` vermek: böyle bir prop yok; ortak prop olan `m:color`'ı kullan.
