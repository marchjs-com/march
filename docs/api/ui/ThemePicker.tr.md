`ThemePicker`, tüm "görünüm" menüsünü tek düğmede sunar: bir palet simgesi; açılan panelde ziyaretçi açık, koyu ya da sistem
modunu **ve** renk temalarından birini (HADİ, Cream, Night, Neon, …) seçer; her satırda temanın canlı bir örneği vardır.
Üst çubuğa ya da ayarlar sayfasına koyun; başka kod yazmadan uygulamanın görünümü kullanıcı tarafından ayarlanabilir olur.

## Ne zaman kullanılır

- Açık / koyu **ve** renk temalarını tek yerde istiyorsunuz: **ThemePicker**.
- Yalnızca açık / koyu düğmesi: `ThemeToggle` (sistem, açık, koyu arasında dönen tek simge düğmesi).
- Kendi yerleşiminizde önizleme kartlı daha büyük tema galerisi: `themeList("cards")` ve `ThemePreview` ile kurun.
- Yalnız vurgu rengi: `AccentPicker`. Dil listesi: `LocaleSelect`.

## Nasıl çalışır

`ThemePicker` bir kez çalışır ve bir `Dropdown` (menü paneli olan düğme) döndürür. Düğme palet simgesini ve "Theme"
etiketini gösterir (`t` ile çevrilebilir); panel, uygulamanın geri kalanıyla aynı durumdan kurulan iki parça taşır:

1. **themeModes()** — Açık, Koyu ve Sistem'li bir segmentli denetim. `theme()`'i gösterir ve `theme.set(mode)` çağırır.
2. **themeList()** — `colorThemes()` (yerleşikler artı `registerThemes` ile eklenenler) seçenek listesi. Geçerli olan
   `colorTheme()`'dir; bir satır seçmek `setColorTheme(id)` çağırır. Her satır, temanın kendi çizdiği bir `ThemeSwatch`'tır;
   ad ve açıklama `t` ile çevrilir.

İki parça da ortak tema sinyallerini okuduğundan, bir sayfadaki iki seçici, bir `ThemeToggle` ve sizin `setTheme` ya da
`setColorTheme` çağrılarınız her zaman uyumludur. Seçici kodu kendi modülündedir: temayı yalnız okuyan ya da ayarlayan bir
uygulama menüyü, segmentli denetimi ve seçenek listesini indirmez.

## Prop'lar

- `label` — düğme metni ve erişilebilir adı (varsayılan "Theme"). Metin ya da fonksiyon.
- `placement` — panelin açıldığı yön: `"bottom-end"` (varsayılan), `"bottom-start"`, `"top-start"` ya da `"top-end"`.
- `class` — düğmeye eklenen sınıflar.

## Örnek

```tsx
import { ThemePicker, registerThemes } from "march/ui";

// add a brand theme to the same menu (its CSS is shipped with the app)
registerThemes([{ id: "acme", name: "Acme", description: "Blue and grey", href: "themes/acme.css" }]);

export function TopBar() {
  return <header class="topbar">
    <h1>Orders</h1>
    <ThemePicker label="Appearance" placement="bottom-end" />
  </header>;
}
```

## Erişilebilirlik ve klavye

Düğme bir açılır panel açar (düğmenin etiketiyle adlandırılmış bir dialog): Enter ya da Space açar, Escape kapatır ve odağı düğmeye geri verir. Açık / koyu /
sistem denetimi etiketli ("Appearance") bir düğme grubudur; tema listesi etiketli ("Theme") ve satırları seçilebilir
seçenekler olan bir listedir. Örnekler süslemedir (`aria-hidden`); anlamı adlar taşır. Renk tek ipucu değildir: seçili
temanın bir onay işareti de vardır.

## Sık yapılan hatalar

- Stil dosyası olmayan temanın uygulanmasını beklemek: seçildiğinde uyarı yazılır ve hiçbir şey değişmez. `registerThemes`
  girdilerinin gerçek dosyalara işaret ettiğinden emin olun.
- Küçük, kırpılan bir kapsayıcıya koymak: panel düğmeden konumlanır; kesileceği kenardan uzağa bakan bir `placement` seçin.
- İkinci bir doğruluk kaynağı kurmak (mod için kendi sinyaliniz): `theme()` ve `colorTheme()` kullanın.
