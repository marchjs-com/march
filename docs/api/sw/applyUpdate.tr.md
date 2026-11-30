`applyUpdate()`, uygulamayı service worker'ın indirip beklettiği yeni sürüme geçirir. Yeni bir derleme yayınlandığında
tarayıcı yeni worker'ı arka planda kurar ama sayfayı eski sürümde tutar; böylece ziyaretçi iş ortasında başka sürüme
geçirilmez. `registerServiceWorker`'ın `onUpdate` geri çağrısı yeni sürümün beklediğini bildirir; `applyUpdate()` ise
"Yeniden yükle" düğmenin onu almak için çağırdığı fonksiyondur.

## Ne zaman kullanılır

- "Yeni sürüm hazır" diyen bir bildirim, şerit ya da ayar düğmesi: tıklama işleyicisi olarak **applyUpdate**.
- Uygulanacak bir şey olup olmadığını öğrenmek: **swState**'i (`"update"`) oku ya da `onUpdate` kullan.

## Nasıl çalışır

`registerServiceWorker` ile yapılan kaydın bekleyen worker'ını arar. Yoksa (kayıt yok ya da bekleyen yok) hiçbir şey
yapmaz. Varsa bir bayrak kurar ve o worker'a `"march:skip-waiting"` mesajını gönderir; worker hemen etkinleşir. Tarayıcı
sayfanın yeni bir denetleyicisi olduğunu bildirince March sayfayı bir kez yeniden yükler; ziyaretçi yeni sürümle devam
eder. Bu yenilemede kaydedilmemiş durum kaybolur: önce taslakları kaydet ya da düğmeyi yalnızca güvenli olduğunda sun.

## Dönüş değeri

Yok. Etkisi, kısa süre sonra gelen yeniden yüklemedir.

## Örnek

```tsx
import { applyUpdate, swState } from "march/sw";
import { Button } from "march/ui";

function UpdateBanner() {
  // shown only while a new version waits (swState is a signal)
  return (
    <If when={() => swState() === "update"}>
      {() => <Button variant="primary" on:click={applyUpdate}>Update and reload</Button>}
    </If>
  );
}
```

## Sık yapılan hatalar

- Bekleyen bir şey yokken çağırmak: sessizce hiçbir şey yapmaz; önce `swState() === "update"` kontrol et.
- Kullanıcı bir formun ortasındayken çağırmak: sayfa yeniden yüklenir.
