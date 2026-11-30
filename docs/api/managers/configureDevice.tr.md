`configureDevice`, cihaz yöneticisinin bir telefonu ya da bilgisayarı "düşük donanımlı" saymak için kullandığı iki
eşiği ayarlar. Cihaz yöneticisi (`device()`) donanımın ve tarayıcının neler yapabildiğini bildirir: dokunma noktaları,
bellek, işlemci çekirdeği, piksel oranı, ağ kalitesi, pil ve desteklenen özelliklerin listesi. `lowEnd()` bellek ve
çekirdek sayısını tek bir evet/hayır cevabına çevirir; bu fonksiyon da sınırın nerede olduğunu belirler.

## Ne zaman kullanılır

- Ağır efektleri kapatmak için `device().lowEnd()` kullanıyorsunuz ve yerleşik sınır (2 GB ya da 2 çekirdek)
  uygulamanıza uymuyor. Bir 3D editör 4 GB'lık telefonu bile "düşük" sayabilir; bir metin uygulaması umursamayabilir.
- `slowNetwork()`, `supports()`, `battery()` ve diğer yöntemler için gerekmez: onların seçeneği yoktur.
- Yerleşim sinyalleri (kırılma noktaları, karanlık mod, işaretçi türü) için `viewport()` kullanılır; cihaz yöneticisi
  "bu makine ağır işi kaldırır mı" sorusunu, viewport yöneticisi "ekran ne kadar büyük" sorusunu yanıtlar.

## Nasıl çalışır

March'taki her yönetici uygulama genelinde tek bir örnektir ve ilk kullanımda oluşur. `configureDevice(config)` verdiğiniz
değerleri mevcut seçeneklerle birleştirir ve çalışan örneği kapatır (dinleyicileri kaldırılır). Sonraki `device()`
çağrısı yeni seçeneklerle taze bir örnek üretir. Uygulama başlarken, ilk `device()` çağrısından önce bir kez çağırın.

## Parametreler

- `config.lowMemory` — GB cinsinden sayı. Tarayıcı en fazla bu kadar bellek bildiriyorsa (`navigator.deviceMemory`)
  `lowEnd()` `true` olur. Varsayılan `2`. Belleği bildirmeyen tarayıcılar (Firefox, Safari) bunu hiç tetiklemez.
- `config.lowCores` — işlemci çekirdeği sayısı. `navigator.hardwareConcurrency` en fazla bu kadarsa `lowEnd()` `true`
  olur. Varsayılan `2`.

İki alan da isteğe bağlıdır; yalnız değiştirdiğinizi verin. Koşullardan biri (az bellek ya da az çekirdek) tek başına
`lowEnd()` değerini true yapar.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureDevice, device } from "march/managers";

// Treat anything up to 4 GB as low end for this heavy 3D app
configureDevice({ lowMemory: 4 });

const quality = () => (device().lowEnd() ? "low" : "high");
```

## Sık yapılan hatalar

- Bir bileşen `const d = device()` ile nesneyi zaten sakladıktan sonra çağırmak. O değişken kapatılmış örneği gösterir;
  nesneyi saklamak yerine ihtiyaç duyduğunuz yerde `device()` çağırın.
- Safari ya da Firefox'ta `lowEnd()` değerinin true olmasını beklemek: bu tarayıcılar `deviceMemory` bilgisini
  gizler, yalnız çekirdek sayısı tetikleyebilir.
