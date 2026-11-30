`openAccessibilityPanel()`, erişilebilirlik ayarlarını (`AccessibilitySettings`) küçük bir diyalogda açar. Başlıkta,
alt bilgide ya da komut paletinde "Erişilebilirlik" gibi bir düğmenin ya da menü öğesinin ardında kullan; seçenekler
herhangi bir sayfadan bir tık uzakta olsun ve kendi sayfalarına ihtiyaç duymasın istediğinde.

## Ne zaman kullanılır

- Kişi ne yapıyorsa onun üstünde ayarları açan bir bağlantı ya da komut: **`openAccessibilityPanel()`**.
- Kalıcı bir ayar sayfası: onun yerine oraya `<AccessibilitySettings />` koy.

## Nasıl çalışır

Ayar formunu içerik, "Accessibility" başlığını ve `"sm"` boyutunu vererek `openDialog` çağırır. Diyalog, March
diyaloglarının olağan davranışına sahiptir: odak içeri girer ve kapanınca açana döner, Escape ve arka plan kapatır.
Alt bilgisinde, `a11y.reset()` ile varsayılan tercihleri geri yükleyip diyaloğu kapatan **Reset** (hayalet stil) düğmesi
vardır. Formda yapılan değişiklikler anında uygulanır, yani Kaydet düğmesi yoktur; kapatmak onları korur.

Dönen promise diyalog kapanınca çözülür: Reset'ten sonra `undefined` ile, normal kapanışta diyaloğun ürettiği değerle.
Değere ihtiyacın yok; yalnızca diyalog gittikten sonra bir şey çalıştırmak için bekle.

## Parametreler

Yok.

## Dönüş değeri

Diyalog kapanınca çözülen `Promise<unknown>`.

## Örnek

```tsx
import { Button } from "march/ui";

// Load the panel only when it is asked for
const openPanel = async () => {
  const { openAccessibilityPanel } = await import("march/managers/accessibility/ui");
  await openAccessibilityPanel();
};

function FooterLinks() {
  return <Button variant="link" on:click={openPanel}>Accessibility</Button>;
}
```

## Sık yapılan hatalar

- Giriş paketinde statik içe aktarmak: Dialog ve denetimler istenince yüklensin diye dinamik `import()` kullan.
- "Kaydet" sonucu beklemek: diyalog kapandığında tercihler zaten kaydedilmiştir.
- Art arda iki kez açmak: her çağrı yeni bir diyalog üst üste koyar; tetikleyici tekrar tekrar etkinleşebiliyorsa koru.
