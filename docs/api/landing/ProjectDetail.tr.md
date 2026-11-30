`ProjectDetail`, bir portfolyo projesinin sayfasıdır. Yukarıdan aşağıya: geri düğmesi, kategori satırı, büyük başlık ve
özet, kapak, hikâyenin yanında bilgi sütunu (rol, müşteri, yıl, kategori, hizmetler çip olarak, bağlantılar), lightbox'ta
açılan görsel galerisi ve sonraki proje kartı. `ProjectGrid`'in diğer yarısıdır: ikisi de kapağına `project-<id>` adını
verir, böylece paylaşılan öğe geçişi ızgaradaki kartın bu sayfaya büyümesini sağlayabilir.

## Ne zaman kullanılır

- Vaka çalışması sayfası ya da "seçilmiş işler" ayrıntı görünümü: **ProjectDetail**.
- Buraya yönlendiren, süzgeçli genel bakış: **ProjectGrid**.
- Genel makale ya da blog sayfası: **SiteSection** ve kendi içeriğinle kur; ProjectDetail bir `Project` bekler.

## Nasıl çalışır

Bileşen bir kez çalışır ve bir `<article>` döndürür. Bir `ProjectDetails` nesnesi alır: ProjectGrid'deki `Project`
(`id`, `title`, `category?`, `year?`, `summary?`, `cover`, `href?`) artı `role?`, `client?`, `services?` (metin listesi),
`body?` (paragraflar ya da herhangi bir düğüm), `gallery?` ve `links?`. Verisi olmayan parça çizilmez: `body` yoksa
hikâye bloğu, `services` yoksa çipler olmaz.

- **Başlık.** `xl` boyutunda, başa hizalı, `<h1>` olarak çizilen bir `SectionHead`; kategori üst satır, özet alt başlık
  olur.
- **Kapak.** Ana kapak hemen yüklenir (ilk ekrandadır) ve `data-m-shared` taşır; ad `shared` ya da `project-<id>`'dir.
- **Bilgiler.** Var olan rol, müşteri, yıl ve kategorinin anahtar/değer listesi. `facts={false}` kaldırır.
- **Galeri.** Bir görsel (`{ src, alt, … }`) lightbox'ta açan bir düğme olur; hazır düğüm olduğu gibi konur.
- **Sonraki proje.** Sonda bir bağlantı kartı. `next.onOpen` varsa tıklama `onOpen(proje, kapakÖğesi)` çağırır ve
  gezinmeyi iptal eder (geçişini orada başlat); yoksa kart projenin `href`'ine ya da `#id`'ye giden düz bağlantıdır.
- **Giriş.** Başlık ve hikâye Reveal ile girer; `reveal={false}` kaldırır.

## Prop'lar

- `project` — `ProjectDetails` nesnesi. Verilmezse bileşen hata vermek yerine boş sayfa çizer.
- `onBack` — bir işlev; varsa oklu, ghost "All projects" düğmesi gösterilir.
- `next` — `{ project, onOpen? }`.
- `shared` — kapağın paylaşılan öğe adı (varsayılan `project-<id>`).
- `eyebrow` — `false` başlığın üstündeki kategori satırını gizler.
- `facts` — `false` bilgi listesini gizler.
- `backIcon` — bir ikon ya da hiç için `false`. `nextIcon` — sonraki başlıktan sonraki ikon ya da düğüm, veya `false`.
- `reveal` — Reveal seçenekleri ya da `false`.
- `labels` — `back`, `next`, `role`, `client`, `year`, `category`, `services` (çip listesinin erişilebilir adı),
  `openImage(n)` (galeri görselinin erişilebilir adı); her birinin çevrilmiş varsayılanı vardır.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { ProjectDetail } from "march/landing";

const orbit = {
  id: "orbit", title: "Orbit", category: "App", year: 2025,
  summary: "A habit tracker that people open every morning.",
  cover: { src: "/work/orbit.jpg", alt: "Orbit on a phone", width: 1600, height: 900 },
  role: "Design and build", client: "Orbit Labs", services: ["Branding", "iOS", "Web"],
  body: [<p>We started from one question: what is the smallest daily habit?</p>, <p>The result shipped in 12 weeks.</p>],
  gallery: [{ src: "/work/orbit-2.jpg", alt: "Streak screen", width: 1200, height: 800 }],
  links: [{ label: "Visit site", href: "https://orbit.example" }],
};

function OrbitPage(props: { onBack: () => void }) {
  return <ProjectDetail project={orbit} onBack={props.onBack}
    next={{ project: { id: "luma", title: "Luma", cover: <div class="luma-art" /> }, onOpen: (p, cover) => console.log("open", p.id, cover) }} />;
}
```

## Erişilebilirlik ve klavye

Başlık sayfanın `<h1>`'idir; sayfa başına tek ProjectDetail kullan. Hizmetler etiketli bir listedir; her galeri görseli
"Open image n" adlı (`labels.openImage`) ve lightbox'ı açan bir `<button>`'dır; sonraki kart ve bağlantılar Tab ile
erişilen sıradan bağlantılardır.

## Sık yapılan hatalar

- Zaten bir `<h1>` bulunan sayfada `ProjectDetail` kullanmak: iki tane olur.
- Izgaradaki kartla farklı `shared` adı ya da `id`: geçişin bağlanacak bir şeyi kalmaz; `project-<id>` kalsın.
- `body`'yi tek uzun metin vermek: paragraflar için `<p>` düğümleri dizisi ver.
- `onBack`'i unutmak: verilmezse bileşenin içinde geri dönüş yolu olmaz.
