`consentFeature`, `features={{ consent: … }}`'un arkasındaki hazır düzen özelliğidir: çerez ve depolama onay bandını
düzenin her sayfasına koyar. Bant ziyaretçiye bir kez sorar (Reject, Customize, Accept); kararı March'ın onay yöneticisi
saklar ve uygular. Özellik yalnızca bandı doğru yerde göstermeyi, onu tembel (lazy) yüklemeyi ve düzenle birlikte
kaldırmayı üstlenir. Varsayılan olarak kapalıdır.

## Ne zaman kullanılır

- Zorunlu olmayan veri saklayan (analitik, pazarlama, üçüncü taraf gömmeler) ve önce sormak zorunda olan herkese açık
  bir site ya da uygulama: kök düzende aç.
- Bandı sayfa akışında, yerinde göstermesi gereken tek bir sayfa (gizlilik ayarları sayfası, bir demo): orada
  `<ConsentBanner inline />` çiz.

## Nasıl çalışır

Özellik başlarken `<body>`'nin sonuna bir taşıyıcı ekler; ilk boyamadan sonra `ConsentBanner`'ı kendi parçasında
yükler ve seçenekleri prop olarak vererek oraya çizer. Görünüp görünmeyeceğine bant kendisi karar verir: onay
yöneticisinde geçerli politika sürümü için geçerli bir karar olmadığı sürece görünür, ziyaretçi seçim yapınca kapanır
(Customize tercih panelini açar: geniş ekranda pencere, telefonda alttan çekmece). Kategorileri, politika sürümünü ve
politika bağlantısını burada değil, onay yöneticisinde (`configureConsent`) ayarla.

## Seçenekler

Seçenekler bandın prop'larıdır; her metin isteğe bağlıdır ve verilmezse hazır, çevrilmiş metne düşer:

- `title` — başlık. Varsayılan "Cookies and privacy".
- `text` — gövde metni: senin hukuki ifaden.
- `policyLabel` — politika bağlantısının metni (onay yöneticisinde `policyHref` varsa görünür).
- `labels` — düğmelerin ve tercih panelinin metinleri (`reject`, `customize`, `accept`, `save`, …).
- `customize` — `false` Customize düğmesini gizler. Reject ve Accept her zaman kalır.
- `always` — bir karar kayıtlıyken bile gösterir (demolar için).

Her metin bir dize ya da dize döndüren bir işlev olabilir.

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

export const SiteLayout = () =>
  <Layout features={{
    consent: {
      title: "Your privacy",
      text: "We use cookies to run the site and, if you agree, to measure visits.",
      labels: { reject: "Only necessary", accept: "Allow all" },
    },
  }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- Bandın betikleri kendiliğinden engelleyeceğini sanmak: yalnızca seçimi kaydeder. Onay gerektiren bir şeyi yüklemeden
  önce onay yöneticisine bak (ya da gömmeleri `ConsentGate` ile sar).
- Özellik açıkken uygulamada bir de `<ConsentBanner />` çizmek: iki bant görünebilir.
