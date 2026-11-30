`previewFrame(src, title, className)` yalnızca kendi sitenin sayfalarını gösterebilen bir `<iframe>` oluşturur.
**DevicePreview** `src` sayfasını bununla çizer; aynı güvenli çerçeveye ihtiyaç duyan araç yazarları için dışa
açılmıştır. March'ın `h()`'si ve JSX hiçbir zaman `<iframe>` elementi oluşturmaz; bu yüzden kütüphanede çerçevenin
yapıldığı tek yer bu işlevdir ve kuralı o uygular: kaynağı (origin) sayfanınkinden farklı her adres `about:blank` ile
değiştirilir.

## Ne zaman kullanılır

- March uygulamalarında nadiren çağırırsın: bunun yerine DevicePreview'e `src` ver; o, çerçevelenen sayfaya dokunma ve
  cihaz olaylarını da bağlar.
- Kendi önizleme ya da inceleme bileşeninde bu sitenin çerçeveli bir sayfasına (tek başına çizilmiş bir yol, bir baskı
  görünümü) reaktif bir adresle ihtiyaç duyduğunda kullan.
- Başka bir sitenin sayfasını göstermenin March yolu yoktur: kural bilinçlidir.

## Parametreler

- `src` — adres; bir metin ya da erişimci (`() => $path`). Göreli adresler geçerli sayfaya göre çözülür. `undefined`,
  geçersiz bir adres ya da başka bir kaynak `about:blank` verir.
- `title` — çerçevenin erişilebilir başlığı; metin ya da erişimci. Ekran okuyucular çerçeve için bunu okur.
- `className` — elemente yazılan sınıf (sınıf nesnesi değil, düz bir metin).

## Dönüş değeri

`HTMLIFrameElement`. Çağıran bileşenin sahip olduğu bir etki, `src` ve `title`'ı erişimcilerle eşit tutar; `src`
yalnızca çözülmüş adres gerçekten değişince yazılır, böylece çerçeve ilgisiz güncellemelerde yeniden yüklenmez. Elementi
kendin ekle ya da bir bileşenden döndür.

## Örnek

```tsx
import { previewFrame } from "march/ui";

function RouteFrame(props: { path: string }) {
  // reloads only when the resolved address changes; other origins stay blank
  const frame = previewFrame(() => props.path, () => `Preview of ${props.path}`, "route-frame");
  return <div class="route-frame-box">{frame}</div>;
}
```

## Sık yapılan hatalar

- `"https://example.com"` verip boş bir çerçeve görmek: başka kaynaklar bilerek reddedilir.
- Bir bileşenin ya da kökün dışında çağırmak: etkinin sahibi olmaz ve hiç temizlenmez.
