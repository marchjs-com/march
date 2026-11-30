`rng(seed?)`, 0 (dahil) ile 1 (hariç) arasında **tekrarlanabilir** sahte rastgele sayılar üreten bir fonksiyon döndürür.
Aynı tohumla çağırdığında her seferinde, her makinede aynı dizi gelir. `fake()`'in ve mock sağlayıcının rastgele gecikme ile
hatalarının motorudur; demo verisi, testler, üretken görseller gibi "rastgele ama yinelenebilir" gereken her yerde tek
başına da işe yarar.

## Ne zaman kullanılır

- Yinelenebilir bir dizi: kararsız olmaması gereken testler, ekran görüntüleri, tohumlu demolar.
- Ad, e-posta ve liste için hazır yardımcılar: bunun üstüne kurulu `fake(seed)` kullan.
- Parola, anahtar ya da saldırganın tahmin etmemesi gereken hiçbir şey için asla: `crypto.getRandomValues` kullan.

## Nasıl çalışır

Küçük `mulberry32` üretecidir. Tohum, başlangıç durumu olarak işaretsiz 32 bit tam sayıya (`seed >>> 0`) çevrilir; dönen
fonksiyonun her çağrısı bu durumu ilerletir ve bitleri `[0, 1)` aralığında bir sayıya karıştırır. Durum kapanışın
(closure) içinde durur: her `rng(...)` çağrısı bağımsız bir üreteç verir ve aynı tohumlu iki üreteç aynı akışı üretir.
Her çağrıda bir sayı tüketildiği için çağrıların **sırasını** değiştirmek sonraki tüm değerleri değiştirir.

## Parametreler

- `seed` — herhangi bir sayı; varsayılan `1`. Kesirli ve negatif sayılar 32 bite katlanır; yani `1` ile `1.9` aynı
  tohumdur.

## Dönüş değeri

`() => number` fonksiyonu; her çağrı `[0, 1)` aralığında sıradaki değeri verir.

## Örnek

```ts
import { rng } from "march/net/mock";

const a = rng(7);
const b = rng(7);
console.log(a() === b(), a() === b());        // true true: same seed, same stream

// a reproducible dice roll
const roll = rng(2026);
const dice = () => 1 + Math.floor(roll() * 6);
const rolls = [dice(), dice(), dice()];       // always the same three numbers
```

## Sık yapılan hatalar

- `rng()` ile `rng(1)`'in farklı olmasını beklemek: varsayılan tohum 1'dir.
- Tek üreteci kod yolları arasında paylaşıp kararlı değer beklemek: ilk çağıran sayıyı alır; her yola kendi `rng(seed)`'ini ver.
- Güvenli rastgelelik saymak: değildir.
