`defineMeta(meta)` bir bileşenin katalog kaydını tanımlar: adı, kararlılığı, kategorisi, tek satırlık özeti ve hangi
başka bileşenlerden kurulduğu. March'taki her bileşen klasörünün (`src/components/<kategori>/<ad>/`) varsayılan dışa
aktarımı `defineMeta({ … })` olan bir `meta.ts` dosyası vardır. Fonksiyonun kendisi çalışma anında hiçbir şey yapmaz
(aldığını döndürür); kaydın TypeScript tarafından `ComponentMeta`'ya göre denetlenmesi ve her `meta.ts`'in aynı
görünmesi için vardır.

Bu, **bileşen yazarları** (March'ın kendisi ve `march` ile kurulan bileşen kütüphaneleri) için bir yapı taşıdır,
uygulama kodu için değil: bir uygulamanın onu çağırması hiç gerekmez ve kayıt bileşen çizilirken kullanılmaz.

## Kim okur

- `tools/gen-registry.js` barrel dosyalarını (`march/ui`, `march/<kategori>`), `docs/components.md` kataloğunu ve
  `AI_INSTRUCTIONS.md` içindeki bileşen listesini üretmek için her `meta.ts`'i içe aktarır. `category` klasörle
  uyuşmazsa ya da `composedOf` içindeki bir ad kayıtlı bir bileşen değilse hata verir.
- `march check component <ad>` klasörü denetler: `status` geçerli mi, `category` uyuyor mu, `composedOf`'ta adı geçen
  her bileşen gerçekten içe aktarılıp kullanılıyor mu (kopya değil, yeniden kullanım).
- `tools/cdn-data.mjs` kaydı, sitenin bileşen sayfalarının okuduğu `data/components.json` içinde yayımlar.

## Parametreler

`meta` — bir `ComponentMeta` nesnesi:

- `name` (zorunlu) — dışa aktarılan bileşen adı, `"ClampText"`.
- `status` (zorunlu) — `"stable"`, `"experimental"` ya da `"deprecated"`.
- `since` (zorunlu) — ilk göründüğü sürüm, `"0.1.0"`.
- `summary` (zorunlu) — kataloglar için tek satır: ne olduğu ve ne işe yaradığı.
- `category` (zorunlu) — `src/components/categories.ts` içindeki kimliklerden biri (`"typography"`, `"forms"`,
  `"motion"` …); bileşenin bulunduğu klasörle aynı olmalıdır.
- `composedOf` (zorunlu) — kurulduğu March bileşenleri, `["Button"]` ya da `[]`. `composite` kategorisindeki bir bileşen
  en az birini adlandırmalıdır.
- `behaviors` — kullandığı davranışlar ve ortak motorlar (`"ResizeObserver"`, `"drag"`, `"positioning"`); bilgi
  amaçlıdır.
- `hubs` — ortak motor etiketleri; bilgi amaçlıdır, derleme araçları okumaz.
- `frozen` — kodunun dondurulduğu tarih (`docs/freeze.md`): dosyaları `docs/freeze.json`'a kaydedilir ve ancak donma
  kaldırıldıktan sonra değişebilir.
- `entry` — ağır bir özellik için kendi paket girişi (`"march/flow"`): `march/ui` barrel'ının dışında kalır.
- `barrel` — `false` büyük bir bileşeni barrel'ların dışında tutar; `march/components/<klasör>`'den içe aktarılır.
- `root` — kök öğenin sınıfı, klasörün stil dosyasının biçimlediği ilk sınıf değilse.
- `replacedBy` — kullanımdan kalkan bir bileşen için yerine ne kullanılacağı.

## Dönüş değeri

`ComponentMeta` türünde aynı nesne.

## Örnek

```ts
// src/components/typography/clamp-text/meta.ts
import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ClampText",
  status: "experimental",
  since: "0.1.0",
  summary: "Text folded to N lines with a \"more\" / \"less\" switch shown only when it does not fit.",
  category: "typography",
  composedOf: ["Button"],
  behaviors: ["ResizeObserver"],
  hubs: [],
});
```

March'ın kendi kaynağında yukarıdaki gibi `src/components/meta.ts`'ten göreli içe aktarılır; deponun dışındaki bir
kütüphane `march/ui`'den alır.

## Sık yapılan hatalar

- İçe aktarmak yerine kopyaladığın bir bileşeni `composedOf`'a yazmak: `march check component` bilerek hata verir.
  Parçayı `h(Button, …)` ile çiz.
- `summary`'ye uzun bir açıklama yazmak: tek bir katalog satırıdır; uzun metin klasörün `docs.md` dosyasına aittir.
- Klasörü başka bir kategoriye taşıyıp `category`'yi değiştirmemek: kayıt üretimi hata verir.
