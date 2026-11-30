`rubberBand(over, k?)` lastik bandı çekme hissini verir: sınırın ötesine ne kadar çekersen şey o kadar az hareket eder.
İşaretçinin kenarın ne kadar ötesine gittiğini verirsin; elemanın ne kadar yol alması gerektiğini alırsın, bu da giderek
yavaş büyür. Sayılar üzerinde saf bir işlevdir.

## Ne zaman kullanılır

- Tepesinin ötesine çekilen sayfa, ilk satırının ötesine çekilen liste (çekip yenileme), son sayfasının ötesine
  sürüklenen döngü: **rubberBand**; hareket aniden durmak ya da ekrandan çıkmak yerine direnç gösterir.
- Sert tutması gereken sınır için değil: onun yerine `clamp(v, lo, hi)` ile sınırla.

## Parametreler ve dönüş değeri

- `over`: işaretçinin sınırın kaç px ötesinde olduğu. Sıfır ya da küçüğü `0` verir.
- `k` (varsayılan 4): sertlik çarpanı. Sonuç `k · √over` px'tir; varsayılanla 1 px için 4 px, 25 px için 20 px ve 100 px için
  40 px çekersin; küçük `k` daha serttir, büyük olan daha gevşek.

Piksel cinsinden yolu döndürür ve hiç negatif olmaz: öbür yöndeki çekme için işareti kendin uygula. Karekökün üst sınırı
yoktur ama yavaş büyür (varsayılanla 400 px çekme 80 px yol verir); bu yüzden eleman görünümden nadiren çıkar.

## Örnek

```ts
import { rubberBand } from "march/behaviors/swipe";

rubberBand(0);       // 0
rubberBand(25);      // 20
rubberBand(100);     // 40
rubberBand(100, 2);  // 20: stiffer

// a sheet whose top edge is at y = 0; the pointer moved to target
function offset(target: number): number {
  if (target >= 0) return target;     // inside the limit: follows the pointer
  return -rubberBand(-target);        // past the top: resists, still upward
}
```

## Sık yapılan hatalar

- Sınırın ötesindeki mesafe yerine toplam işaretçi konumunu vermek.
- İşareti unutmak: sonuç hep pozitiftir; üst ya da sol kenar için tersle.
