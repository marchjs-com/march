`connectionFeature`, `features={{ connection: … }}`'un arkasındaki hazır düzen özelliğidir: tarayıcı çevrimdışıyken bir
sayfa köşesinde küçük bir uyarı rozeti ("You are offline") belirir ve ekran okuyucu bunu duyurur. Bağlantı geri gelince
rozet kaybolur. Bir kaydın neden başarısız olduğunu ya da sayfanın neden yüklenmediğini insanlar merak etmeden söyler.
Varsayılan olarak kapalıdır.

## Ne zaman kullanılır

- Sunucuyla konuşan (formlar, panolar, sohbet) ve telefon gibi güvenilmez ağlarda kullanılabilen uygulamalar.
- Tamamen çevrimdışı çalışıp sonra eşitleyen bir uygulama: yine isteyebilirsin, daha yumuşak bir `label` ile
  ("Çevrimdışı çalışılıyor").

## Nasıl çalışır

Durum tarayıcıdan gelir: başta `navigator.onLine`, sonra pencerenin `online` ve `offline` olayları. Özellik başlarken
köşeye hemen bir canlı bölge (`role="status"`, `aria-live="polite"`, çevrimiçiyken gizli) koyar; böylece başka bir şey
yüklenmeden önce bile çevrimdışı olmak duyurulur. İlk boyamadan sonra `Badge` bileşeni kendi parçasında yüklenir;
çevrimdışıyken bölge, noktalı ve uyarı tonunda bir `Badge` içinde etiketi gösterir. Bölgenin sırası -10'dur; çoğu
denetimden köşenin kenarına daha yakındır. Özellik durunca dinleyiciler ve rozet kaldırılır.

`navigator.onLine` yalnızca cihazın bir ağı olup olmadığını söyler; sunucuya ulaşılamazken de `true` olabilir. "Sunucu
çalışmıyor" mesajları için kendi hata durumunu göster.

## Seçenekler

- `corner` — rozetin durduğu köşe. Varsayılan `"top-end"`.
- `label` — metin. Varsayılan "You are offline", çevrilir.

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

export const App = () =>
  <Layout features={{ connection: { label: "No connection. Changes will be saved when you are back online." } }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- Bozuk bir API'yi yakalamak için buna güvenmek: yalnızca tarayıcının ağ durumunu yansıtır.
- Kalabalık bir köşeye koymak (başa dön ve görüş düğmeleriyle `bottom-end`): köşe sıkışır. Varsayılan `top-end`'i ya da
  boş bir köşeyi kullan.
