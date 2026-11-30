`registerDraft(draft)` bir taslağı `ThemePicker` ve `ThemeMenu`'de kendi başına bir tema olarak sunar; stil dosyası
gerekmez. Girdi, hemen `true` döndüren bir `load` fonksiyonuyla `registerThemes`'e kaydedilir, yani seçici hiçbir CSS
dosyası çekmez; tema uygulamanın renk teması olduğu sürece değişkenlerini `<html>` üzerine, `registerDraft`'ın ilk
çağrıda başlattığı küçük bir izleyici yazar.

## Ne zaman kullanılır

- Kullanıcı taslağı diğer temalar arasından seçebilsin ama mevcut görünüm kalsın: **registerDraft**.
- Hemen seçilsin de: **applyDraft** (önce `registerDraft`'ı, sonra `setColorTheme`'i çağırır).
- Uygulamanın kodunun parçası olan tema: derleme zamanında `defineTheme` + `themeCss`, ardından `href`'li
  `registerThemes`.

## Nasıl çalışır

Taslak, `draft.id` anahtarlı reaktif bir haritaya girer. Seçici girdisi taslağın `name` ve isteğe bağlı
`description` değerlerini taşır. Aynı `id` ile yeniden çağırmak hem harita girdisini hem seçici girdisini değiştirir
ve izleyici değişkenleri yeniden yazar; böylece sayfa düzenlemeleri canlı izler. Başka bir `registerThemes`
girdisiyle aynı id'yi kaydetmek o girdinin yerini alır.

## Parametreler

- `draft` — bir `ThemeDraft`. Seçicinin gösterdiği `id` (kebab-case), `name` ve `description`'dır; renkler, yazı,
  biçim, stil ve hareket `draftVars` ile CSS değişkenlerine dönüşür.

Bir şey döndürmez.

## Örnek

```tsx
import { registerDraft, presetCopy } from "march/components/composite/theme-editor";
import { ThemePicker } from "march/ui";

// a user theme loaded from the server: offer it next to the built-in ones
const mine = { ...presetCopy("night"), name: "Team night" };
registerDraft(mine);

export const Picker = () => <ThemePicker />;
```

## Sık yapılan hatalar

- Yalnız bellekte durduğunu unutmak; her sayfa yüklemesinde yeniden kaydet.
- `presetDraft(id)` ile kaydetmek: id yerleşik bir id'dir. `presetCopy(id)` kullan.
