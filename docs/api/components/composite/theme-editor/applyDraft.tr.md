`applyDraft(draft)` bir tema taslağını tüm uygulamaya hemen uygular: taslağı çalışma zamanı teması olarak kaydeder
(`registerDraft`) ve ardından `setColorTheme(draft.id)` ile seçer. `ThemeEditor`'daki "Apply to the app" düğmesinin
çağırdığı fonksiyon budur; elinde bir taslak varsa (editörden, paylaşım bağlantısından ya da depolamadan) ve önce stil
dosyası yazmadan göstermek istiyorsan sen de bunu çağırırsın.

## Ne zaman kullanılır

- Kullanıcının editörde hazırladığı taslağı denemek ya da uygulamak: **applyDraft**.
- Taslağı yalnız tema seçicide göstermek, geçiş yapmamak: **registerDraft**.
- Uygulamanla birlikte yayınlanan bitmiş bir tema: derleme zamanında `themeCss(draftToTheme(d))` (ya da `draftCss`)
  ile CSS üret, `registerThemes` ve `href` ile kaydet; üretimde çalışma zamanı taslağına bağımlı olma.

## Nasıl çalışır

Taslağın geçerli moda ait değişkenleri (`draftVars`) `<html>` üzerine CSSOM ile yazılır, hiçbir zaman `style`
özniteliği olarak değil. Bir etki bunları güncel tutar: açık / koyu mod değişince (`system` modunda işletim sistemi
tercihi değişince) değişkenler yenilenir, başka bir renk teması seçilince kaldırılır. Aynı `id`'li, düzenlenmiş bir
taslakla `applyDraft`'ı yeniden çağırmak renkleri yerinde günceller.

## Parametreler

- `draft` — bir `ThemeDraft` (bkz. `draftFromColor`, `presetCopy`, `normalizeDraft`). `id`'si kebab-case bir metin
  olmalıdır; `data-m-theme` değeri ve seçici girdisi olur.

Bir şey döndürmez. Değişkenleri yazmak bir belge (document) ister, yani tarayıcı.

## Örnek

```tsx
import { applyDraft, importTheme } from "march/components/composite/theme-editor";

function applyPasted(text: string): void {
  const draft = importTheme(text); // JSON, CSS or a share link
  if (draft) applyDraft(draft); // the whole app switches now
}
```

## Sık yapılan hatalar

- Taslağın sayfa yenilenince de duracağını sanmak. `setColorTheme` seçilen id'yi hatırlar, ama taslağın kendisi
  bellektedir: kaydet (`draftJson`, depolama) ve açılışta `applyDraft` ya da `registerDraft`'ı yeniden çağır.
- Yerleşik bir id'yi (`hadi`, `night`) yeniden kullanmak. Yerleşik id'li çalışma zamanı teması kafa karıştırır;
  kopyaya kendi id'sini (`my-night`) veren `presetCopy`'yi kullan.
