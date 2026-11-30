`ThreadNav`, ekranın kenarı boyunca bir iplik olarak çizilen bir uygulama menüsüdür; üç düzeyli yapısı olan siteler ve
uygulamalar için: bölümler › kategoriler › sayfalar (bir belge sitesi, bir bileşen galerisi, geniş bir ayarlar alanı).
Her bölüm iplikteki bir boncuktur. Bir boncuğa basmak yanında bir kapsül açar: bir arama kutusu ve bölümün
kategorileri; açık kategorinin sayfaları ondan ikinci, daha ince bir iplikle sarkar. Renkli bir damla bulunduğun yerin
boncuğunda durur ve yer değiştirince yeni yere akar. Kapsül kapalıyken küçük bir kapsül bulunduğun yerin yolunu
gösterir (bölüm › kategori › sayfa); oradaki bir boncuğa basmak kapsülü o düzeyde yeniden açar.

## Ne zaman kullanılır

- Gerekene kadar yolda durmaması gereken, etkileyici görünümlü üç düzeyli bir hiyerarşi: **ThreadNav**.
- Grupları, sabitlenenleri, son açılanları ve süzgeci olan geleneksel bir kenar çubuğu: **NavMenu** / **NavSidebar**.
- Tek bir uzun sayfanın bölümleri için kaydırmayı izleyen noktalar: **SectionTimeline** (aynı büyüteç).
- Yalnız "buradasın" yolu: **Breadcrumbs**.

## Nasıl çalışır

ThreadNav bir kez çalışır ve rayı (iplik SVG'si, damla ve boncuklarla bir `<nav>`), açıkken kapsülü, kapalıyken yol
kapsülünü taşıyan bir sarmalayıcı çizer. `fixed` ile `document.body`'ye bir `Portal` ile taşınır ve ekranın başlangıç
kenarına yerleşir.

- **Veri.** `items` ağaçtır: `{ id, label, desc?, count?, color?, href?, children? }`. Üst düzey öğeler bölümlerdir
  (boncuklar), onların `children`'ı kategoriler (kapsül satırları), onlarınki sayfalardır. `color` (bir renk
  belirteci) bölümün rengidir: boncuğu, damla ve kapsülü onu alır. `count` kategorinin yanında görünür. `desc`, bir
  satırın üstüne gelinince ya da odaklanınca kapsülün altında belirir.
- **Bulunduğun yer.** `value` bir sayfanın, kategorinin ya da bölümün id'sidir; `threadPath(items, value)` boncuğu,
  kategoriyi ve sayfayı işaretleyen yolu bulur.
- **Seçme.** Alt öğeleri olan bir boncuk kapsülünü açar (yeniden basmak kapatır); alt öğesi olmayan boncuk doğrudan
  seçilir. Sayfaları olan bir kategori sayfalarını açar ya da kapatır; sayfasız olan seçilir. Seçmek
  `onNavigate(item, path)`'i çağırır (`path` bölümden öğeye uzanır) ve kapsülü kapatır (`closeOnNavigate`, varsayılan
  true). ThreadNav gezinmez: `onNavigate` içinde yönlendiriciyi sen çağırırsın.
- **Bağlantılar.** `href`'li satırlar `<a href>` olarak çizilir. Ctrl / Cmd / Shift / Alt ile tık ya da orta tık yeni
  sekmede açar (tarayıcının kendi davranışı), ama normal bir tıklama bağlantıyı izlemek yerine yakalanır ve `onNavigate`
  ile bildirilir.
- **Arama.** Yazdıkça kategoriler ve sayfalar etiket ve açıklamaya göre süzülür; büyük/küçük harf ve aksan yok sayılır;
  eşleşen kategoriler eşleşen sayfalarını göstermek için açılır.
- **Hareket.** Boncuklar imlecin ya da odaktaki boncuğun yakınında bir dock gibi büyür, iplik sönümlü bir yayla imlece
  doğru eğilir (`bend`), damla akarken uzar. Azaltılmış harekette iplik düz kalır, damla uzamaz.
- **Kapanma.** Escape, kapsül başlığındaki × ya da bileşenin dışında herhangi bir yere basmak kapsülü kapatır.

## Prop'lar

- `items` — bölüm › kategori › sayfa ağacı (dizi ya da erişimci). Zorunlu.
- `value` — bulunduğun yerin id'si (değer ya da erişimci).
- `onNavigate` — `(item, path) => void`; bir sayfa (ya da alt öğesi olmayan bir öğe) seçildi.
- `fixed` — ekranın başlangıç kenarına sabitler. Varsayılan `false` (yerini doldurur).
- `magnify` — `false` dock büyütecini kapatır. Varsayılan `true`.
- `reach` — büyütecin erimi, px. Varsayılan `120`.
- `grow` — tam büyümüş boncuğun aldığı ek yer, px. Varsayılan `22`.
- `bend` — `false` ipliği düz tutar. Varsayılan `true`.
- `search` — `false` arama kutusunu kaldırır. Varsayılan `true`.
- `crumbs` — `false` kapalıyken görünen yol kapsülünü kaldırır. Varsayılan `true`.
- `closeOnNavigate` — `false` seçimden sonra kapsülü açık tutar. Varsayılan `true`.
- `labels` — `{ group?, search?, close?, empty?, here? }`: rayın adı ("Gezinme"), aramanın yer tutucusu ve adı ("Ara"),
  kapatma düğmesinin adı ("Kapat"), boş sonuç ("Eşleşen yok") ve yol kapsülünün adı ("Buradasın"); varsayılanlar çevrilir.
- `class` — sarmalayıcıya eklenen sınıf. CSS belirteçleri `--m-thn-step` (boncuk başına yer) ve `--m-thn-rail` (ray
  genişliği).

## Örnek

```tsx
import { ThreadNav, type ThreadNavItem } from "march/ui";
import { navigate, path } from "march/router";

const sections: ThreadNavItem[] = [
  { id: "ui", label: "Components", color: "brand-blue", children: [
    { id: "ui/forms", label: "Forms", count: 2, children: [
      { id: "ui/forms/input", label: "Input", href: "/ui/forms/input", desc: "Text, number and email fields" },
      { id: "ui/forms/select", label: "Select", href: "/ui/forms/select" },
    ] },
  ] },
  { id: "guide", label: "Guide", color: "brand-green", href: "/guide" },   // no children: chosen directly
];

function DocsNav() {
  // the id of the current page comes from the address
  const here = () => path().slice(1);
  return <ThreadNav fixed items={sections} value={here}
    onNavigate={(item) => { if (item.href) void navigate(item.href); }} />;
}
```

## Erişilebilirlik ve klavye

Ray, her biri bölümüyle adlandırılmış boncuk düğmelerinden oluşan bir `nav`'dır ("Gezinme"); bulunduğun yerin boncuğu
`aria-current="location"` taşır ve Tab sırasındaki tek duraktır (`value` ağacın dışındaysa ilk boncuk). Kapsülü olan
boncuk `aria-expanded` ve `aria-haspopup="dialog"` taşır. Rayda ↑ / ↓ gezer, Home / End atlar, → / Enter / Space
kapsülü açar ve odağı içine taşır. Kapsülde (`role="dialog"`, bölümün adıyla) ↑ / ↓ / Home / End satırlar arasında
gezer, → bir kategoriyi açar, ← geri gider (sayfadan kategorisine, açık kategori kapanır, değilse raya döner), Escape
kapatır ve odağı boncuğa geri verir. Sayfaları olan kategoriler `aria-expanded`, geçerli sayfa `aria-current="page"`
taşır. Satır açıklamaları nazik bir canlı bölgeyle duyurulur.

## Sık yapılan hatalar

- ThreadNav'ın sayfayı değiştirmesini beklemek: yalnız `onNavigate`'i çağırır; gezinmeyi sen yaparsın.
- Ağaçta id'leri tekrar kullanmak: `threadPath` ilk eşleşmeyi döndürür, bu yüzden id'ler tüm ağaçta benzersiz olmalı
  (`"ui/forms/input"` gibi yollar iyi çalışır).
- `items`'a dört ya da daha çok düzey koymak: yalnız bölümler, kategoriler ve sayfalar çizilir; daha derindekiler yok
  sayılır.
- Kapsülün modal bir pencere gibi odağı içinde tutmasını beklemek: modal değildir; Tab dışarı çıkabilir, dışarıya
  basmak onu kapatır.
