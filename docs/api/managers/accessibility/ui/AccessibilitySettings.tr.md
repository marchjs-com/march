`AccessibilitySettings`, uygulamanın kişiye nasıl görüneceğini ve hareket edeceğini seçtirdiği hazır bir ayar formudur:
daha az animasyon, büyük yazı, yüksek karşıtlık, altı çizili bağlantılar, geniş metin aralığı, güçlü odak halkası. Her
denetim erişilebilirlik yöneticisine (`a11y`) yazar; değişiklik yapıldığı anda tüm uygulamaya uygulanır ve o cihazda
hatırlanır.

## Ne zaman kullanılır

- Bu seçenekleri satır içinde barındırması gereken "Ayarlar" ya da "Erişilebilirlik" sayfası:
  **`<AccessibilitySettings />`**.
- Aynı seçenekler bir menüden ya da alt bilgi bağlantısından açılan açılır pencerede: bu bileşeni bir diyaloğa koyan
  **`openAccessibilityPanel()`**'i çağır.
- Tercihleri kodla okumak ya da değiştirmek (daha büyük yazı için bir kısayol): `march/managers/accessibility`
  içinden `a11y.prefs()` ve `a11y.set()` kullan.

## Nasıl çalışır

Bileşen prop almaz ve kendi durumunu tutmaz: her denetim `a11y.prefs()`'i okur ve `a11y.set(...)` ile yazar; bu yüzden
ekranda birden çok kopya ya da başka bir sekmede yapılan değişiklik eşitlenir. Çerçevenin kendi denetimleriyle
kurulmuştur (`Field`, `Segmented`, `Slider`, `Toggle`).

- **Hareket (Motion)**: Segmented; Sistem (işletim sistemini izle), Azalt (hep sakin) ve Tam (hep animasyonlu).
- **Yazı boyutu (Text size)**: %85'ten %200'e, 5'er adımlı bir kaydırıcı; `fontScale` olarak (0,85 – 2) saklanır.
  March'ta boyutlar `rem`'dir, bu yüzden her şey ölçeklenir.
- **Yüksek karşıtlık**, **Bağlantıların altını çiz**, **Metin aralığı** (WCAG 1.4.12 değerleri) ve **Güçlü odak
  halkası**: anahtarlar.
- Kapanışta ayarların bu cihazda saklandığını söyleyen bir not vardır. Etiketler `t()`'den geçer ve Türkçe katalog
  kayıtlıdır; uygulama diline uyarlar.

Tercihler `localStorage`'da saklanır (anahtar `m.a11y`, değiştirilebilir) ve `<html>` üzerinde nitelikler, kök yazı boyutu
ve hareket motorunun azaltılmış hareket geçersiz kılması olarak uygulanır.

## Parametreler

Yok.

## Dönüş değeri

Alanları içeren bir `<div class="m-a11y-settings">`.

## Örnek

```tsx
import { lazy } from "march/lazy";

// The module is lazy on purpose: it loads only when this page is opened
const AccessibilitySettings = lazy(() => import("march/managers/accessibility/ui").then((m) => m.AccessibilitySettings));

function SettingsPage() {
  return (
    <section>
      <h2>Accessibility</h2>
      <AccessibilitySettings />
    </section>
  );
}
```

## Sık yapılan hatalar

- Giriş paketine hevesle içe aktarmak: Dialog, Slider ve form denetimlerini de getirir; `lazy` ile yükle.
- Prop vermek: yoktur; varsayılanlar ve saklama anahtarı burada değil `configureA11y` (yönetici) ile ayarlanır.
