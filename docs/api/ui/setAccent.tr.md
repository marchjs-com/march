`setAccent(token)` tüm uygulamayı tek bir seçimle yeniden renklendirir. Vurgu (accent), "asıl şey" olan ve kendi rengi
bulunmayan her şeyin rengidir: birincil düğmeler, odak halkaları, bağlantılar, gezinmede etkin öğe, seçili dolgular.
`"brand-green"` gibi bir renk token'ıyla çağırırsanız bu parçaların hepsi açık ve koyu modda aynı anda değişir; hiçbir
bileşen düzenlenmez.

## Ne zaman kullanılır

- Kullanıcıların ayarlarda marka rengi seçmesi ya da beyaz etiketli uygulamayı müşteriye göre boyamak: **setAccent**.
- Bunun için hazır bir menü: `<AccentPicker />` sizin yerinize `setAccent` çağırır.
- Tüm görünümü (yüzeyler, köşeler, yazı tipleri, renkler birlikte) değiştirmek: bir renk teması, `setColorTheme`.
- Tek bir bileşeni renklendirmek: kendi `color` prop'u (`<Button color="success">`); vurguya üstün gelir.

## Nasıl çalışır

Fonksiyon token'ı bilinen renk token'ları arasında doğrular (`primary`, `info`, `success`, `warn`, `danger`, `brand-orange`,
`brand-blue`, `brand-green`, `brand-purple`, `brand-pink`, `brand-gold`, `neutral`, `cat-1` … `cat-8` ve birkaçı daha).
Başka her değer, `null` ya da `undefined`, temanın kendi vurgusu olan `"primary"` olur. Sonra:

1. reaktif `accent` sinyalini ayarlar (`accent()` ile okunur; seçici bunu kullanır),
2. seçimi `localStorage`'da `m.accent` anahtarı altında saklar (`"primary"` için anahtar silinir),
3. `<html data-m-accent="brand-green">` yazar (`"primary"` için öznitelik kaldırılır); `accent.css` bunu temanın birincil
   renk ailesine eşler.

Değişiklik, geçişler kapatılmış tek bir stil geçişinde gerçekleşir; yüzlerce renkli öğe aynı anda animasyona girmez ve tema
dalgasını **kullanmaz** (o, renk temaları ile açık / koyu içindir). `march/ui` yüklenince hatırlanan seçim modül yüklenir yüklenmez
uygulanır; sayfa varsayılan renkte yanıp sönmez.

## Parametreler

- `token` — bir renk token'ı ya da temanın kendi birincil rengine dönmek için `"primary"` / `null` / `undefined`.

## Dönüş değeri

Uygulanan token (girdi boş ya da bilinmiyorsa `"primary"`).

## Örnek

```tsx
import { setAccent } from "march/ui";
import type { ColorToken } from "march/theme";

const choices: { token: ColorToken; label: string }[] = [
  { token: "primary", label: "Default" },
  { token: "brand-green", label: "Green" },
  { token: "brand-purple", label: "Purple" },
];

export function AccentSettings() {
  return <div role="group" aria-label="Accent colour">
    <For each={() => choices}>
      {(c) => <Button on:click={() => setAccent(c().token)}>{c().label}</Button>}
    </For>
  </div>;
}
```

## Sık yapılan hatalar

- Hex renk vermek (`"#2f9e44"`): token değildir, sessizce `"primary"` olur. Tam bir renkle markalamak için `themeCss()` ile
  tema yapıp `registerThemes` ile kaydedin.
- Açıkça `color` verilen bir bileşenin vurguyu izlemesini beklemek: kendi rengini korur.
- `<html>`'e `data-m-accent`'i kendiniz yazmak: saklanan seçimi ve `accent` sinyalini atlar; `setAccent` çağırın.
- Sunucuda çağırmak: `document` yoksa yalnızca sinyali ve depolamayı günceller.
