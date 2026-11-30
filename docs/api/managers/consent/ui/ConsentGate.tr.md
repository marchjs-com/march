`ConsentGate`, bir içeriği kişi bir izin kategorisine onay verene kadar gizli tutar ve bu arada, izni oracıkta verebilen
küçük bir yer tutucu gösterir. Kendi çerezlerini koyan üçüncü taraf gömmeler (harita, video, sosyal ağ parçacığı) için
yapılmıştır: izinden önce onlar hiç oluşturulmaz; yani diğer sağlayıcıdan hiçbir şey yüklenmez.

## Ne zaman kullanılır

- `"thirdParty"` gibi bir kategori gerektiren başka bir sağlayıcının gömmesi ya da parçacığı: etrafında **ConsentGate**.
- Yalnızca izinle çalışması gereken kod (arayüz değil), örneğin analitik: `consent.whenGranted(...)` ya da
  `consent.gate(fn)`.
- Genel olarak izin istemek: **ConsentBanner**. Gate, insanların ancak sonra isteyeceği içerik için onu tamamlar.

## Nasıl çalışır

`ConsentGate` reaktif olan `consent.has(category)`'yi okur. Kategori verilmişken `children`'ı çizer; değilse bir cümle ve iki
düğmeli küçük bir kart olan yer tutucuyu çizer:

- **Allow**, mevcut seçimleri bu kategori açık olarak kaydeder (`consent.save({ ...choices, [category]: true })`); diğer
  kategoriler durumunu korur. Gate sayfayı yenilemeden hemen içeriğe geçer.
- **Preferences** tam tercihler panelini açar (`openConsentPreferences`). `preferences={false}` ile gizle.

Denetim reaktif olduğundan, izni sonradan geri çekmek (`consent.withdraw()`) içeriği yeniden yer tutucuyla değiştirir ve alt
öğeler yeniden kaldırılır. `children` yalnızca gate açıkken kurulur. Kategori yöneticide var olmalıdır (yerleşikler
`necessary`, `preferences`, `analytics`, `marketing`, `thirdParty`); bilinmeyen bir id için `consent.has` false olur ve
içerik hiç görünmez.

## Prop'lar

- `category` — zorunlu: içeriğin gerektirdiği izin kategorisinin id'si.
- `children` — izin verilince gösterilecek içerik.
- `label` — yer tutucu cümlesi (metin ya da işlev). Varsayılanı, içeriğin başka bir sağlayıcıdan geldiğini ve izin verilene
  kadar kapalı kalacağını söyler.
- `labels` — `allow` ve `preferences` düğmelerinin ve açtığı panelin metinleri (banner'la aynı `ConsentLabels`).
- `preferences` — Preferences düğmesini göster (varsayılan true).
- `class` — yer tutucuya.

## Örnek

```tsx
import { ConsentGate } from "march/managers/consent/ui";

function Contact() {
  return <section>
    <h2>Find us</h2>
    {/* the map iframe is not created, and nothing is requested from the provider, until "thirdParty" is allowed */}
    <ConsentGate category="thirdParty" label="The map is provided by another service and stays off until you allow it.">
      <iframe src="https://maps.example.com/embed?q=Izmir" title="Map" loading="lazy" />
    </ConsentGate>
  </section>;
}
```

## Erişilebilirlik ve klavye

Yer tutucu, gerçek düğmeleri olan bir `note`'tur (statik, tamamlayıcı bölge); Tab Allow ve Preferences'a ulaşır. İçerik
belirince odak taşınmaz; gömmelere kendi erişilebilir `title`'larını ver.

## Sık yapılan hatalar

- Gömmeyi gate'in dışına koyup CSS ile gizlemek: sağlayıcıya istek yine gider. Yalnızca gate içindeki alt öğeler koşullu
  oluşturulur.
- `configureConsent({ categories })` ile hiç kaydedilmemiş bir kategori kullanmak.
- "Allow"un her şeyi kabul edeceğini beklemek: yalnızca `category`'yi verir, gerisini olduğu gibi bırakır.
