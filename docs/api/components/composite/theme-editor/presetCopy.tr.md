`presetCopy(id)`, düzenlemeye hazır hale getirilmiş `presetDraft(id)`'dir: aynı renkler, yazı, biçim ve hareket; ama
kendi kimliğiyle. Id `my-<id>` (`my-night`), ad `<ad> (copy)` olur ("Night Blue (copy)"; geçerli dil paketiyle
çevrilir). `ThemeEditor` buradan başlar, hazır tema düğmeleri de bunu kullanır.

## Ne zaman kullanılır

- Kaydedilecek, paylaşılacak ya da kayıt edilecek, yerleşik bir görünümden düzenlenebilir taslak: **presetCopy**.
- Yalnız hazır temayı okumak: **presetDraft**.
- Tek renkten tema: **draftFromColor**.

## Nasıl çalışır

Çalışma zamanı teması (`registerDraft`, `applyDraft`, editörün Apply'ı) `data-m-theme="<id>"` ile seçilir. Kopya
`night` id'sini korusaydı, değişkenleri aynı id'li yerleşik stil dosyasıyla çakışırdı; bu yüzden kopya farklı bir id
alır. Ad `t`'den geçer; "(copy)" eki dil paketini izler. `base` özgün hazır
temanın id'si olarak kalır; editör başlangıç noktasını bununla vurgular, ad ise düzenlenebilir kalır. Bilinmeyen id
HADİ'nin kopyasını verir (`my-hadi`).

## Parametreler

- `id` — yerleşik bir tema id'si (`"hadi"`, `"night"`, `"mint"` …).

## Dönüş değeri

Yeni bir `ThemeDraft`.

## Örnek

```tsx
import { ThemeEditor, presetCopy } from "march/components/composite/theme-editor";

export function Brand() {
  let $draft = { ...presetCopy("night"), name: "Acme night" };
  return <ThemeEditor bind:value={$draft} base="night" storageKey="acme-theme" />;
}
```

## Sık yapılan hatalar

- Adı değiştirip id'nin de değişmesini beklemek: değişmez; `id`'yi (kebab-case) kendin ayarla ya da `slug(name)` kullan.
- Kopyaları üst üste koymak: `presetCopy("my-night")` bilinmeyen bir id'dir ve HADİ'ye düşer; özgün id'den kopyala.
