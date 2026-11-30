`openConsentPreferences(texts?)`, ayrıntılı gizlilik tercihleri panelini açar: her izin kategorisi için bir kart; her kartta
bir açıklama ve bir anahtar. Kişi bir seçim kaydettiyse `true`, panel kapatıldıysa `false` ile çözülen bir Promise döndürür.
Banner'ın "Customize" düğmesi onu çağırır; gate'in "Preferences" düğmesi de; sen de bir "Gizlilik ayarları" menü
girdisinden çağırırsın.

## Parametreler

- `texts` (isteğe bağlı) — `{ title?, text?, policyLabel?, labels? }`, banner'la aynı `ConsentTexts`. Panel `title`
  (varsayılan "Privacy preferences"), `policyLabel` ve `labels`'ı (`lead`, `reject`, `save`, `accept`, `alwaysOn`, `withdraw`,
  `saved(date, version)`) kullanır.
- `Promise<boolean>` döndürür.

## Nasıl çalışır

Panel geniş ekranlarda bir Dialog, telefonlarda alttan bir Drawer'dır (viewport yöneticisi yalnızca burada içe aktarılır;
böylece banner onu taşımaz). İçeriği:

- kısa bir giriş paragrafı ve (`configureConsent({ policyHref })` ayarlıysa) politika bağlantısı;
- yöneticideki her kategori için bir kart. Zorunlu kategoriler (`necessary`) açık ve kilitlidir, "Always on" notuyla; diğerleri
  mevcut seçimlerden başlar;
- bir karar saklıysa, "Saved on <tarih> (policy version <v>)" satırı ve `consent.withdraw()`'ı çağırıp `true` ile kapanan
  **Withdraw consent** düğmesi;
- üç düğme: **Reject all** ve **Accept all** o seçimi hemen kaydeder, **Save choices** anahtarları olduğu gibi kaydeder.
  Her biri paneli `true` ile kapatır.

Anahtarlar yalnızca bir taslağı değiştirir; düğmelerden birine basılana dek hiçbir şey kaydedilmez. Kapatmak (Esc, kapat
düğmesi, dışarı tıklamak) saklı kararı olduğu gibi bırakır ve `false` ile çözülür.

## Örnek

```tsx
import { openConsentPreferences } from "march/managers/consent/ui";

// a "Privacy settings" entry in a menu or footer
async function onPrivacySettings() {
  const saved = await openConsentPreferences({ title: "Your privacy" });
  if (saved) showToast("Your choices were saved.");
}
```

## Dikkat edilecekler

- Sonuç kişinin kaydedip kaydetmediğini söyler, ne seçtiğini değil; seçimleri `consent.choices()` ya da `consent.has(...)`'tan oku.
- Geri çekmek de `true` ile çözülür: saklı kayıt değişti.
- Panel takılı bir `ConsentBanner` gerektirmez; her yerden açılabilir. Onunla yalnızca bandın kendi durumu kapanır.
