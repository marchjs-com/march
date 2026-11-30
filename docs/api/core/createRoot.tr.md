`createRoot(fn, parent?)` yeni bir sahiplik kapsamı (ownership scope) oluşturur: `fn` çalışırken yaratılan her etkiye
(effect), computed'a, alt bileşene ve temizliğe sahip olan; `fn`'e verilen `dispose` fonksiyonuyla hepsini birden atabilen
bir yer. `fn`'in döndürdüğünü döndürür.

## Zihinsel model: sahipler (owner)

March'taki her etkinin ve computed'ın bir *sahibi* vardır: oluşturulduğu anda etkin olan kapsam. Bileşen bir sahiptir; her
etki çalışması da öyle. Bir sahip atıldığında (bileşen kaldırılır, etki yeniden çalışır) sahip olduğu her şey önce atılır:
iç içe etkiler durur, `onCleanup` geri çağrıları çalışır, olay dinleyicileri kaldırılır. March, abonelikleri sizin
takip etmenize gerek kalmadan sızıntıyı böyle önler.

Bileşenin içinde çalışan kod otomatik olarak bir sahibin içindedir. Bir sahibin *dışında* çalışan kodun (betik, test,
zamanlayıcı, uzun ömürlü singleton) sahibi yoktur; etkilerini kimse temizlemez. `createRoot` bir sahip sağlar.

## Ne zaman kullanılır

- Reaktif kod kurup sonra yıkmak isteyen test ya da betik: `createRoot((dispose) => { …; dispose(); })`.
- İçinde etkiler olan, modül düzeyinde oluşturulan store ya da servis; onları durdurma yoluna ihtiyacınız varsa.
- `render()` dışında `h()` ile elle arayüz kurmak.
- Uygulamayı kendiniz bağlamak: `render()` bunu zaten yapar.
- Bileşen ya da etki içinde gerekmez; zaten bir sahibin içindesiniz.

## Nasıl çalışır

- `fn(dispose)` hemen çalışır. Çalışırken geçerli sahip yeni köktür ve *hiçbir hesaplama izlemez*; yani `fn` içinde sinyal
  okumak `createRoot`'u çağıranı aboneye çevirmez.
- Gövde bir `batch` içinde çalışır; içeride oluşturulan ya da tetiklenen etkiler `fn` döndükten sonra bir kez çalışır.
- Varsayılan olarak kök, geçerli sahibin çocuğudur (`parent` varsayılanı odur): o sahip atılınca kök de `dispose`
  çağırmasanız bile atılır. Tamamen bağımsız, siz `dispose` çağırana kadar yaşayan kök için `parent` olarak `null` verin.
- `dispose()` temizlikleri çalıştırır ve içerideki etkileri, computed'ları ve alt bileşenleri oluşturulma sırasının tersine
  durdurur. İki kez çağırmak zararsızdır.

## Parametreler

- `fn` — `(dispose) => T`, kök içinde çalışacak iş.
- `parent` — bağlanılacak sahip. Varsayılan: geçerli sahip. `null`: ebeveyn yok.

## Dönüş değeri

`fn`'in döndürdüğü değer.

## Örnek

```tsx
import { createRoot, signal, effect, onCleanup } from "march";

const count = signal(0);

const stop = createRoot((dispose) => {
  effect(() => {
    const id = setInterval(() => count.update((n) => n + 1), 1000);
    onCleanup(() => clearInterval(id)); // runs when the root is disposed
  });
  return dispose;
});

// later: stops the interval and the effect
stop();
```

## Sık yapılan hatalar

- Hiçbir sahibin altında etki oluşturup asla atmamak: sayfanın ömrü boyunca çalışmaya (ve verisini yaşatmaya) devam ederler.
  Onları bir kök altında oluşturun ve kökü atın.
- Kökün, onu oluşturan bileşenden uzun yaşamasını isterken `parent` olarak `null` vermeyi unutmak: varsayılan olarak o
  bileşenle birlikte atılır.
- `fn` içinde doğrudan sinyal okuyup izlenmesini beklemek: kök hiçbir zaman izlemez. `effect` kullanın.
