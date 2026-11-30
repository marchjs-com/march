`ACCENT_CHOICES`, `AccentPicker`'ın sunduğu varsayılan renk listesidir ve gösterdiği sırayla durur: `"primary"` (temanın
kendi rengi), beş HADİ marka rengi (`brand-orange`, `brand-blue`, `brand-green`, `brand-purple`, `brand-pink`),
`brand-gold` ve anlamsal renkler `info`, `success`, `danger`, `neutral`. Renk belirteçlerinden (`ColorToken`) oluşan,
salt okunur bir dizidir.

## Ne zaman kullanılır

- Kendi vurgu menünüzü yapıyorsanız ve aynı varsayılan kümeyi istiyorsanız: `ACCENT_CHOICES.map(...)`.
- Daha kısa ya da farklı bir liste istiyorsanız bu diziyi değiştirmeyin; `<AccentPicker>`'a kendi `choices` listenizi
  verin ya da önce süzün (`ACCENT_CHOICES.filter((c) => c !== "danger")`).
- Kayıtlı bir vurguyu doğrulamak için: `ACCENT_CHOICES.includes(token)`. `setAccent()`'in kendisi yalnız bu on bir değeri
  değil, tüm renk paletinden (`COLOR_TOKENS`) herhangi bir belirteci kabul eder.

## Nasıl çalışır

`readonly ColorToken[]` tipinde düz bir sabit dizidir; tepkisel bir yanı yoktur. `AccentPicker`, `choices` verilmediğinde
bunu kullanır ve her belirteci bir renk örneği ve İngilizce etiketle (`Theme`, `Orange`, `Blue`…) gösterir; etiketler
etkin dile çevrilir. `"primary"`, "geçersiz kılma yok" anlamına geldiği için o anki temanın örneği olarak çizilir.

## Örnek

```tsx
import { AccentPicker, ACCENT_CHOICES } from "march/ui";

// Offer only the brand colours (drop the semantic ones); "primary" stays as "theme colour"
const brandOnly = ACCENT_CHOICES.filter((c) => c === "primary" || c.startsWith("brand-"));

export const Toolbar = () => <AccentPicker choices={brandOnly} label="Colour" />;
```

## Sık yapılan hatalar

- Diziye `push` ile eleman eklemeye çalışmak. Tipi `readonly`'dir (ve tüm seçiciler tarafından paylaşılır); yeni bir dizi kurun.
- Özel listeden `"primary"` değerini çıkarmak; bu durumda temanın kendi rengine dönüş yolu kalmaz.
