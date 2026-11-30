`hideConsentBanner()`, `ConsentBanner`'ı kapatır. Banner onu her seçimden sonra kendisi çağırır (Reject all, Accept all ya
da tercihler panelinde kaydetmek); uygulama kodunda nadiren ihtiyacın olur. Argüman almaz, bir şey döndürmez.

## Nasıl çalışır

İki şey yapar: `showConsentBanner()`'ın koyduğu "zorla" bayrağını kapatır ve bandın hangi saklı karar (izin kaydı) için
kapatıldığını hatırlar. Aynı kayıt saklı kaldığı sürece banner kapalı kalır; `always` ile takılan bir banner için bile.
Kayıt değişince (kişi izni geri çeker, süresi dolar, yeni bir politika `version`'ı onu geçersiz kılar ya da yeni bir seçim
kaydedilir) banner yeniden görünebilir. Yani gizlemek karar vermek değildir: işlev izin yöneticisine hiçbir şey kaydetmez
ve `consent.has(...)`'in döndürdüğünü değiştirmez.

Bandı kendi düğmenden kapatmak için kullan; örneğin banner'ı `inline` gömen bir sayfadaki özel bir "Şimdi değil" denetimi. Bunun kurallarına göre geçerli bir seçim olup olmadığını düşün: karar vermeden kapatılmış banner, her
isteğe bağlı kategori için yine de "izin yok" demektir.

## Örnek

```tsx
import { hideConsentBanner } from "march/managers/consent/ui";

// a "Not now" button for a banner mounted with `inline`: close it without recording a decision
const NotNow = () => <button on:click={hideConsentBanner}>Not now</button>;
```

## Dikkat edilecekler

- Karar kaydetmez. Tek başına `hideConsentBanner()` sonrası `consent.decided()` hâlâ false'tur ve isteğe bağlı kategoriler
  kapalıdır.
- `consent.rejectAll()` / `acceptAll()` / `save()` bandı zaten gizler, çünkü artık geçerli bir karar vardır; bunlardan sonra
  `hideConsentBanner()` çağırman gerekmez (yalnızca `always` banner açık kalır).
- Takılı `ConsentBanner` yoksa yalnızca iç durumu değiştirir; görünür bir şey olmaz.
