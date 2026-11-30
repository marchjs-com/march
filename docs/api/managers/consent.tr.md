`consent`, uygulamanın ziyaretçinin neyi kabul ettiğine dair belleğidir. Çerez ve veri yasaları (Avrupa'da GDPR,
Türkiye'de KVKK) analitik, reklam ya da gömülü üçüncü taraf içerik gibi isteğe bağlı şeylerin kişi evet diyene kadar
kapalı kalmasını ve kişinin bunu geri alabilmesini ister. `consent` bu kararı saklar (hangi kategoriler, hangi politika
sürümü, ne zaman ve nasıl), kodunuzun geri kalanına sinyal ve olay olarak bildirir ve kategori verilene kadar kodun
çalışmasını engelleyen kapılar sunar. Yalnız durumu tutar; banner ve tercih paneli `march/managers/consent/ui` içindedir
(`ConsentBanner`, `ConsentGate`).

## Ne zaman kullanılır

- Analitik göndermeden, izleyici başlatmadan, günlük göndermeden ya da harita/video gömmeden önce: bir kategoriyi
  denetleyin ya da kapıyla (gate) sarın.
- Bir şablon parçasını onaya göre göstermek ya da gizlemek için: `consent:` niteliği.
- Kategorileri, politika sürümünü ya da saklama yerini değiştirmek için: `configureConsent(...)`.
- Hukuki metin ve kategori seçimi sizin ve avukatınızındır; March yalnız çerçeveyi sağlar.

## Nasıl çalışır

`consent`, ilk kullanımda oluşan uygulama genelindeki yöneticiye yönlendiren tek bir nesnedir. Saklanan kayıt
`{ version, date, choices, method }` biçimindedir. Kayıt yoksa, `version` değeri ayarlıdan farklıysa (yeni politika
herkese yeniden sorar) ya da `maxAgeDays`'ten eskiyse "karar verilmemiş" sayılır. Kayıt `localStorage`'da durur ve diğer
sekmelerde yapılan değişiklikleri izler.

Kategoriler `necessary` (hep açık), `preferences`, `analytics`, `marketing` ve `thirdParty`'dir; kendinizinkini de
tanımlayabilirsiniz. Okuma reaktiftir: bir etki ya da bağ içinde `consent.has("analytics")` cevap değişince yeniden
çalışır; yalnız o kategori değişince. Bilinmeyen kategori verilmemiş sayılır (geliştirmede uyarı verir).

## Yöntemler

- `has(category)` — verilmiş mi? Reaktif. Zorunlu kategoriler hep `true`.
- `decided()` — kişi güncel sürüm için karar verdi mi? Reaktif. Bannerı göstermek için kullanın.
- `record()`, `choices()`, `categories()`, `policyHref()` — geçerli kayıt ya da `null`, her kategorinin durumu, kategori
  listesi ve politika bağlantısı.
- `acceptAll()`, `rejectAll()`, `save(choices)` — bir karar saklar ve kaydı döner. Zorunlu kategoriler açık kalır;
  `save()` içinde olmayan kategoriler reddedilir.
- `withdraw()` — kaydı siler: isteğe bağlı kategoriler kapanır ve banner yeniden görünür.
- `on(category | "change", fn)` — o kategori değişince `fn(granted, record)` çağrılır (`"change"`: her kararda).
  `off` döner; sahibiyle birlikte kaldırılır.
- `gate(category, fn)` — `fn`'i yalnız kategori verilmişken çalıştıran, değilse `undefined` dönen fonksiyon.
- `whenGranted(category, start)` — `start`'ı şimdi ya da verilir verilmez çalıştırır; döndürdüğü temizlik, onay geri
  alınınca çalışır.
- `granted(category)` — kategori verilince çözülen bir promise.

## Örnek

```tsx
import { consent, configureConsent } from "march/managers";

configureConsent({ version: "2026-11", policyHref: "/privacy" });

const track = consent.gate("analytics", (name: string) => analytics.send(name)); // does nothing until agreed
consent.whenGranted("thirdParty", () => {
  const map = loadMap();
  return () => map.destroy(); // runs when the person withdraws
});

<section>
  <p consent:analytics={false}>Analytics is off.</p>
  <div consent:thirdParty>{mapEmbed}</div>
</section>;
```

## Sık yapılan hatalar

- Olay göndermeden önce denetlememek: `gate()` ile sarın ya da `has()` sorgulayın.
- Politika değişince `version` değerini artırmayı unutmak: eski kayıtlar geçerli kalır.
- `has()` değerini bir etki içinde değil de başlangıçta bir kez okumak: sayfa sonraki kararlara tepki vermez.
