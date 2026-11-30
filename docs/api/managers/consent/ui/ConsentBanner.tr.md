`ConsentBanner`, bir sitenin çerez ve gizlilik bildirimidir: ekranın altında, isteğe bağlı çerezleri ve veri kullanımlarını
(tercihler, analitik, pazarlama, üçüncü taraf içerik) kullanıp kullanamayacağını insanlara soran bir banttır. **İzin
yöneticisini** (`march/managers/consent`'ten `consent`) okur ve yazar; böylece kişinin kararı saklanır, sürümlenir ve
kodunun geri kalanı tarafından kullanılabilir. Banner yalnızca sorudur; hafıza yöneticidir.

`march/managers/consent/ui` altındadır ve tembel yüklenmek üzere tasarlanmıştır; çünkü ilk ziyaretten sonraki çoğu ziyaret
onu hiç göstermez: `lazy(() => import("march/managers/consent/ui"), { pick: "ConsentBanner" })`.

## Ne zaman kullanılır

- Zorunlu olmayan çerezler ya da izleme için izin gereken her site ya da uygulama (KVKK, GDPR, ePrivacy): uygulamanın
  kökünde bir kez takılan **ConsentBanner**.
- İzne kadar kapalı kalması gereken içerik (gömülü harita ya da video): **ConsentGate** ile sar.
- Altbilgide "Çerez ayarları" bağlantısı: `showConsentBanner()` ya da `openConsentPreferences()` çağır.
- Yalnızca kodda bir kararı denetlemek: arayüz olmadan `consent.has("analytics")`.

## Nasıl çalışır

Banner gösterilip gösterilmeyeceğine kendisi karar verir. Yöneticide geçerli politika sürümü için **geçerli bir karar
yoksa**, `showConsentBanner()` çağrıldıysa ya da `always` ile (demolar için) her zaman görünür. Bir karar; yoksa, başka bir
`version` için saklanmışsa (`configureConsent({ version })`), `maxAgeDays`'ten (varsayılan 365) eskiyse ya da geri
çekilmişse geçerli değildir.

- **Üç eşit seçenek.** "Reject all", "Customize" ve "Accept all" yan yanadır: düzenlemelerin beklediği gibi reddetmek
  kabul etmek kadar kolaydır. Reject ve Accept seçimi kaydeder (`consent.rejectAll()` / `consent.acceptAll()`) ve bandı
  kapatır. "Customize" tercihler panelini açar (`openConsentPreferences`): her kategori için bir kart ve bir anahtar; kişi
  kaydederse banner kapanır. `customize={false}` bu düğmeyi kaldırır.
- **Kendi sözcüklerin.** `title` ve `text` bandın başlığı ve metnidir. Hukuki ifade uygulamaya aittir; ikisini de sen
  yaz. `policyLabel`, `configureConsent({ policyHref: "/privacy" })` çağırdıysan görünen ve yeni sekmede açılan gizlilik
  politikası bağlantısının adıdır. `labels` düğmeleri ve paneli yeniden yazar (`reject`, `customize`, `accept`, `save`,
  `lead`, `alwaysOn`, `withdraw`, `saved(date, version)`). Metinler string ya da işlev olabilir; böylece dilini izler.
- **Yerleşim.** Varsayılan olarak bir Portal ile sayfanın toast katmanında (uygulamanın üstünde, altta) çizilir. `inline`
  onu koyduğun yerde normal akışta çizer (dokümantasyon, demo, test).
- **Seçimden sonra.** Saklanan karar aynı kaldıkça banner kapalı kalır; karar geri çekilirse, süresi dolarsa ya da politika
  sürümü değişirse geri gelir.
- **Kategoriler** yöneticiden gelir: varsayılan olarak `necessary` (hep açık), `preferences`, `analytics`, `marketing` ve
  `thirdParty`; `configureConsent({ categories })` ile değiştir.

## Prop'lar

`title`, `text`, `policyLabel`, `labels` — metinler. `customize` — Customize düğmesi (varsayılan true). `always` — karar
varken bile göster. `inline` — yerinde çiz. `class` — banda.

## Örnek

```tsx
import { lazy } from "march/lazy";
import { configureConsent, consent } from "march/managers/consent";

configureConsent({ version: "2026-11", policyHref: "/privacy" });

// loaded on demand; most returning visitors never need the banner
const ConsentBanner = lazy(() => import("march/managers/consent/ui"), { pick: "ConsentBanner" });

function App() {
  return <>
    <Router />
    <ConsentBanner
      title="Cookies and privacy"
      text="We use essential cookies to run the site. With your permission we also measure usage to improve it."
      policyLabel="Read the policy"
    />
  </>;
}

// run analytics only while allowed, and stop when consent is withdrawn
consent.whenGranted("analytics", () => startAnalytics());
```

## Erişilebilirlik ve klavye

Banner, `title` adlı etiketli bir `region`'dır ve 2. düzey bir başlığı vardır. Düğmeleri Tab ile ulaşılan yerel
düğmelerdir; odağı hapsetmez, arkadaki sayfa kullanılabilir kalır. Tercihler paneli odak yönetimi ve Esc ile kapanan bir
Dialog'dur (telefonda alttan çekmece); zorunlu kategoriler "Always on" gösterir ve değiştirilemez.

## Sık yapılan hatalar

- Varsayılan `text`'i bırakmak: genel bir metindir, hukuki metin değildir. Kendininkini yaz ve politikanla uyumlu tut.
- İzni denetlemeden analitiği yüklemek: `consent.has()`, `consent.gate()` ya da `consent.whenGranted()` kullan.
- Politikayı `version`'ı artırmadan değiştirmek: kimseye yeniden sorulmaz.
- İki banner takmak: ikisi de görünür. Bir kez tak.
