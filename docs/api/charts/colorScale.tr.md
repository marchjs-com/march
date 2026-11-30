`colorScale`, bir sayıyı CSS rengine çevirir. Renk geçişini (sıralı, ıraksak ya da kendi iki üç renginiz) ve verinin aralığını bir
kez tanımlarsınız, size `değer => renk` fonksiyonu döner. Isı haritaları, treemap'ler, koroplet haritalar ve takvimler
hücreleri değere göre boyamak için kullanır.

Renkleri tarayıcı `color-mix(in oklab, …)` ile karıştırır; geçiş tema ve açık/koyu kiple kendiliğinden uyum sağlar. Sonuç,
`fill` ya da `background` için bir CSS string'idir; sıkı CSP altında güvenli kalması için style nesnesiyle verilmesi hedeflenir.

## Ne zaman kullanılır

- İşaretleri değere göre boyamak: hücreler, bölgeler, kutucuklar.
- Kendi renkleri olan sabit kategoriler: bunun yerine kategorik belirteçleri (`--m-cat-1`…) kullanın.

## Nasıl çalışır

`scale` geçişi seçer:

- `"sequential"` (varsayılan, `null` / `undefined` için de): `lo`'da vurgunun soluk bir tonundan (`--m-chart-lo`, yoksa yüzey
  üzerinde `--m-chart-hi`'nin %10'u), `hi`'da vurgu rengine (`--m-chart-hi`, yoksa `--m-accent`, o da yoksa `--m-primary`).
- `"diverging"`: orta noktanın altında `--m-chart-neg` (yoksa `--m-danger`), orta noktada nötr `--m-chart-mid`, üstünde
  vurgu. Orta nokta `mid`'dir; verilmezse `lo` ile `hi`'ın ortası. Bir merkeze göre anlam taşıyan değerler (değişim, korelasyon)
  için kullanın.
- `[from, to]`: iki renkli geçiş. `[neg, mid, pos]`: üç renkli ıraksak geçiş. Her renk bir CSS rengi (`"#fff"`, `"white"`),
  özel özellik (`"--my-color"`) ya da tema belirteci adı (`"success"`, `"brand-blue"`; CSS renk adı olmayan tek kelime
  `var(--m-<ad>)` olur) olabilir.

Dönen fonksiyon `lo…hi` aralığını geçişe eşler ve dışına çıkanları uca sabitler. `null`, `undefined` ya da sonlu olmayan değer
`var(--m-chart-none, transparent)` verir.

## Parametreler

- `scale` — geçiş, yukarıya bakın.
- `lo`, `hi` — veri aralığı.
- `mid` — ıraksak orta nokta (varsayılan ortası).

## Dönüş değeri

`(v: number | null | undefined) => string`.

## Örnek

```tsx
import { colorScale } from "march/charts";

const temps = [-8, -2, 3, 11, 19, 27];
const color = colorScale(["brand-blue", "white", "brand-orange"], -10, 30, 0); // cold, zero, hot

export const Strip = () => (
  <svg viewBox="0 0 240 40">
    {temps.map((t, i) => (
      <rect x={i * 40} width="40" height="40" style={{ fill: color(t) }} />
    ))}
  </svg>
);
```

## Sık yapılan hatalar

- CSP'si sıkı bir uygulamada `fill={color(v)}` ile öznitelik olarak vermek: `style` içinden verin.
- `lo…hi` dışındaki değerlerin dönmesini ya da hata vermesini beklemek: uç renkte kalırlar.
- Ters geçiş için `lo` ve `hi`'ı değiştirmek: renkleri ters sırada verin.
