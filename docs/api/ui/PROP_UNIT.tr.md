`PROP_UNIT`, bir `KeyframeTimeline`'daki her canlandırılan özelliği, değerinin yanına yazılan birime eşler. Girdiler:
`x` ve `y` için `"px"`, `scale` için `"×"`, `rotate` için `"°"`, `opacity` için `""` (düz bir sayı, bu yüzden birim
gösterilmez).

## Kim kullanır

`KeyframeTimeline` bunu denetçinin değer alanının etiketinde kullanır; etiket "Value (x, px)" ya da "Value (opacity)"
gibi okunur. Bir zaman çizelgesi modelinin kendi görünümlerin (iz listesi, bir anahtar karenin ipucu, dışa aktarma
özeti) değerleri düzenleyiciyle aynı biçimde yazsın diye dışa açılmıştır.

Tablo yalnızca gösterim içindir. Modeldeki sayıların birimi yoktur: `rotate` derece, `x` / `y` piksel sayılır, çünkü
`timelineCode`'un yazdığı motor kodu ve önizleme sahnesi onları böyle okur.

## Örnek

```ts
import { PROP_UNIT, type TimelineModel } from "march/ui";

// "logo x: -120px → 0px", "logo opacity: 0 → 1"
function describe(model: TimelineModel): string[] {
  return model.tracks.map((tr) => {
    const unit = PROP_UNIT[tr.prop];
    const first = tr.keys[0];
    const last = tr.keys[tr.keys.length - 1];
    return `${tr.target} ${tr.prop}: ${first?.value}${unit} → ${last?.value}${unit}`;
  });
}
```

## Dikkat edilecekler

- `opacity` için boş metin bilerek böyledir; eksik girdi sanma.
- Simgeler tipografiktir (`×`, `°`), CSS birimi değildir. Bir stil değerine yapıştırma; önizleme sahnesi sayıları CSS'e
  kendisi çevirir (`targetVars`).
- Çevrilmez; birimleri başka bir yazıda göstereceksen kendin eşle.
