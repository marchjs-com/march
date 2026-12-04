`AccessibilityPanel`, insanların uygulamanın kendileri için nasıl okunacağını, görüneceğini ve hareket edeceğini
ayarladığı paneldir: yazı boyutu, satır yüksekliği, harf aralığı, kolay okunur yazı tipi, daha fazla karşıtlık, renk
görme filtreleri, okuma cetveli, büyük imleç, vurgulu bağlantılar, güçlü odak halkası, animasyonları durdurma ve sesli
okuma; canlı bir önizleme ve "Tümünü sıfırla" ile. Her denetim erişilebilirlik yöneticisine (`a11y`) yazar; bir
değişiklik tüm uygulamaya anında uygulanır ve o cihazda hatırlanır. Aynı bileşen `march/app`'in AccessibilityPanel'idir;
bu alt yol onu eski adlarıyla tembel yükler.

## Ne zaman kullanılır

- Üst çubukta, ayarları yanında açan bir düğme: **`<AccessibilityPanel />`** (açılır pencere).
- İnsanlar bir şeyler denerken sayfayı kullanılabilir bırakan yan sayfa: `<AccessibilityPanel view="drawer" />`.
- Bir ayar sayfası: `<AccessibilityPanel view="inline" />` (ya da önizlemesiz aynısı olan `<AccessibilitySettings />`).
- Yalnız bazı seçenekler: `hide={["speak", "bigCursor"]}` ya da `sections={["text", "color"]}`.

## Nasıl çalışır

Panel kendi durumunu tutmaz: her denetim `a11y.prefs()`'i okur ve `a11y.set(...)` ile yazar; birkaç kopya ya da başka
bir sekmede yapılan değişiklik eşit kalır. Gruplar: Metin (boyut, satır yüksekliği, harf aralığı, okunur yazı tipi,
metin aralığı), Renk (karşıtlık, önizleme kartlı renk filtresi), Okuma (cetvel, büyük imleç, bağlantılar, odak halkası),
Hareket (animasyonları durdur) ve Konuşma (sayfayı ya da seçimi tarayıcının sesiyle ya da kendi `speak`'inle oku).
Açılır pencere ve yan sayfa kipsizdir; panel açıkken arkadaki sayfa değişir.

## Parametreler

`props: AccessibilityPanelProps` — `view`, `sections`, `hide`, `font`, `speak`, `stopSpeaking`, `readTarget`,
`onChange`, `motion`, `trigger`, `open`, `onOpenChange`, `placement`, `side`, `labels`, `children`, `class` (her biri
bileşenin sayfasında).

## Dönüş değeri

Panelin öğesi (düğmesiyle açılır pencere, düğmesiyle yan sayfa ya da satır içi panel).

## Örnek

```tsx
import { lazy } from "march/lazy";

// load the panel when the top bar is drawn, not with the entry
const AccessibilityPanel = lazy(() => import("march/managers/accessibility/ui"), { pick: "AccessibilityPanel" });

function TopBar() {
  return <header class="top-bar"><Logo /><AccessibilityPanel view="drawer" hide={["speak"]} /></header>;
}
```

## Sık yapılan hatalar

- Giriş paketine hemen içe aktarmak: Popover, Drawer, Slider ve anahtarları getirir; tembel yükle.
- Tercihlerin bir kopyasını kendi durumunda tutmak: bunun yerine `a11y.prefs()`'i oku (reaktiftir).
- Kaydet düğmesi beklemek: her değişiklik anında uygulanır ve kaydedilir; "Tümünü sıfırla" geri alır.
