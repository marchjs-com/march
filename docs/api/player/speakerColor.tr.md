`speakerColor(name, color?)`, bir konuşan için tema rengi belirtecini döndürür: verdiğiniz renk, yoksa adına göre seçilen renk (`speakerSlot()`'tan `cat-1` ile `cat-8`). `SpeakerLabel` bunu kullanır; bir `Avatar`'a aynı rengi vermek için siz de kullanabilirsiniz.

## Ne zaman kullanılır

- Bir konuşanın `SpeakerLabel`'ıyla uyuşması gereken `Avatar`, rozet ya da grafik serisi.
- Konuşan başına geçersiz kılma tablosu: geçersiz kılmayı `color` olarak verin, kalanlar ada döner.
- Ham CSS değişkeni için `speakerSlot()` kullanın.

## Parametreler

- `name`: konuşanın adı.
- `color`: bir tema rengi belirteci (`"brand-pink"`...). `null` ya da `undefined` adın yuvasına döner.

## Dönüş değeri

Bir `ColorToken`: verdiğiniz `color`, yoksa `"cat-N"` (`N = speakerSlot(name)`). March'ın renk belirteci aldığı her yerde, bileşenlerin `color` prop'u gibi, kullanın.

## Örnek

```tsx
import { Avatar } from "march/ui";
import { SpeakerLabel, speakerColor } from "march/player";

export const Person = (p: { name: string }) => (
  <>
    <Avatar name={p.name} color={speakerColor(p.name)} />
    <SpeakerLabel name={p.name} />
  </>
);

speakerColor("Ece"); // "cat-N" by name
speakerColor("Ece", "brand-pink"); // "brand-pink"
```

## Sık yapılan hatalar

- Ham CSS rengi (`"#ff0000"`) vermek: tema rengi belirteci bekler.
- Bir kişi için görünümler arasında farklı metinlerle çağırmak: renkler uyuşmaz.
