`locator()` konum yöneticisini döndürür: kişinin coğrafi konumu bir sinyal olarak. Tarayıcının Geolocation API'sini sarar;
kendiliğinden güncellenen `position()`, `status()` ve `error()` ile tek seferlik `locate()`, sürekli `watch()` ve bir
uzaklık yardımcısı verir. `locate()` ya da `watch()` çağırana kadar hiçbir şey istenmez: tarayıcının izin penceresi ancak
o zaman çıkar; bu yüzden onları sayfa yüklenirken değil bir tıklamadan ("Yakındaki mağazaları bul") çağırın.

## Ne zaman kullanılır

- "Yakınımda" özellikleri: en yakın mağaza, bulunulan yerin hava durumu, kullanıcıya ortalanmış harita.
- Hareketi izlemek: bir teslimat ya da navigasyon ekranı açıkken `watch()`.
- Kullanıcı olmadan iki rastgele nokta arası uzaklık için `distance(a, b)` fonksiyonunu kullanın.

## Nasıl çalışır

Yönetici tembel oluşturulan tek bir örnektir. `navigator.geolocation`'ı okur; yoksa `status()` `"unsupported"` olur. Her
istekten önce izin yöneticisine sorar (`permissions().consented("geolocation")`): uygulamanızda konumu engelleyen bir
onay kategorisi varsa istek yapılmaz ve durum `"blocked"` olur. İstekten sonra izin durumunu tazeler; arayüzün diğer
parçaları böylece eşgüdümlü kalır.

`status()` şunlardan biridir: `"idle"`, `"locating"`, `"watching"`, `"denied"` (kişi hayır dedi), `"blocked"` (onay),
`"unavailable"`, `"timeout"`, `"unsupported"`. `position()` `{ lat, lng, accuracy, altitude, heading, speed, at }` ya da
`null`'dır; `accuracy` metre cinsindendir, `heading` ve `speed` yalnızca hareket sırasında dolar. `error()` son hata
iletisidir.

## Metotlar

- `locate(opts?)` — tek bir konum. `Position` ile çözülür; ileti olarak durumu taşıyan bir `Error` ile reddedilir
  (`"denied"`, `"timeout"`, `"unavailable"`, `"blocked"`, `"unsupported"`).
- `watch(opts?)` — değişiklikleri izler; `stop()` döndürür. Zaten izleniyorsa aynı `stop`'u döndürür. Reddedilme izlemeyi
  bitirir.
- `stop()`, `watching()`, `position()`, `status()`, `error()` — reaktif okumalar.
- `distanceTo(to, from?)` — mevcut konumdan (ya da `from`'dan) metre cinsinden; konum yokken `NaN`.

Seçenekler (`configureLocation` ya da çağrı başına): `highAccuracy` (varsayılan false; GPS, daha yavaş, daha çok pil),
`timeout` (15 000 ms), `maxAge` (60 000 ms; bu kadar eski önbellek konumu kabul edilir).

## Örnek

```tsx
import { locator } from "march/managers";
import { Button } from "march/ui";

export function NearestStore() {
  const loc = locator();

  async function find() {
    try {
      await loc.locate({ highAccuracy: true });
    } catch {
      // loc.status() says why: "denied", "timeout", ...
    }
  }

  return (
    <div>
      <Button on:click={find} loading={() => loc.status() === "locating"}>Find stores near me</Button>
      <If when={() => loc.position()}>
        <p>{() => { const p = loc.position()!; return `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)} (±${Math.round(p.accuracy)} m)`; }}</p>
      </If>
      <If when={() => loc.status() === "denied"}><p>Location is off for this site.</p></If>
    </div>
  );
}
```

## Sık yapılan hatalar

- `locate()`'i sayfa yüklenirken çağırmak: tarayıcılar izin penceresini bastırabilir ya da kişi reddeder; bir kullanıcı
  eyleminden başlatın.
- `locate()` reddini ele almamak. Her zaman yakalayın ve bir çıkış yolu gösterin.
- Bileşen dışında başlatılan `watch()` için `stop()` çağırmayı unutmak: GPS açık kalır.
