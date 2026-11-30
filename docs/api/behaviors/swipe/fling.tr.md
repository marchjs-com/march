`fling(pos, v, ms?, cap?)` "kullanıcı şimdi bıraksa bu şey nerede durur?" sorusunu yanıtlar. Geçerli konumu ve bırakma
anındaki parmak hızını alıp kısa bir mesafe ilerisini hesaplar; böylece hızlı bir fiske, aynı yerde duran yavaş
sürüklemeden daha uzağa iner. Sayılar üzerinde saf bir işlevdir.

## Ne zaman kullanılır

- İşaretçi bırakılınca sayfanın, döngünün sayfasının ya da kaydırıcının nereye oturacağını seçmek: izdüşüm için **fling**,
  en yakın durağa oturtmak için **nearest**.
- Animasyonsuz her "atalet" kararı. Hareketin kendisi senindir: sonuca `animate` ya da yaylarla git.

## Parametreler ve dönüş değeri

- `pos`: piksel cinsinden geçerli konum (ya da `v` çarpı milisaniye ile uyumlu herhangi bir birim).
- `v`: bırakma anındaki hız, piksel/milisaniye. `swipeable` bunu `onEnd`'e verilen noktada `vx` / `vy` olarak verir; pozitif
  sağ ya da aşağıdır.
- `ms` (varsayılan 160): ne kadar ileri bakılacağı, milisaniye. Büyük değer fiskeleri daha uzağa atar.
- `cap` (varsayılan 2): sayılan en yüksek hız, px/ms. Daha hızlı fiske bu hız sayılır; tek bir çılgın kaydırma tüm
  durakları atlamasın.

`pos + clamp(v, -cap, cap) * ms` döndürür. Varsayılanlarla 1 px/ms hızla bırakmak varış noktasını 160 px kaydırır; en büyük
itme iki yönde de 320 px'tir.

## Örnek

```ts
import { fling, nearest } from "march/behaviors/swipe";

const pages = [0, -320, -640]; // x offsets of three carousel pages

// in swipeable's onEnd
function onEnd(p: { vx: number }, currentX: number) {
  const target = nearest(pages, fling(currentX, p.vx)); // a flick to the left goes one page further
  return target;
}

fling(100, 0);    // 100: no speed, no projection
fling(100, 1);    // 260
fling(100, -5);   // -220: speed capped at -2
```

## Sık yapılan hatalar

- Hızı px/sn olarak vermek: birim piksel/milisaniyedir.
- Sonucun ilk ve son durağın ötesine düşebileceğini unutmak; `nearest` o zaman uç durağı seçer, istenen davranış genelde budur.
