`EASING_PRESETS`, March'ın hareket motorunun kaydettiği adlı cubic-bezier eğrilerinin salt okunur listesidir;
`{ name, value: [x1, y1, x2, y2] }` nesnelerinden oluşur. **EasingCurveEditor** bunları varsayılan olarak hazır eğri
düğmeleri olarak gösterir; `parseBezier` de adlarını tanır. Kendi eğri seçicini kurarken, bir motor eğrisinin
sayılarına ihtiyaç duyduğunda ya da kendi hazır eğri listene temel olarak kullan.

## İçindekiler

| ad | değer | karakter |
|---|---|---|
| `linear` | `[0, 0, 1, 1]` | sabit hız |
| `ease` | `[0.25, 0.1, 0.25, 1]` | CSS varsayılanı |
| `in` | `[0.32, 0, 0.67, 0]` | yavaş başlar, hızlı biter (çıkan öğeler) |
| `out` | `[0.33, 1, 0.68, 1]` | hızlı başlar, yerine oturur (gelen öğeler; motorun varsayılanı) |
| `in-out` | `[0.65, 0, 0.35, 1]` | iki ucu yavaş (iki yer arasında taşınma) |
| `expo` | `[0.16, 1, 0.3, 1]` | çok hızlı başlangıç, uzun ve yumuşak iniş |
| `easeOutQuart` | `[0.25, 1, 0.5, 1]` | `out` ile `expo` arası |
| `back` | `[0.34, 1.56, 0.64, 1]` | sonu geçip geri döner (oyunbaz açılışlar) |

Her öğe bir `EasingPreset`'tir: `name` (motordaki ad; `animate()` içinde `easing: "out"` diye kullanılır), isteğe
bağlı `label` (hazır eğri düğmesinde ad yerine gösterilir; yerleşik olanların hiçbirinde yoktur) ve `value`.

## Örnek

```tsx
import { EasingCurveEditor, EASING_PRESETS, type EasingPreset } from "march/ui";

// the engine's curves plus two of the product's own, with readable labels
const presets: EasingPreset[] = [
  ...EASING_PRESETS.filter((p) => p.name !== "easeOutQuart"),
  { name: "brand-snap", label: "Snap", value: [0.2, 0.9, 0.1, 1] },
  { name: "brand-drift", label: "Drift", value: [0.45, 0, 0.2, 1] },
];

function CurvePicker() {
  let $ease = "out";
  return <EasingCurveEditor bind:value={$ease} presets={presets} preview="scale" />;
}
```

## Sık yapılan hatalar

- Diziyi ya da bir öğenin `value`'sunu değiştirmek: sayfadaki her düzenleyici onu paylaşır. Yukarıdaki gibi yeni bir
  diziye yay; `parseBezier(name)` zaten sayıların taze bir kopyasını döndürür.
- Kendi öğenin motorda bir ada dönüşeceğini sanmak: listene `{ name: "brand-snap", … }` eklemek yalnızca bir düğme
  yapar. Adı `animate()` içinde kullanmak için `march/motion`'daki `defineEasing("brand-snap", bezierCss(value))` ile kaydet.
- Motordaki her eğrinin burada olmasını beklemek: yaylar, `bounce`, `elastic` ve `steps` cubic-bezier değildir ve
  listede yoktur.
