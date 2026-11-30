`packIcon(name, shapes, options?)`, ikon paketlerinin kullandığı biçimde bir ikon üretir. `defineIcon` gibidir, ek
özelliklerle: ikonun kendi ızgarası (viewBox), kendi çizgi kalınlığı, sağdan sola yansıtma bayrağı ve çift-tek (even-odd)
dolgulu şekilleri olabilir; bunları uygulayan `packPaint` kancasını da bağlar. `march icons add <paket>`'in ürettiği
dosyalar bununla kurulur. Dışarıdan bir ikon setini ya da 24'e 24'lük ızgarada olmayan tek bir SVG'yi March ikonuna
çevirirken gerekir.

## Ne zaman kullanılır

- `registerIconPack` ile kaydedeceğin kendi paketini (şirket seti) yazarken.
- Başka bir ızgaradaki (256'ya 256'lık Phosphor şekli) ya da sağdan sola metinde yansıması gereken (geri oku) tek bir ikon.
- 24'e 24'lük ızgarada düz bir ikon: **defineIcon** daha basittir.
- Yalnızca ikon kullanan uygulama kodu bunu çağırmaz; paket dosyaları çağırır.

## Nasıl çalışır

Donmuş bir `PackIconDef` döndürür: verdiğin seçenekler, ayrıca `name`, `d` (şekillerin donmuş kopyası) ve
`paint: packPaint`. Şekiller `defineIcon` ile aynı üç biçimi kullanır (yol verisi, `"o:cx,cy,r"`, `"b:x,y,w,h,rx"`).
`paintIcon` / `<Icon>` ikonu çizerken `packPaint`, şekillerden sonra çalışır ve aşağıdaki seçenekleri uygular. Çağrı
saftır; kullanılmayan paket ikonları paketten atılır.

## Parametreler

- `name` — ikonun setteki adı (`"arrow-left"`).
- `d` — şekiller.
- `more` — isteğe bağlı, şunlardan herhangi biri:
  - `vb` — çizimin viewBox'ı, örn. `"0 0 256 256"`; varsayılan `"0 0 24 24"`.
  - `sw` — her şekle yazılan çizgi kalınlığı; temanın `--m-icon-stroke`'unun önüne geçer.
  - `fill` — `true`: yazı rengiyle dolu çizilir, çizgi yok (`m-svg-fill`).
  - `rtl` — `true`: sayfa sağdan sola olunca yatay yansıtılır (`m-svg-rtl`); oklar, geri / ileri, geri al / yinele için.
  - `eo` — çift-tek kuralıyla doldurulacak şekillerin sıra numaraları (delikli ikonlar için).

## Dönüş değeri

Donmuş bir `PackIconDef` (ek alanları olan bir `IconDef`).

## Örnek

```tsx
import { packIcon, registerIconPack } from "march/icons/packs";
import { Icon } from "march/icons/packs";

// a tiny company set drawn on a 32x32 grid
const arrowBack = packIcon("arrow-back", ["M26 16H6", "M14 8 6 16l8 8"], { vb: "0 0 32 32", sw: 2.5, rtl: true });
const badge = packIcon("badge", ["M16 3l3.5 7 7.5 1-5.5 5.3 1.4 7.7L16 20.5 9.1 24l1.4-7.7L5 11l7.5-1z"], { vb: "0 0 32 32", fill: true });

const ICONS = { "arrow-back": arrowBack, badge };

registerIconPack({
  id: "acme", name: "Acme ikonları", license: "MIT", mode: "stroke",
  resolve: (n) => ICONS[n as keyof typeof ICONS],
});

const demo = () => <Icon name="acme:arrow-back" size="lg" label="Geri" />;
```

## Sık yapılan hatalar

- `defineIcon` kullanıp `vb` ya da `rtl` beklemek: yalnızca `fill`'i tanır.
- Yön belirten ikonlarda `rtl`'yi unutmak: Arapça ya da İbranice sayfalarda ters yöne bakarlar.
- Dolu ikonda `sw` vermek: dolu ikonun çizgisi yoktur, bir etkisi olmaz.
