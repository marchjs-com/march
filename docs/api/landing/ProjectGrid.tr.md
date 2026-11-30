`ProjectGrid`, bir portfolyo ya da ajans sitesinin "işler" bölümüdür: kapak kartlarından (görsel, başlık, kategori, yıl,
kısa özet) oluşan bir ızgara ve kategorilerden üretilen süzgeç çipleri. Bir çipi seçince artık uymayan kartlar solar,
kalanlar yeni yerlerine kayar; bir kartı açınca kapağı ya senin koduna verilir (`ProjectDetail` sayfasına paylaşılan
öğe geçişi başlatmak için) ya da görsel lightbox'ta gösterilir.

## Ne zaman kullanılır

- Ziyaretçinin süzüp açabileceği vaka çalışmaları, ürünler ya da fotoğraflar: **ProjectGrid**.
- Kartın açıldığı tek proje sayfası: **ProjectDetail**.
- Başlıksız, süzgeçsiz düz görsel galerisi: `Picture` düğümleri ızgarası ve `openMedia`.
- Müşteri yorumları ya da logolar: **Testimonials**, **LogoCloud**.

## Nasıl çalışır

Bileşen bir kez çalışır. Her proje için bir `<article>` kart kurar, farklı `category` değerlerini okur ve iki ya da daha
fazla varsa bir "All" çipi artı kategori başına bir çip çizer.

- **Süzme.** Çip seçmek geçerli kategoriyi belirler. Uymayan kartlar `hidden` olur. Hareket açıkken (varsayılan) giden
  kartlar önce 180 ms solup küçülür, ardından kalanlar yeni konumlarına kayar (FLIP) ve diğerleri yer değiştirir. Solma
  sırasında yapılan ikinci seçim geçerli olur. Azaltılmış harekette ya da `motion={false}` ile kartlar anında değişir.
- **Kapaklar.** `cover` bir `ProjectCover` (`{ src, alt, width, height }`: boyut ayrılır, sayfa zıplamaz, görsel tembel
  yüklenir) ya da herhangi bir düğüm (illüstrasyon) olabilir. Her kapak `data-m-shared="project-<id>"` taşır; bu,
  `ProjectDetail`'in kendi kapağı için kullandığı addır, böylece paylaşılan öğe geçişi ikisini birbirine bağlar.
- **Açma.** `onOpen` varsa başlık bağlantısına tıklamak `onOpen(proje, kapakÖğesi)` çağırır ve varsayılan gezinmeyi
  iptal eder. Yoksa görsel kapağı olan ve `href`'i **olmayan** proje görseli lightbox'ta açar (`lightbox={false}` bunu
  kapatır). `href`'i olan proje sıradan bir bağlantıdır.
- Kartlar Reveal ile girer (yükselir, art arda).

## Prop'lar

- `projects` — `{ id, title, category?, year?, summary?, cover, href? }` dizisi. `id` benzersiz olmalı: paylaşılan
  öğe adını ve yedek `#id` bağlantısını belirler.
- `filters` — `false` çipleri gizler (varsayılan: iki ya da daha fazla kategori varsa gösterilir).
- `cols` — geniş ekranda `2` ya da `3` sütun (varsayılan 3); dar ekranlar azaltır.
- `onOpen` — `(project, cover) => void`.
- `lightbox` — varsayılan `true`; yalnız `onOpen` yokken kullanılır.
- `allLabel` — "All" çipinin metni (metin ya da erişimci; varsayılan "All", çevrilir).
- `filtersLabel` — çip grubunun erişilebilir adı (varsayılan "Filter projects").
- `arrow` — kapağın köşesindeki, üzerine gelince görünen ok rozeti: `true` (varsayılan), `false` ya da
  `(project) => node`.
- `motion` — `false` kartları animasyonsuz değiştirir.
- `reveal` — Reveal seçenekleri ya da girişsiz için `false`.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { ProjectGrid, ProjectDetail, SiteSection } from "march/landing";
import { sharedTransition } from "march/motion";

const work = [
  { id: "orbit", title: "Orbit", category: "App", year: 2025, summary: "A habit tracker.",
    cover: { src: "/work/orbit.jpg", alt: "Orbit on a phone", width: 1200, height: 800 } },
  { id: "luma", title: "Luma", category: "Brand", year: 2024,
    cover: { src: "/work/luma.jpg", alt: "Luma logo wall", width: 1200, height: 800 } },
];

function Work() {
  let $open: (typeof work)[number] | null = null;
  return <SiteSection id="work" title="Selected work">
    <If when={() => !$open} fallback={<ProjectDetail project={$open!} onBack={() => { $open = null; }} />}>
      {/* the cover grows into the detail page: both use the name project-<id> */}
      <ProjectGrid projects={work} onOpen={(p, cover) => sharedTransition(`project-${p.id}`, cover, () => { $open = p; })} />
    </If>
  </SiteSection>;
}
```

## Erişilebilirlik ve klavye

Her başlık, bir `<h3>` içindeki gerçek bir bağlantıdır (`<a>`); Tab her karta ulaşır, Enter açar. Çipler etiketli bir
grup oluşturur ve seçili durum taşır. Izgara `aria-live="polite"` olduğundan süzgeç değişimi duyurulur. Kapak görseli
`ProjectCover`'daki `alt` metnini kullanır.

## Sık yapılan hatalar

- Kapakta `width` / `height` vermemek: görseller yüklenirken yerleşim zıplar.
- Projeye `href` verip lightbox beklemek: `href`, kartı sıradan bir bağlantı yapar.
- Yinelenen `id` değerleri: paylaşılan öğe adları çakışır ve yanlış kapak canlanır.
- Kategorileri tutarsız yazmak ("Web", "web"): her yazım ayrı bir çiptir.
