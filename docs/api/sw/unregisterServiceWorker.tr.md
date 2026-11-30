`unregisterServiceWorker()`, çevrimdışı önbelleği kapatır ve arkasını toplar: `registerServiceWorker`'ın kaydettiği
worker'ın kaydını siler ve March'ın oluşturduğu önbellekleri temizler. "Çevrimdışı verileri temizle" ayarı için, eski
dosyalarda takılan ziyaretçiyi kurtarmak için ya da uygulaman kullanıcının oturumunu kapatırken önbelleğe alınmış
sayfalarını tutmaması gerektiğinde kullan.

## Ne zaman kullanılır

- "Çevrimdışı verileri temizle" ayar düğmesi, oturum kapatma rutini, destek aracı: **unregisterServiceWorker**.
- Yalnızca daha yeni sürüme geçmek: **applyUpdate**; önbellek kalır.

## Nasıl çalışır

1. `registerServiceWorker`'dan tutulan kaydı siler (bu sayfa oturumunda biri kaydedildiyse; önceki bir sayfa
   oturumunda kaydedilmiş worker'a, bu oturumda yeniden kayıt yapana kadar bir şey olmaz).
2. Tarayıcının Cache Storage'ını listeler ve adı `march-` ile başlayan her önbelleği siler. Kendi önbelleklerine
   dokunulmaz.
3. `swState`'i `"off"` yapar.

Zaten yüklü sayfa çalışmaya devam eder; sonraki yükleme doğrudan ağa gider. Yeniden açmak için
`registerServiceWorker()`'ı tekrar çağır.

## Dönüş değeri

Worker kaydı silinip önbellekler temizlendiğinde çözülen bir promise.

## Örnek

```tsx
import { unregisterServiceWorker } from "march/sw";
import { Button, toast } from "march/ui";

function OfflineSettings() {
  let $busy = false;
  const clear = async () => {
    $busy = true;
    try {
      await unregisterServiceWorker();
      toast("Offline data removed");
    } finally {
      $busy = false;
    }
  };
  return <Button loading={$busy} on:click={clear}>Clear offline data</Button>;
}
```

## Sık yapılan hatalar

- Bu sayfa oturumunda kaydetmediğin bir worker'ın silinmesini beklemek: yalnızca `registerServiceWorker`'ın yaptığı
  kaydı bilir.
- Açık sayfanın değişmesini beklemek: yalnızca sonraki yüklemeler etkilenir.
