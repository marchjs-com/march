`Carousel`, yana kayan ve her zaman bir slaytı başlangıç kenarına hizalayarak duran bir slayt sırası gösterir: ürün
fotoğrafları, özellik kartları, kullanıcı yorumları, "yenilikler" şeridi. Geniş ekranda bir ile dört slayt sığar;
telefonda bir slayt ve bir sonrakinin kenarı görünür, böylece devamı olduğu anlaşılır. Yanlarda yuvarlak önceki /
sonraki düğmeleri durur ve uçlarda solar; altta bir nokta sırası nerede olduğunu gösterir ve bir konuma atlar.
Kaydırmanın kendisi tarayıcının yerel scroll snap'idir; dokunmatik kaydırma, izleme dörtgeni ve atalet platformdaki
gibi hissettirir.

## Ne zaman kullanılır

- Aynı ağırlıkta, hepsinin aynı anda görünmesi gerekmeyen birkaç öğe: **Carousel**.
- Kullanıcının karşılaştırması ya da kaçırmaması gereken içerik (fiyatlar, bir formun adımları): hepsini bir ızgara ya
  da listede göster. Gizli slaytlara pek bakılmaz.
- Kendi sayfalayıcın ya da hikâye görüntüleyicin için yalnız konum göstergesi: **PageDots**.
- Tıklanınca görüntüleyici açan fotoğraf ızgarası: `openMedia` ile **MediaGrid**.

## Nasıl çalışır

`Carousel` bir kez çalışır ve içinde kaydırılabilir bir iz (`.m-carousel-track`), iki düğme (IconButton,
`variant="raised"`, `shape="round"`) ve bir PageDots sırası bulunan bir `<section>` döndürür. Alt öğeler slayt olur;
düz metin ya da sayı alt öğe basit, ortalanmış bir slayt kutusuna (`.m-carousel-text`) sarılır, iç içe diziler
düzleştirilir.

- Geçerli konum izin kaydırma uzaklığından ve ilk slaytın genişliğinden türetilir; iz kaydırmayla, tekerlekle,
  tuşla ya da düğmeyle hareket etmiş olsun, doğru çıkar. Her `scroll` olayında güncellenir.
- Konum sayısı `slayt − perView + 1`'dir. Önceki düğmesi 0. konumda, sonraki düğmesi son konumda devre dışı kalır (ve
  solar); her konum için bir nokta vardır.
- Bir MutationObserver izi izler: sonradan eklenen ya da kaldırılan slaytlar (içerideki bir `<For>`) sayıyı
  günceller. Atlıkarıncanın sahibi temizlenince bağlantısı kesilir.
- Düğmeler ve noktalar slayta `scrollTo` ile gider; `smooth={false}` değilse yumuşak kayar. Konumlar ilk slayttan
  ölçüldüğü için sağdan sola sayfalar da çalışır; oklar orada ters döner.
- `swipe={true}` fareyle sürüklemeyi ekler: 40 px'ten uzun sürükleme bir slayt ilerletir, daha kısası en yakına
  oturur, sürüklemeyi bitiren tıklama slayta ulaşmaz. `swipe={false}` elle kaydırmayı kapatır; o zaman izi ← / → ile
  bileşenin kendisi hareket ettirir.

## Prop'lar

- `children` — slaytlar: düğümler ya da metin / sayılar (her biri düz bir slayt kutusu olur).
- `perView` — geniş ekranda görünen slayt sayısı: `1` (varsayılan), `2`, `3` ya da `4`. 640 px'in altında hep
  yaklaşık birdir.
- `label` — atlıkarıncanın erişilebilir adı. Varsayılan "Carousel" (çevrilir). Sinyal alabilir.
- `labels` — `{ previous, next, slide }`: düğmelerin ve her noktanın adları; `slide(n)` 1'den başlayan bir sayı
  alır. Varsayılanlar "Previous", "Next", "Slide n" (çevrilir).
- `arrows` — `false` önceki / sonraki düğmelerini gizler. Varsayılan `true`.
- `prevIcon` / `nextIcon` — her düğmenin glifi ya da düğümü. Varsayılan oklar.
- `dots` — `true` (varsayılan), `false` ya da her noktaya kendi içeriğini çizen `(index, active) => content`
  (`index` 0'dan başlar, `active` bir erişimcidir).
- `smooth` — `false` düğmelerin ve noktaların yumuşak kaydırmak yerine atlamasını sağlar. Varsayılan `true`.
- `swipe` — `"touch"` (varsayılan: parmakla, sayfa kayar gibi), `true` (fare de sürükler) ya da `false` (yalnız
  düğmeler, noktalar ve ok tuşları hareket ettirir).
- `class` — `<section>`'a eklenen sınıflar. Rengi ortak prop `m:color` ile verilir.

## Örnek

```tsx
import { Carousel, Card, Picture } from "march/ui";
import { For } from "march";

function Gallery(props: { photos: { id: string; src: string; alt: string; title: string }[] }) {
  return <Carousel perView={3} label="Recent work" swipe={true}
    labels={{ previous: "Earlier", next: "Later", slide: (n) => `Photo ${n}` }}>
    <For each={props.photos} key="id">{(p) =>
      <Card>
        <Picture src={p().src} alt={p().alt} width={640} height={400} fit="cover" />
        <h3>{p().title}</h3>
      </Card>}
    </For>
  </Carousel>;
}

// numbered dots, no arrows, jumps instead of smooth scrolling
const Steps = () => <Carousel dots={(i) => i + 1} arrows={false} smooth={false}>{["Plan", "Build", "Ship"]}</Carousel>;
```

## Erişilebilirlik ve klavye

Kök, `aria-roledescription="carousel"` ve `aria-label` taşıyan bir `<section>`'dır. İz odaklanabilir
(`tabindex="0"`), böylece ← / → klavyeyle kaydırır. Önceki / sonraki düğmeleri adı olan düğmelerdir, uçlarda devre
dışıdır; noktalar adı olan düğmelerdir, etkin olanda `aria-current` vardır ve aralarındaki ok tuşlarını, Home / End'i
PageDots karşılar. Hiçbir şey kendiliğinden ilerlemez, durdurulacak bir hareket yoktur.

## Sık yapılan hatalar

- Her slayta farklı genişlik vermek: konum ilk slaytın genişliğinden hesaplanır; slaytları eşit tut.
- Slaytlar arası boşluğu CSS'te değiştirmek: konum hesabı stil dosyasındaki 1rem boşluğu varsayar.
- Telefonda `perView={3}` beklemek: dar ekran her zaman bir slayt ve bir kenar gösterir.
- Önemli bağlantıları hiç görünmeyebilecek slaytlara koymak ya da birkaç atlıkarıncalı sayfada `label`'ı varsayılan
  bırakmak: her birine ad ver.
