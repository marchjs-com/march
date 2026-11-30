`repel(el, options?)` bir metnin karakterlerini fare imlecinden kaçırır: imleç yaklaşınca harfler ondan uzağa kayar,
imleç gidince yerine döner. Sonu olmayan, etkileşimli bir efekttir ve harflerin imlece yöneldiği `magnetic`'in tersidir.

## Ne zaman kullanılır

- İmlece tepki veren oyunbaz bir kahraman başlık, açılış sayfası oyuncağı ya da 404 mesajı: **repel**.
- İmlece çekilen harfler: **magnetic**.
- İmleçten bağımsız hareket: bir döngü (`wave`, `pulse`) ya da giriş kullanın.

## Nasıl çalışır

Metin karakterlere bölünür (varsayılan `by: "char"`) ve `repel` pencerede `pointermove` dinler. Her karede (hareket
motorunun saatiyle; yani genel hız ve "pause all" geçerli) her karakter imlece uzaklığını ölçer. `radius` içindeyse
uzağa gider; en çok `strength` piksel, imleç yaklaştıkça daha güçlü; dışındaysa dinlenme noktasına döner. Hareket
yumuşatılır (yaklaşık 90 ms) ve her parçaya `transform: translate(x, y)` olarak yazılır. İmleç belgeden çıkıp her şey
yerleştiğinde kare geri çağrısı kendini kapatır, boştaki sayfa hiçbir şey ödemez. Azaltılmış harekette, `essential:
true` verilmedikçe imleç hareketleri yok sayılır.

Seçenekler: `radius` (varsayılan 120, imlecin erişimi, px) ve `strength` (varsayılan 14, en büyük hareket, px); ayrıca
`by: "word"` gibi ortak `TextOptions`. Efekt, `stop()` çağırana kadar bölünmüş kalır (`keep` true); `stop()` dinleyicileri
kaldırır ve düz metni geri koyar. `TextAnimation` döndürür.

## Örnek

```ts
import { repel } from "march/motion/text";

const hero = document.querySelector<HTMLElement>(".hero-title")!;

// Wider reach and a bigger push
const a = repel(hero, { radius: 180, strength: 24 });

// Call a.stop() to remove the listeners when the section goes away
```

## Sık yapılan hatalar

- Elementi kaldırırken `stop()` çağırmayı unutmak: pencere dinleyicisi durdurulana kadar kalır.
- Yalnızca dokunmatik sayfada kullanmak: üzerinde gezinen imleç yoktur, hiçbir şey hareket etmez.
- Karakterlere kendi `transform` değerinizi vermek: `repel` onu her karede yeniden yazar.
- Uzun paragraflarda kullanmak: imleç hareket ederken her karede tüm parçaları ölçer. Başlıklarla sınırlayın.
