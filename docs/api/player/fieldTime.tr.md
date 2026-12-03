`fieldTime(sec, digits?)`, saniyeyi bir düzenleme alanının gösterdiği gibi yazar: `"1:23.40"`, bir saatten sonra `"1:02:03.40"`. Altyazı düzenleyicisi bunu her ipucunun başlangıç ve bitiş alanlarında kullanır.

## Ne zaman kullanılır

- Kendi düzenleyicinizde saniyenin yüzde birini gösteren bir zaman kodu alanı için.
- Bir ipucunun yanında kesin bir zaman göstermek için (kulaktan zamanlayanlar için).
- Kesirsiz sade saat ("1:23") için `clockText()` ya da `stamp()` kullanın.

## Parametreler

- `sec`: saniye; negatif ya da sayı olmayan değerler 0 sayılır.
- `digits`: noktadan sonraki basamak, varsayılan 2. `0` bunları atar (`"1:23"`).

## Dönüş değeri

`m:ss.ff` biçiminde bir metin; dakika doldurulmaz, saniye doldurulur (`"0:05.00"`), saat yalnız gerektiğinde görünür (`"1:02:03.40"`). Yuvarlama `toFixed` ile yapılır; iki basamakla `59.999`, `"1:00.00"` verir.

## Örnek

```tsx
import { fieldTime } from "march/player";

fieldTime(83.4); // "1:23.40"
fieldTime(5); // "0:05.00"
fieldTime(3723.4); // "1:02:03.40"
fieldTime(83.456, 3); // "1:23.456"
fieldTime(83.4, 0); // "1:23"
```

## Sık yapılan hatalar

- Sıfırla doldurulmuş dakika (`"01:23"`) beklemek: dakika doldurulmaz.
- Sonucu `Number()` ile okumak: bir zaman kodudur. Geri okumak için `march/captions` zaman ayrıştırıcılarını kullanın.
