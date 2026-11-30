`configureConsent`, onay yöneticisini kurar: kişinin verdiği çerez ve gizlilik onayı (analitik, pazarlama, üçüncü taraf
içerik…). Açılışta bir kez çağırıp hangi kategorilerin olduğunu, uygulamanın hangi politika sürümünde olduğunu, kararın
nerede saklanacağını ve ne zaman sona ereceğini söylersiniz. Seçenekler mevcut olanlarla birleşir.

## Ne zaman kullanılır

- Onay bandını göstermeden ya da herhangi bir izlemeyi kapılamadan önce: kategorileri ve sürümü tanımlayın.
- Gizlilik politikanız değiştiğinde: `version`'ı artırın; eski metne onay verenlere yeniden sorulur.
- Hukuki metinler sizindir: March çerçeveyi (kategoriler, kayıt, kapılar, arayüz) verir, politika metnini değil.

## Parametreler

`configureConsent(config: Partial<ConsentConfig>)`:

- `version` (`string`, varsayılan `"1"`): politika sürümü. Farklı sürümlü kayıtlı karar "karar verilmemiş" sayılır;
  bant yeniden gösterilir.
- `categories` (`CategoryInfo[]`, varsayılan `DEFAULT_CATEGORIES`): `{ id, title, description, required? }`. Varsayılanlar
  `necessary` (zorunlu, hep açık), `preferences`, `analytics`, `marketing`, `thirdParty`. Kendi kimliklerinizi ekleyin;
  `title` ve `description`, arayüzün çevirdiği İngilizce kaynak metindir. Listenin tamamını değiştirir.
- `storageKey` (`string`, varsayılan `"m.consent"`): kaydın tutulduğu anahtar.
- `storage` (`{ getItem, setItem, removeItem } | null`, varsayılan `localStorage`): `null` kaydı yalnız bellekte tutar;
  kişiye her yüklemede yeniden sorulur.
- `maxAgeDays` (sayı, varsayılan `365`): bundan eski kayıt "karar verilmemiş" sayılır.
- `policyHref` (`string | null`, varsayılan `null`): arayüzün gösterdiği gizlilik ya da çerez politikası bağlantısı.

## Nasıl çalışır

`consentManager.configure`'ı çağırır: seçenekler birleşir ve canlı örnek kapatılır; sonraki kullanım yeni seçeneklerle
yenisini kurar ve kayıtlı kaydı yeniden okur (kayıt depoda durduğundan kişinin kararı korunur). Kayıt; sürümü, ISO
tarihini, her kategori için seçimi ve nasıl karar verildiğini (`"all"`, `"none"`, `"custom"`) saklar.

## Örnek

```ts
import { configureConsent, DEFAULT_CATEGORIES, consent } from "march/managers";

configureConsent({
  version: "2026-11",                 // changed the policy: ask everyone again
  maxAgeDays: 180,
  policyHref: "/gizlilik",
  categories: [
    ...DEFAULT_CATEGORIES,
    { id: "research", title: "Product research", description: "Short surveys that help us improve the product." },
  ],
});

consent.has("analytics");             // false until the person agrees
```

## Sık yapılan hatalar

- `categories`'e yalnız kendi kategorinizi vermek: varsayılanlar (`necessary` dahil) kaybolur. `DEFAULT_CATEGORIES`'i
  yayın.
- Politika değişince `version`'ı değiştirmeyi unutmak: eski onay geçerli kalır.
- Kapılar çalışmaya başladıktan sonra yapılandırmak: yeniden kurulurlar; `consent`'i kullanmadan önce çağırın.
