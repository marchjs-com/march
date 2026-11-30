`presetDraft(id)` yerleşik bir temayı `ThemeDraft` olarak döndürür: `PRESETS` içinde o id'li girdinin
`draftFromTheme`'idir. Taslak hazır temanın kendi `id` ve `name` değerini taşır, `base` ona ayarlıdır. Bu, bir hazır
temanın değerlerini okumak için (Night Blue'nun yarıçapı kaç? koyu `bg`'si?) iyidir; ama düzenleyip kaydetmek için
değil, çünkü çalışma zamanı teması yerleşik bir id alamaz.

## Ne zaman kullanılır

- Yerleşik bir temanın değerlerini okumak, karşılaştırmak ya da onunla test etmek: **presetDraft**.
- Kaydedilecek ya da saklanacak düzenlenebilir başlangıç noktası: **presetCopy** (kendi id'si ve "(copy)" adı).
- Sıfırdan renklerle: **draftFromColor**.

## Nasıl çalışır

Id'yi `PRESETS` içinde arar (bugün: hadi, cream, night, neon, indigo, minimal, contrast, aurora, noir-gold, ember,
voyage, graphite, paper, mint, candy, studio); bilinmeyen id hata değil HADİ taslağını verir. Her çağrıda yeni bir
taslak nesnesi yapılır; onu özgürce değiştirebilirsin.

## Parametreler

- `id` — `"night"` gibi yerleşik bir tema id'si.

## Dönüş değeri

Yeni bir `ThemeDraft`.

## Örnek

```ts
import { presetDraft, contrastAudit } from "march/components/composite/theme-editor";

const night = presetDraft("night");
console.log(night.name, night.dark.bg, night.shape.radius);
console.log(contrastAudit(night.dark).filter((c) => !c.ok).length, "pairs fail in Night Blue dark");
```

## Sık yapılan hatalar

- Sonucu kaydetmek: `registerDraft(presetDraft("night"))` yerleşik `night` girdisinin yerini alır; `presetCopy` kullan.
- Id'yi yanlış yazıp sessizce HADİ almak: `PRESETS.map((p) => p.id)` ile karşılaştır.
