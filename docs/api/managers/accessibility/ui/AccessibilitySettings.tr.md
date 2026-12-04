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

Satır içi `AccessibilityPanel`'dir (march/app), önizleme kartı olmadan (`hide: ["preview"]`). Kendi durumunu tutmaz:
her denetim `a11y.prefs()`'i okur ve `a11y.set(...)` ile yazar; bu yüzden ekranda birden çok kopya ya da başka bir
sekmede yapılan değişiklik eşitlenir. Gruplar: Metin (yazı boyutu %85–200, satır yüksekliği, harf aralığı, kolay okunur
yazı tipi, metin aralığı), Renk (yüksek karşıtlık, renk görme filtreleri), Okuma (okuma cetveli, büyük imleç, vurgulu
bağlantılar, güçlü odak halkası), Hareket (animasyonları durdur) ve Konuşma (sesli okuma). Etiketler `t()`'den geçer ve
Türkçe katalog kayıtlıdır; uygulama diline uyarlar.

Tercihler `localStorage`'da saklanır (anahtar `m.a11y`, değiştirilebilir) ve `<html>` üzerinde nitelikler, kök yazı boyutu
ve hareket motorunun azaltılmış hareket geçersiz kılması olarak uygulanır.

## Parametreler

`props` (isteğe bağlı): `view` dışında AccessibilityPanel'in prop'ları (`hide`, `sections`, `font`, `speak`, `labels`…).

## Dönüş değeri

Satır içi panel (`.m-a11y-panel`).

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
- Varsayılanları ve saklama anahtarını prop ile vermek: onlar burada değil `configureA11y` (yönetici) ile ayarlanır.
