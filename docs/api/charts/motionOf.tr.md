`motionOf` tek bir işaret için tek bir soruyu yanıtlar: "bu işaret şimdi nasıl animasyonlanmalı?" Grafiğin `animate`
prop'unu ve işaretin bağlamını (`index`, `key`, `phase`) verirsiniz; çalınacak zamanlamayı (`easing`, `duration`, `delay`)
ya da işaretin yeni durumuna doğrudan atlaması gerekiyorsa `null` döndürür.

Grafik yazarları için bir yapı taşıdır. Yerleşik grafikler onu `tween` ve `playMarks` üzerinden çağırır; uygulama kodunda
bunun yerine grafiğe `animate` verirsiniz.

## Ne zaman kullanılır

- Özel bir işaretin yerleşik grafiklerle aynı `animate` anlamlarına (boolean, easing adı, seçenekler, işaret başına
  fonksiyon, stagger) ihtiyacı varsa: `motionOf` ile çözün.
- İşareti bütün bir tween'in animasyonlamasını istiyorsanız: `motionOf`'u sizin yerinize çağıran **tween** ya da
  **playMarks** kullanın.

## Nasıl çalışır

`animate` prop'u şu sırayla çözülür:

1. `false` ya da `null`: animasyon yok, `null` döner.
2. Fonksiyon `ctx` ile çağrılır; sonucu prop'un yerine geçer. `undefined` `true` sayılır (grafikler varsayılan olarak
   animasyonludur).
3. Yanlış (falsy) sonuç: `null`. `true` seçeneksiz demektir; string `{ easing: string }` demektir.
4. Seçenekler geçerli evreyi `false` yapmışsa (`ctx.phase` `"exit"` iken `{ exit: false }`): `null`.
5. Aksi halde zamanlama: `easing` (varsayılan `"spring"`), `duration` ve `delay`.

`duration` yalnız süreli easing'lerde ya da siz verdiyseniz döner. Adında `spring` veya `bounce` geçen easing'ler kendiliğinden
oturur; seçeneklerde süre yoksa `duration` `undefined` olur. Süreli bir easing süresiz verilirse 600 ms alır. `delay`,
`options.delay + options.stagger * index` değeridir (negatif index 0 sayılır); çubukların art arda belirmesi böyle olur.

Azaltılmış hareket (reduced motion) tek bir yerde, burada karara bağlanır: ziyaretçi sistemden azaltılmış hareket
istediyse `motionOf` `null` döndürür ve `tween` ile `playMarks` yeni duruma atlar.

## Parametreler

- `prop` — bir `AnimateProp` (sinyal olabiliyorsa önce `animateOf` ile okunmuş).
- `ctx` — `{ index, key, phase }`: işaretin kardeşleri arasındaki sırası, anahtarı ve `"enter"`, `"update"` ya da `"exit"`.

## Dönüş değeri

`{ easing, duration?, delay } | null`.

## Örnek

```ts
import { motionOf } from "march/charts";

const how = { easing: "out", stagger: 50, exit: false };

motionOf(how, { index: 3, key: "d", phase: "enter" });
// { easing: "out", duration: 600, delay: 150 }

motionOf(how, { index: 3, key: "d", phase: "exit" });
// null: exit animation switched off

motionOf(({ key }) => (key === "total" ? "spring-wobbly" : false), { index: 0, key: "total", phase: "update" });
// { easing: "spring-wobbly", duration: undefined, delay: 0 }
```

## Sık yapılan hatalar

- `null`'ı "`animate` verilmedi" sanmak: ziyaretçinin azaltılmış hareketi tercih ettiği anlamına da gelir. Atlamayı yap,
  kendi zamanlamanı koyma.
- `prop` olarak sinyal vermek: önce `animateOf` ile okuyun.
