`configureLocation`, kullanıcının konumunu okurken varsayılan doğruluğu, bekleme süresini ve önbellek yaşını ayarlar.
Konum yöneticisi (`locator()`) tarayıcının coğrafi konumunu sarar: son konumu, bir durumu ve bir hatayı sinyal olarak
tutar; tek ölçüm için `locate()`, hareketi izlemek için `watch()`, metre cinsinden mesafe için `distanceTo()` sunar.
`locate()` ya da `watch()` çağırmadığınız sürece hiçbir şey istemez.

## Ne zaman kullanılır

- Harita ya da teslimat uygulaması için GPS düzeyinde doğruluk (`highAccuracy: true`) gerekiyorsa ya da daha kısa
  beklemek istiyorsanız.
- Tek bir çağrı için farklı değerler gerekiyorsa yeniden yapılandırmayın: `locate(opts)` / `watch(opts)` içine verin.

## Nasıl çalışır

`configureLocation(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (süren izleme durur, saklanan konum
unutulur). Sonraki `locator()` çağrısı yeni bir örnek kurar. Konum istekleri yine izin yöneticisinden geçer:
`geolocation`'a bir onay kategorisi bağlıysa ve kişi kabul etmediyse `locate()` `"blocked"` ile reddedilir, tarayıcı
sormaz bile.

## Parametreler

- `config.highAccuracy` — `true`, mümkünse GPS ister: daha hassas, daha yavaş, daha çok pil. Varsayılan `false`.
- `config.timeout` — bir ölçüm için beklenecek ms; aşılırsa durum `"timeout"` olur. Varsayılan `15000`.
- `config.maxAge` — bu kadar ms'ye kadar eski önbellekli konum yeniden ölçmeden kabul edilir. Varsayılan `60000`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { configureLocation, locator } from "march/managers";

configureLocation({ highAccuracy: true, timeout: 10_000, maxAge: 0 });

// Must start from a click: browsers ignore prompts without a user action
const find = async () => {
  const p = await locator().locate();
  console.log(p.lat, p.lng, locator().distanceTo({ lat: 41.01, lng: 28.97 }));
};
```

## Sık yapılan hatalar

- `locate()`'i sayfa yüklenirken çağırmak: tarayıcı istemi engellenir ya da yok sayılır; bir tıklamadan çağırın.
- Yavaş cihazda hareket eden kullanıcıyı izlerken `maxAge: 0` vermek: her güncelleme yeni ölçümü bekler.
- İzleme sürerken yeniden yapılandırmak: izleme sessizce durur; yeniden başlatın.
