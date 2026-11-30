`showConsentBanner()`, kişi zaten bir karar vermiş olsa bile `ConsentBanner`'ı istek üzerine geri getirir. Altbilgideki bir
"Çerez ayarları" bağlantısının çağırdığı ve bir demonun bandı yeniden göstermek için çağırdığı işlevdir. Argüman almaz,
bir şey döndürmez.

## Nasıl çalışır

Banner normalde yalnızca geçerli bir karar yokken görünür. `showConsentBanner()` bir "zorla" bayrağı koyar ve son
kapatılan kararın hafızasını siler; böylece takılı bir `ConsentBanner` hemen görünür. Yeniden kapanana dek açık kalır:
üzerinde yapılan her seçim (Reject all, Accept all ya da tercihler panelinde kaydetmek) bayrağı kapatan
`hideConsentBanner()`'ı çağırır.

Hiçbir `ConsentBanner` takılı değilse hiçbir şey olmaz: bu işlev yalnızca takılı bir bandın okuduğu durumu değiştirir.
Saklanan kararı değiştirmez; bu yüzden `consent.has(...)`, kişi yeniden seçene dek değerini korur.

## Örnek

```tsx
import { showConsentBanner } from "march/managers/consent/ui";

// a link in the footer that lets people change their mind
const CookieSettings = () => (
  <a href="#cookies" on:click={(e: Event) => { e.preventDefault(); showConsentBanner(); }}>Cookie settings</a>
);
```

## Dikkat edilecekler

- Takılı bir `ConsentBanner` gerekir; uygulamanın kökünde bir tane tak.
- Çubuk olmadan yalnızca ayrıntılı paneli istiyorsan `openConsentPreferences()` çağır; o ayrıca kişinin kaydedip
  kaydetmediğini çözer.
- `always` ile takılan banner hep görünür; bu çağrı onun için bir şey değiştirmez.
