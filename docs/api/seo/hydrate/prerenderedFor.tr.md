`prerenderedFor()` tek bir soruyu yanıtlar: adres çubuğu, `march build`'in bu öğeye önceden ürettiği rotayı mı gösteriyor?
Küçüktür ve yönlendiriciye bağımlılığı yoktur; bir giriş dosyası başka bir şey yüklemeden önce bunu sorup bayat işaretlemeyi
hemen atabilir. `hydrate()` onu çağırır; kendin nadiren ihtiyaç duyarsın.

## Ne zaman kullanılır

- Yönlendirici parçası yüklenmeden önce "önceden üretilmiş HTML'i koru" ile "temizle ve çiz" arasında karar vermesi
  gereken özel bir başlatma.
- Aksi halde bu kontrolü senin yerine yapan `hydrate()`'i kullan.

## Nasıl çalışır

Önceden üretilmiş öğe `data-m-prerender` taşır: hash yönlendirmeli sayfada `"#/x"`, geçmiş (history) yönlendirmeli
sayfada `"/x"`. İşlev bu değeri `location` ile karşılaştırır:

- Hash biçimi: `location.hash`'in `#`'den sonraki kısmı (sorgu çıkarılmış) rotaya eşit olmalı; boş hash `/` sayılır.
- Yol biçimi: adreste hash rota (`#/…`) ya da `?m-path=` parametresi (404 yedeği) varsa cevap `false`'tur: bu adresler
  başka bir rotayı adlandırır. Yoksa, uygulamanın tabanı çıkarılmış yol (`appBase()`, yani alt klasördeki uygulama da
  çalışır) rotaya eşit olmalı.
- Sondaki eğik çizgi ve `/index.html` iki tarafta da yok sayılır.

Öğede `data-m-prerender` yoksa ya da `location` yoksa (sunucu) `false` döner.

## Parametreler

- `el` — önceden üretilmiş HTML tutabilecek öğe.

## Dönüş değeri

`el` içindeki içerik geçerli URL ile eşleşiyorsa `true`, değilse `false`.

## Örnek

```ts
import { prerenderedFor } from "march/seo/hydrate";

const root = document.getElementById("app")!;
if (root.hasAttribute("data-m-prerender") && !prerenderedFor(root)) {
  // The URL shows another route than the one baked into the HTML: do not let it flash
  root.replaceChildren();
}
```

## Sık yapılan hatalar

- Yönlendirici URL'yi değiştirdikten sonra çağırmak: derlenen şeyle değil, çağrı anındaki adresle karşılaştırır.
- `march build`'in işaretlediğinden farklı bir öğe vermek.
