`Breadcrumbs`, kullanıcının nerede olduğunu adım adım bir yol olarak gösterir: `Projeler › hadi › src › app.ts` ya
da `Mağaza › Ayakkabı › Koşu`. Her adım (kırıntı) yolda yukarı dönen bir bağlantı, senin kodunu çalıştıran bir düğme
ya da yanındaki öğelerin küçük bir menüsü olabilir; böylece kullanıcı önce yukarı çıkmadan `app.ts`'den aynı
klasördeki başka bir dosyaya atlayabilir. Yol alanına sığmayınca ortadaki kırıntılar bir "…" menüsüne katlanır; ilk
ve son kırıntı görünür kalır.

## Ne zaman kullanılır

- Kullanıcının yukarı ve yana gezindiği bir hiyerarşide konum (klasörler, kategoriler, iç içe ayarlar):
  **Breadcrumbs**.
- Aynı düzeyde, arasında geçiş yapılan kardeş sayfalar: **Tabs**.
- Uygulamanın ana menüsü: **NavMenu** / **NavSidebar**; Breadcrumbs ona yalnız "buradasın" yolunu ekler.
- Bir işin sıralı aşamalarında ilerleme (sepet › adres › ödeme): **Steps** ya da **Stepper**.

## Nasıl çalışır

Breadcrumbs bir kez çalışır ve `<nav><ol>…</ol></nav>` çizer. `items` dizi ya da erişimci olabilir; değişince liste
yeniden kurulur. Etiketler erişimci olabilir ve yerinde güncellenir.

- **Son** kırıntı bulunulan yerdir: `href` ya da `onSelect`'i olsa bile düz metindir ve `aria-current="page"`
  taşır (üstünde durduğun sayfaya bağlantı işe yaramaz). `siblings`'i varsa yine menü olur.
- Diğer kırıntılardan `href`'i olan o `href` ile hayalet (ghost) bir `Button` çizer (uygulama içinde yönlendiricinin
  `Link`'i, dış adreste düz `<a>`); `onSelect`'i olan onu çağıran hayalet bir düğmedir; ikisi de yoksa düz metindir.
- `siblings`'i olan kırıntı bir `Menu` tetikleyicisidir (küçük aşağı okla, bkz. `caret`). Her kardeş
  `{ id, label, icon?, sub?, href?, onSelect?, current? }` bir menü öğesi olur: `href` onu bağlantı yapar (orta tıkla
  yeni sekmede açılır), `onSelect` eylem; `sub` altına ikinci, daha sönük bir satır ekler; `current: true` yolun şu an
  içinden geçtiği öğeyi işaretler. `siblings` erişimci olabilir ve menü açılınca okunur; böylece tembel yükleyebilirsin.
- Katlama: nav her boyut değiştirdiğinde bir gözlemci kırıntıları ölçer. Sığmazlarsa şu sırayla gizlenirler: önce
  başa en yakın ortadakiler, sonra ortanın kalanı; son kırıntı en uzun, ardından ilki tutulur. Gizlenenler, sırasıyla,
  ilk kırıntının hemen ardındaki "…" menüsünde görünür (bağlantı ya da eylem olarak; oradaki `siblings` gösterilmez).
  `collapse={false}` bunu kapatır, yol bunun yerine kırpılır.
- Uzun bir etiket düzeni itmek yerine `OverflowText` ile kırpılır.

## Prop'lar

- `items` — kökten başlayarak kırıntılar: `{ id, label, icon?, href?, onSelect?, siblings? }`. Dizi ya da erişimci.
  Zorunlu.
- `label` — `<nav>`'ın erişilebilir adı. Varsayılan `"Path"` (çevrilir: "Yol").
- `separator` — kırıntılar arasındaki işaret: ok (varsayılan), kendi ikonun, `"/"` gibi kısa bir metin, `() => node`
  fonksiyonu ya da hiçbir şey için `false`. Varsayılan ok okuma yönünü gösterir (sağdan sola yazıda yansır).
- `collapse` — `true` (varsayılan): dar alanda orta kısım "…" menüsüne katlanır. `false`: katlama yok.
- `ellipsis` — "…" tetikleyicisinin içeriği (metin ya da düğüm). Varsayılan `"…"`.
- `caret` — menü açan kırıntının arkasındaki işaret: aşağı ok (varsayılan), kendi ikonun ya da `false`.
- `labels` — `{ more?, goTo? }`: "…" menüsünün erişilebilir adı (varsayılan "Hidden path parts", Türkçede "Gizli yol
  parçaları") ve bir kardeş menüsünü adlandıran `(name) => string` fonksiyonu (varsayılan "ad: şuraya git").
- `class` — `<nav>`'a eklenen sınıf.

## Olaylar

Kendi olayı yoktur. Kırıntılar kendi `onSelect()`'lerini, kardeşler kendi `onSelect()`'lerini çağırır; bağlantılar
gezinir.

## Örnek

```tsx
import { Breadcrumbs } from "march/ui";
import { folder, fileText } from "march/icons";

function FilePath(props: { file: () => string; open: (path: string) => void; listDir: (dir: string) => string[] }) {
  // siblings is an accessor: the folder is listed only when the menu opens
  const siblings = () => props.listDir("src").map((name) => ({
    id: name, label: name, icon: fileText, current: name === props.file(), onSelect: () => props.open(`src/${name}`),
  }));
  return <Breadcrumbs
    label="File path"
    separator="/"
    items={[
      { id: "root", label: "hadi", icon: folder, onSelect: () => props.open("") },
      { id: "src", label: "src", icon: folder, href: "/files/src" },
      // the last crumb: current place, and a menu of the other files in the folder
      { id: "file", label: () => props.file(), icon: fileText, siblings },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

`label` ile adlandırılan bir `<nav>` bölgesidir ve sıralı bir liste içerir; ekran okuyucu adım sayısını duyurur.
Geçerli kırıntı `aria-current="page"` taşır. Ayraçlar ve menü oku `aria-hidden`'dır. Bağlantı ve düğme kırıntıları
Tab sırasındadır, Enter ile (düğmeler Space ile de) çalışır. Menü kırıntıları ve "…" tetikleyicisi menü düğmesidir:
Enter ya da Space menüyü açar (↓ ilk öğede, ↑ son öğede açar), oklar öğeler arasında gezer, Escape menüyü kapatıp
odağı kırıntıya geri verir. Her menünün erişilebilir bir adı vardır (`labels.more`, `labels.goTo`).

## Sık yapılan hatalar

- Geçerli sayfayı başa koymak: sıra kök → geçerli yerdir; **son** öğe geçerli sayfa sayılır.
- Son kırıntının `href`'inin bağlantı çizmesini beklemek: orada bilerek yok sayılır.
- Her kırıntı için baştan dev bir `siblings` dizisi kurmak: erişimci ver, menü açılınca kurulsun.
- Katlanan bir kırıntının kardeş menüsünü koruduğunu sanmak: "…" menüsünde düz bir bağlantı ya da eylemdir. Dar
  ekranda kardeşe atlama önemliyse o kırıntıyı sona koy ya da `collapse`'ı kapat.
- Ayraçları CSS `content` ile biçimlemek: `separator` kullan (`"/"`, bir ikon ya da `false`).
