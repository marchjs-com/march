`bounceEase(bounces, decay)` top gibi inen bir easing eğrisi üretir: değer hedefine düşer, biraz geri sıçrar ve tekrar iner;
her sıçrama bir öncekinden küçüktür. Sonucu `animate`'in ya da motorun başka bir çağrısının `easing` seçeneğine verirsiniz.

Motor varsayılan ayarlarla bir tanesini zaten `"bounce"` ve `"easeOutBounce"` adlarıyla kaydeder. Daha fazla ya da az
sıçrama, daha tembel ya da daha canlı bir sönümleme istediğinizde `bounceEase`'i kendiniz çağırın.

## Ne zaman kullanılır

Eğlenceli bir iniş için: düşen bir rozet, yerine oturan bir bildirim, ödül simgesi. Yumuşak bir duruş için `"out"` ya da
`"expo"`; hedefin etrafında salınan bir aşım için `"back"` ya da `"spring"`. Arayüz hareketinde genellikle yay (spring)
daha doğaldır; bounce bilerek çizgi filmimsidir.

## Nasıl çalışır

Eğri 0'dan başlar ve ilk, en uzun parçanın sonunda (ikinci dereceden bir düşüş) ilk kez 1'e ulaşır. Sonra `bounces` kadar
sıçrama yapar. Her sıçrama bir öncekinin yüksekliğinin `decay` katına çıkar ve orantılı olarak daha kısa sürer (parça
genişlikleri yüksekliğin karekökü ile küçülür; gerçek bir balistik sıçrama gibi). Değer hiçbir zaman 1'i aşmaz: "zemin"
hedeftir ve her sıçrama daha düşük değerlere doğru geri gidip döner.

Sonuç bir `Ease`'tir: `t` 0'dan 1'e giderken `(t) => number` fonksiyonudur ve ayrıca 80 noktadan örneklenmiş bir CSS
`linear(...)` eğrisi olan `css` taşır. Tarayıcı `linear()` destekliyorsa bounce compositor'da yerel çalışabilir; yoksa
motor onu kendi saatinde örnekler.

## Parametreler ve dönüş

- `bounces` (varsayılan 3): ilk düşüşten sonraki sıçrama sayısı.
- `decay` (varsayılan 0.35): her sıçramanın yüksekliğinin bir öncekine oranı (0 ile 1 arası). Yüksek değer daha canlıdır.
- Dönüş: bir `Ease`.

Aynı eğri metinle de adlandırılabilir: `"bounce(4, 0.5)"`, `bounceEase(4, 0.5)` ile aynıdır.

## Örnek

```ts
import { animate, bounceEase } from "march/motion";

// Drop a toast from above and let it bounce four times before it rests
animate(toast, { transform: ["translateY(-160px)", "none"] }, {
  duration: 900,
  easing: bounceEase(4, 0.4),
  fill: "forwards",
});
```

## Sık yapılan hatalar

- Çok sıçrama ile kısa bir `duration` (400 ms altı) kullanmak: sıçramalar bulanıklaşır.
- Değerin hedefi aşmasını beklemek; yalnızca hedeften geri sıçrar.
- `decay` için 1 ya da üstü vermek: her sıçrama ilki kadar yüksek olur, top artık durulmuyormuş gibi görünür.
