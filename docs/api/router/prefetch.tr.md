`prefetch(to)` bir sayfanın ihtiyaç duyduğu dosyaları çalıştırmadan indirir; böylece sonradan açmak hızlı olur. Ucuz
türden bir ısıtmadır: yalnızca ağ kullanılır, sayfa kodu çalışmaz ve bellekte hiçbir şey oluşturulmaz.

## Ne zaman kullanılır

- Kullanıcının büyük olasılıkla sıradaki sayfaya gideceğini biliyorsun (sihirbazın "İleri" adımı):
  **prefetch("/step-2")**.
- Bağlantıların üzerine gelince, odaklanınca, görünüre girince ve boştayken önceden indirilmesini zaten
  `<Link prefetch="…">` yapar; sıradan bağlantılar için buna gerek yok.
- Sayfanın modülünün yüklenip çalıştırılmaya hazır olmasını istiyorsun (örneğin bir animasyondan önce): `preload(to)`.

## Nasıl çalışır

`to` bir rota yoludur (tam URL değil). Eşleşen rotayı bulur; tembel rota için sayfa yükleyicisini ve düzenlerinin
yükleyicilerini toplar. `march build`'in yapı manifestosu üzerinden, gereken her parça için tek turluk
`<link rel="modulepreload">` ekler; tarayıcı bunları paralel indirir. Bir parça manifestoda yoksa (geliştirme
sunucusu, testler) `preload(to)`'ya düşer. Yönlendirici yoksa, rota eşleşmezse, rota doğrudan `component` olarak
verilmişse (indirilecek bir şey yoktur) ya da kullanıcıda Save-Data açıksa veya bağlantı yavaşsa hiçbir şey yapmaz. Bir
şey döndürmez ve bilinmeyen rota için hata fırlatmaz.

## Örnek

```tsx
import { prefetch, navigate } from "march/router";
import { Button } from "march/ui";

function Step1(props: { valid: () => boolean }) {
  return <Button
    variant="primary"
    // start downloading the next step as the pointer approaches
    on:pointerenter={() => prefetch("/checkout/payment")}
    on:click={() => navigate("/checkout/payment")}
  >Continue</Button>;
}
```

## Sık yapılan hatalar

- Tam URL vermek: `navigate`'teki gibi rota yolunu ver (`"/users/7"`).
- Sonrasında sayfanın çalışmaya hazır olmasını beklemek: yalnızca indirilir. Bunun için `preload` kullan.
