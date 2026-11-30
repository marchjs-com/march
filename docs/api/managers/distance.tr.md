`distance(a, b)` Dünya üzerindeki iki nokta arasındaki kuş uçuşu uzaklığı metre olarak döndürür. Her nokta, derece
cinsinden düz bir `{ lat, lng }` nesnesidir. Saf bir fonksiyondur: izin, tarayıcı konumu ya da yönetici gerektirmez.

## Ne zaman kullanılır

- Yerleri yakınlığa göre sıralamak ya da süzmek için: "5 km içindeki mağazalar", "en yakın önce".
- Zaten bildiğiniz iki nokta arasındaki uzaklık için, örneğin iki arama sonucu.
- Kullanıcının mevcut konumundan uzaklık için: `locator().distanceTo(to)` aynı işi yöneticinin son konumunu başlangıç
  alarak yapar (konum yokken `NaN` döner). İki noktadan hiçbiri kullanıcı değilse `distance` kullanın.

## Nasıl çalışır

Yarıçapı 6 371 008,8 m olan bir küre üzerinde haversine formülünü kullanır. Sonuç yüzey üzerindeki en kısa yoldur
("büyük daire"); yani araç ya da yürüyüş rotası değildir ve kesin bir elipsoid modele göre yaklaşık yüzde yarıma kadar
sapabilir. "Mağaza ne kadar uzakta" ve sıralama için fazlasıyla yeterlidir.

## Parametreler

- `a` — `{ lat: number; lng: number }`, ilk nokta (derece; enlem -90..90, boylam -180..180).
- `b` — ikinci nokta, aynı biçimde.

## Dönüş değeri

Metre cinsinden bir sayı (aynı noktalar için `0`). Argümanların sırası önemli değildir. Bir koordinat sayı değilse sonuç
`NaN` olur.

## Örnek

```ts
import { distance, type GeoPoint } from "march/managers";

const user: GeoPoint = { lat: 41.0082, lng: 28.9784 }; // Istanbul

const shops = [
  { name: "Kadıköy", at: { lat: 40.99, lng: 29.03 } },
  { name: "Beşiktaş", at: { lat: 41.043, lng: 29.0 } },
];

// nearest first, with a readable label
const near = shops
  .map((s) => ({ ...s, metres: distance(user, s.at) }))
  .sort((x, y) => x.metres - y.metres)
  .map((s) => `${s.name}: ${(s.metres / 1000).toFixed(1)} km`);
```

## Sık yapılan hatalar

- Radyan vermek ya da `lat` ile `lng`'yi ters yazmak: hata çıkmaz, sonuç yanlış olur.
- Sayıyı yol mesafesi sanmak. Rota için bir yönlendirme servisi gerekir.
- GPS ölçümünün `accuracy` değerini kilometreyle kıyaslamak: ikisi de metredir.
