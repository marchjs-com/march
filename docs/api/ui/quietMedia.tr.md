`quietMedia()` şu soruyu yanıtlar: "ağır ve yalnızca süs amaçlı medya şu an kapalı mı kalmalı?". Kişi sisteminden daha
az hareket istediyse (`prefers-reduced-motion: reduce`), veri tasarrufunu açtıysa (`Save-Data`) ya da 2G düzeyinde bir
bağlantıdaysa `true` döndürür. `Overlay` bunu arka plan videolarını atlamak (afiş kalır) ve canlandırılan canvas'ları
yalnız bir kez çizmek için kullanır. Kendi kodunda da aynı biçimde, bant genişliği, pil ya da dikkat harcayan ve temel
bir şey katmayan bir işi başlatmadan önce kullan: kendiliğinden oynayan arka plan videosu, parçacık animasyonu, büyük
bir süs indirmesi.

## Dönüş değeri

Çağrıldığı anda şunlardan biri doğruysa `true`, değilse `false`:

- `matchMedia("(prefers-reduced-motion: reduce)")` eşleşiyor;
- `navigator.connection.saveData` true;
- `navigator.connection.effectiveType` `"2g"` ya da `"slow-2g"`.

Ağ Bilgisi API'si (`navigator.connection`) yalnız Chromium tabanlı tarayıcılarda vardır; diğerlerinde yalnız
azaltılmış hareket denetimi geçerlidir. Tarayıcı dışında (testler, sunucuda çizim) `false` döndürür.

## Örnek

```tsx
import { quietMedia, Picture, Media } from "march/ui";

// a decorative intro clip that falls back to a still image
function Intro() {
  if (quietMedia()) return <Picture src="/media/intro.jpg" alt="" width={1280} height={720} />;
  return <Media src="/media/intro.webm" kind="video" poster="/media/intro.jpg" controls={false} muted loop autoplay />;
}
```

## Sık yapılan hatalar

- Canlı olmasını beklemek: düz bir işlevdir, sinyal değildir. Ayarları çağrıldığında okur; oluşturulurken bir kez
  karar veren bir bileşen yeniden oluşturulana kadar o kararı korur.
- Kişilerin ihtiyaç duyduğu içeriği gizlemek için kullanmak: yalnız süs içindir. Bilgi herkese ulaşmalıdır.
- Onu tek azaltılmış hareket denetimi saymak: CSS animasyonları da `@media (prefers-reduced-motion: reduce)`'a
  kendileri uymalıdır.
