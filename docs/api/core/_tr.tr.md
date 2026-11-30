`_tr(value)` derleyicinin `i18n` seçeneğiyle derlenen uygulamalar için bir derleyici çıktı hedefidir: gösterilen bir metni
etkin dilin mesajlarında arar. JSX'te düz metin yazarsınız; derleme onu `_tr("…")` ile sarar. Onu çağırmazsınız. (Kodda
kurduğunuz metin için `t` fonksiyonunu kullanın: etiketli şablon ya da `t("key", vars)`.)

## i18n derlemesi neyi değiştirir

`i18n` açıkken insanların okuduğu her şey `_tr`'dan geçer: JSX metni (`<h1>Welcome</h1>`), metin benzeri öznitelikler
(`title`, `placeholder`, `aria-label` ve benzerleri), her `{ifade}` alt öğesi ve `toast`, `alert`, `confirm` mesajları.
Kaynağınız tek dilde kalır; çeviriler o kaynak metne göre anahtarlanır.

```tsx
// Siz yazarsınız:
<button title="Save changes">Save</button>
// Derleme (kabaca): title={_tr("Save changes")}, metin _tr("Save")
```

Verileriniz değişmez: metin olan bir etiket yine o metindir (`label === "Energetic"` doğru kalır); yalnızca ekrana çizilen
şey aranır.

## Nasıl çalışır

- **Metin**: etkin dilin sözlüğünde aranır (`messages("tr", { "Save": "Kaydet" })`); sözlükte karşılığı yoksa metin yazıldığı
  gibi gösterilir. Bölgesel dil (`pt-BR`) kendi temel diline (`pt`) düşer.
- **Parametresiz fonksiyon** (sinyal ya da `{count}` gibi getter alt öğe): değeri her değiştiğinde aranacak ve reaktif
  kalacak biçimde sarılır.
- **Başka her şey** (sayılar, düğümler, parametreli çizim fonksiyonu) olduğu gibi döner.

Reaktiftir: `locale` sinyalini okur; bu yüzden `await setLocale("tr")` yalnızca bu metinleri yeniden yazar. Hiçbir şey
yeniden çizilmez ve bileşen durumu korunur.

## Parametreler

- `v` — gösterilen değer.

## Dönüş değeri

Çevrilmiş metin, getter için reaktif bir sarmalayıcı ya da `v`'nin kendisi.

## Örnek

```tsx
import { messages, setLocale } from "march";

messages("tr", { "Save": "Kaydet", "Welcome": "Hoş geldiniz" });

export function Toolbar() {
  // Compiled with i18n: "Welcome" and "Save" go through _tr and switch with the locale
  return <header><h1>Welcome</h1><button on:click={() => setLocale("tr")}>Save</button></header>;
}
```

## Sık yapılan hatalar

- Anahtara dinamik metin koymak: `{"Hello " + name}` her ad için ayrı bir anahtardır; değişkenli `t` biçimini ya da
  derlemenin `Hello {0}`'ı çevirebilmesi için `{name}` içeren JSX metnini kullanın.
- `_tr`'nin karşılaştırdığınız veriyi çevirmesini beklemek: yalnızca çizilen şeyi çevirir.
