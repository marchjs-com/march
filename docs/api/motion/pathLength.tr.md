`pathLength(d)`, bir SVG yolunun uzunluğunu, yalnızca `d` metninden, yolun kendi koordinat birimiyle verir. DOM elemanı
gerektirmez: worker'da, sunucuda, testte ya da yol sayfaya girmeden önce bile çağırabilirsin. Tipik kullanımlar: çizgi
çizme efekti için `stroke-dasharray` boyutlandırmak ya da bir yol boyunca hareketin belli bir hızda ne kadar süreceğini
hesaplamak.

## Ne zaman kullanılır

- Eleman olmadan yolun uzunluğunu sayı olarak istiyorsun: **pathLength**.
- Çizgi çizme animasyonu: uzunluğa hiç ihtiyaç duymayan (onu normalleştiren) **drawPath**.
- Yolun belli bir kesrindeki nokta ya da açı: **pathSampler**.
- Canlı bir elemanın tarayıcı ölçüsü: `path.getTotalLength()`; kesindir ama elemanın belgede olmasını ister.

## Nasıl çalışır

Yol ayrıştırılır ve düz parçalara indirgenir: her eğri (kübik, ikinci derece, yay) 16 kısa çizgiye dönüşür ve tüm alt
yolların (her `M`) uzunlukları toplanır. Alt yollar arasındaki sıçrama sayılmaz. Eğriler çizgilerle yaklaşıklandığı için sonuç
gerçek uzunluktan çok az kısadır (düzgün eğrilerde çok az); aynı `d` için hep aynıdır, bu
yüzden karşılaştırma ve ölçekleme için güvenlidir.

Birim, yolun koordinat sisteminin kullanıcı birimidir. SVG bir `viewBox` ile ölçeklenmişse aynı birim sayısı ekranda daha büyük
ya da küçük çizilir. Elemandaki dönüşümler uygulanmaz.

## Parametreler

- `d` - yol verisi metni.

## Dönüş değeri

Bir sayı: toplam uzunluk; boş ya da ayrıştırılamayan yol için `0`.

## Örnek

```ts
import { pathLength } from "march/motion";

const route = "M10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80";

// travel along it at a constant 120 units per second, whatever its shape
const ms = (pathLength(route) / 120) * 1000;
console.log(Math.round(ms), "ms");

// or size a dash by hand (drawPath does this for you with pathLength="1")
const L = pathLength(route);
// <path d={route} style={{ strokeDasharray: `${L}`, strokeDashoffset: `${L}` }} />
```

## Sık yapılan hatalar

- Ekrandaki piksel boyutuyla karşılaştırmak: sayı, `viewBox` ölçeklemesinden önce yolun kendi birimlerindedir.
- `getTotalLength()` kadar son basamağa kadar kesinlik beklemek: bu, çizgi parçalarıyla bir yaklaşıklamadır.
- Boşluklu bir yolda boşluğun dahil olmasını beklemek: yalnızca her alt yolun çizilen parçaları ölçülür.
