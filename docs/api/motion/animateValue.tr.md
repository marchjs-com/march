`animateValue(from, to, options)` bir öğeye bağlı olmayan bir değeri animasyonlar: sayaç için bir sayı, nokta ya da renk
kanalları için bir dizi, ya da `"#fff"` gibi CSS benzeri bir metin. Her karede ara değerle `onUpdate(value)` fonksiyonunuzu
çağırır; değeri nereye yazacağınız size kalmıştır (metin, canvas, sinyal, değişken). `animate` ile aynı motordur; süre,
easing (`"spring"` dahil), küresel hız, "hepsini durdur" ve azaltılmış hareket aynı şekilde çalışır.

## Ne zaman kullanılır

- Veri gelince yukarı sayan bir sayı (fiyat, skor) ya da elle sürdüğünüz herhangi bir ara değer: **animateValue**.
- Başka bir sinyali sürekli yumuşakça izlemesi gereken sinyal: motorun `track(() => $hedef)` yapısı bunu sizin yerinize
  sürdürür.
- Bir öğenin CSS özellikleri: **animate**.
- Durum alanları olan bir canvas ya da WebGL sahnesi: `timeline()`'ın hedefi olarak **canvas2d** ya da `webgl`.

## Nasıl çalışır

Fonksiyon değeri küçük bir nesneye sarar ve motorda JavaScript yolundan (`js: true`) çalıştırır; tarayıcının
animasyonlayacağı bir şey olmadığı için Web Animations API değil, ortak saat üzerinden örneklenir.

- Sayılar, easing uygulanmış zamanda doğrusal ara değerlenir.
- Diziler öğe öğe ara değerlenir; `onUpdate` her karede **aynı diziyi** (yerinde doldurulmuş) alır, yani bellek ayırma
  yoktur. Saklayacaksanız kopyalayın (`[...v]`).
- Metinler ayrıştırılır: renkler Oklab renk uzayında ara değerlenir (`"#f00"` → `"#00f"` çamurlaşmış bir ortadan
  geçmez); birimli CSS sayıları sayı sayı ara değerlenir.
- Azaltılmış harekette, `essential: true` yoksa animasyon doğrudan `to` değerine atlar ve `onUpdate` bitiş değeriyle
  çağrılır.

## Parametreler

- `from`, `to`: aynı türden değerler (`number`, `number[]` ya da `string`).
- `options`: tüm `animate` seçenekleri (`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`, `essential`,
  `onComplete`, ...) ve ek olarak `onUpdate(value)`. Varsayılan süre ve easing küresel hareket ayarlarından gelir.

## Dönüş değeri

Zaten çalışan bir `Playback` (`play`, `pause`, `reverse`, `seek`, `cancel`, `finished`, ...).

## Örnek

```tsx
import { animateValue } from "march/motion";
import { effect, untrack } from "march";

function Balance(props: { amount: number }) {
  let $shown = props.amount;

  // Whenever the amount changes, count from the number on screen to the new one
  effect(() => {
    const target = props.amount;
    animateValue(untrack(() => $shown), target, {
      duration: 800,
      easing: "out",
      onUpdate: (v) => ($shown = v),
    });
  });

  return <strong>{$shown.toFixed(2)} TRY</strong>;
}
```

Sayım sürerken ikinci bir değişiklik gelirse ikinci bir animasyon başlar; art arda güncelleme gelebiliyorsa eski
Playback'i `cancel()` ile iptal edin.

## Sık yapılan hatalar

- Türleri karıştırmak (`from` sayı, `to` metin).
- `onUpdate`'in aldığı diziyi saklamak; her karede yeniden kullanılır.
- Bir sinyali, onu okuyan etkinin (effect) içinde yazıp döngüye girmek: eski değeri `untrack` ile okuyun.
