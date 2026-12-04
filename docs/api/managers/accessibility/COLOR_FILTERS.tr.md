`COLOR_FILTERS`, erişilebilirlik yöneticisinin tüm sayfanın üstüne koyabildiği her renk filtresini, bir seçicinin
gösterdiği sırayla listeler: `"none"`, `"protanopia"`, `"deuteranopia"`, `"tritanopia"`, `"grayscale"` ve `"contrast"`.
`colorFilter` tercihinin ardındaki listedir; bir ayar ekranı adları yeniden yazmadan her girdi için bir seçenek çizebilir.

## Ne zaman kullanılır

- Renk filtresi için kendi seçicin (select, çipler, önizleme kartları): seçeneklerini **`COLOR_FILTERS`** üzerinden üret.
- Başka yerden gelen bir değeri denetlemek (URL, eski bir ayar): `COLOR_FILTERS.includes(value)`.
- Hazır panel bunları zaten gösterir: `<AccessibilityPanel />` (march/app) senden bir şey istemez.

## Nasıl çalışır

`a11y.set({ colorFilter })` seçimi `<html data-m-a11y-filter="…">` olarak yazar. `grayscale` ve `contrast` düz CSS
filtreleridir. Üç renk görme türü, ilk seçildiklerinde küçük bir modül yükler: sayfaya tür başına bir SVG renk matrisi
ekler ve stil dosyası kökün `filter`'ını ona yöneltir. Varsayılan olarak matrisler *düzeltir* (bir türün göremediği
farkları görebildiği farklara taşır: daltonize); `configureA11y({ filterMode: "simulate" })` bunun yerine sayfayı o
türün gördüğü gibi gösterir, renklerini denetleyen tasarımcılar için. Listede olmayan bir değer yok sayılır ve tercih
önceki değerinde kalır.

## Değer

`readonly ColorFilter[]` — `["none", "protanopia", "deuteranopia", "tritanopia", "grayscale", "contrast"]`.

## Örnek

```tsx
import { a11y, COLOR_FILTERS } from "march/managers/accessibility";
import { Segmented } from "march/ui";
import { t } from "march/i18n";

const names = { none: t`Off`, protanopia: t`Red-blind`, deuteranopia: t`Green-blind`, tritanopia: t`Blue-blind`, grayscale: t`Grey`, contrast: t`More contrast` };

function ColorFilterPicker() {
  return <Segmented options={COLOR_FILTERS.map((f) => ({ value: f, label: names[f] }))}
    value={a11y.prefs().colorFilter} onChange={(f) => a11y.set({ colorFilter: f })} />;
}
```

## Sık yapılan hatalar

- Filtreyi kendin tek bir öğeye uygulamak: yönetici sayfa kökünü filtreler, böylece sabit katmanlar (diyaloglar,
  bildirimler) da filtrelenir; iç bir öğedeki filtre onları dışarıda bırakırdı.
- Varsayılanın "simulate" olmasını beklemek: varsayılan kip o renk görüşüne sahip insanlara yardım eder; benzetim
  denetim içindir.
