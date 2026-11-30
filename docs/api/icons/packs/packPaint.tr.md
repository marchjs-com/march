`packPaint(svg, def)`, her paket ikonunun bitirme adımıdır. `paintIcon`, şekilleri `<svg>`'ye koyduktan hemen sonra bunu
(ikonun `paint` kancası olarak) çağırır ve ikon paketlerinden gelen ikonlara özgü şeyleri uygular: kendi ızgaraları,
kendi çizgi kalınlıkları, sağdan sola metinde yansıtma ve çift-tek dolgular. `packIcon`'un senin için bağladığı bir iç
yapı taşıdır; uygulama kodu çağırmaz.

## Ne zaman kullanılır

- Neredeyse hiç doğrudan değil. Paket tarzı ikon yapmak için **packIcon**; ikon çizmek için `<Icon>` / `svgIcon` /
  `paintIcon`.
- Kendi `IconDef`'ini elle yazıyor ve aynı bitirmeyi istiyorsan: `paint: packPaint` ile `vb` / `sw` / `rtl` / `eo`
  alanlarını kendin ver.

## Nasıl çalışır

İkonun ek alanlarını (`PackIconDef`) okur ve çizilmiş `<svg>`'yi düzenler:

- `vb` varsa: `viewBox` özniteliği o olur (Phosphor `"0 0 256 256"`, Material Symbols `"0 -960 960 960"`).
- `rtl` doğruysa: `m-svg-rtl` sınıfını ekler; stil dosyası bunu yalnızca metin yönü `rtl` iken yatay çevirir.
- `sw` varsa: her şekle `stroke-width` yazar. Şekle yazıldığı için devralınan `--m-icon-stroke`'u yener; `<svg>` başka
  ikonla yeniden boyanınca şekiller değiştirildiğinden birlikte kaybolur.
- `eo` varsa: o sıradaki şekillere `fill-rule="evenodd"` ekler (delikli ikonlar).
- Dolu ikonları (`fill: true`) `paintIcon` kendisi `m-svg-fill` ile halleder.

Eksik alanlar bir şey yapmaz; düz bir ikonda hiçbir etkisi yoktur.

## Parametreler

- `svg` — `paintIcon`'un şekilleri koyduğu `<svg>`.
- `def` — `PackIconDef` olarak okunan ikon.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { packPaint, type PackIconDef } from "march/icons/packs";
import { svgIcon } from "march/icons";

// an icon built by hand with the hook: a 16x16 arrow, 1.5 stroke, mirrored in RTL pages
const back: PackIconDef = {
  name: "back", d: ["M13 8H3", "M7 4 3 8l4 4"],
  vb: "0 0 16 16", sw: 1.5, rtl: true, paint: packPaint,
};

document.body.append(svgIcon(back, "m-svg m-svg-lg", "Geri")); // viewBox "0 0 16 16", stroke-width 1.5
```

## Sık yapılan hatalar

- `paintIcon`'dan sonra kendin çağırmak: kanca zaten çalışır; ikinci çağrı aynı yazmaları tekrarlar.
- `sw`'nin diğer ikonlarda kalmasını beklemek: şekil başına yazılır, bir sonraki ikon temiz başlar.
- `rtl: true` zaten yansıtırken kendi CSS'inle yansıtmak.
