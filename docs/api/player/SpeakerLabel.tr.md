`SpeakerLabel`, kimin konuştuğunu altyazıda, dökümde ve şarkı düetlerinde aynı biçimde gösterir: renkli bir ad çipi, `[AD]` gibi bir SDH etiketi ya da renkli bir ad. Renk addan gelir; bir tema rengi vermedikçe konuşan her görünümde tek renk korur.

## Ne zaman kullanılır

- Altyazı, döküm paragrafları, sohbet sesli mesajları ya da düet satırlarının yanında adlar.
- Konuşanların bir göstergesi.
- Profili olan kişiler için değil: `Avatar` ve `Chip` kullanın; `speakerColor()` onlara aynı rengi verir.

## Nasıl çalışır

`variant`, `chip` (varsayılan hap), `label` (SDH biçimi `[ECE]`, büyük harflerle; `lang="tr"` ile Türkçe i, İ olur) ya da `text` (renkli bir ad)'tir. Renk, `speakerSlot(name)` ile seçilen `cat-1` ile `cat-8` arası bir tema rengi ya da `color` ile verdiğiniz tema rengidir. Çipin beyaz metni, açık ve koyu temalarda karşıtlığı koruyan kategori renkleri üstündedir. Boyutlar `em` birimindedir; çevresindeki metni izler. Ekran okuyucular için düz metindir ve adı yazıldığı gibi okurlar.

## Prop'lar

- `name` (zorunlu): Konuşanın adı.
- `variant`: "chip" (renkli hap), "label" (SDH "[AD]") ya da "text" (renkli ad).
- `color`: Addan gelen yerine bir tema rengi.
- `lang`: "label" büyük harfleri için dil.
- `class`: Ek sınıflar.

## Örnek

```tsx
import { SpeakerLabel } from "march/player";

export const Names = () => (
  <>
    <SpeakerLabel name="Mert" />
    <SpeakerLabel name="Ece" variant="label" lang="tr" />
    <SpeakerLabel name="Ayşe" variant="text" color="brand-pink" />
  </>
);
```

## Sık yapılan hatalar

- Bir kişi için görünümlerde farklı metinler vermek: renkleri farklı olur; tek bir ad kullanın.
- 20 konuşan için 8 ayrı renk beklemek: yalnız sekiz yuva vardır; önemli olanlara `color` verin.
