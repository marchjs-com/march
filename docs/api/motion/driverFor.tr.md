`driverFor(target)`, hareket motoru için tek bir soruyu yanıtlar: "bu şeyi nasıl okuyup yazacağım?" `animate()` ve
`timeline()` işini yapan motor DOM'u, canvas'ı ya da düz nesneyi tanımaz. Her hedef için bir **sürücü** (driver)
ister: `apply`, `read`, `restore` ve isteğe bağlı `native` fonksiyonları olan küçük bir nesne. Hedefe dokunma işini
sürücü yapar. `driverFor` bu sürücüyü seçen aramadır.

## Ne zaman kullanılır

- Uygulama kodunda neredeyse hiç: `animate(target, …)` bunu sizin yerinize çağırır. Bir öğe, düz nesne,
  `cssVars(el, …)`, `canvas2d(…)` ya da `webgl(…)` verirsiniz; doğru sürücü bulunur.
- Yeni türde bir hedef yazıyorsanız (Three.js nesnesi, ses parametresi): `defineDriver()` ile kaydedin; hedefinizin
  sürücünüze çözüldüğünü bir testte `driverFor()` ile doğrulayın.
- "Bu neden JS yolunda animasyonlandı?" diye hata ayıklıyorsanız: `driverFor(el).name` ve `driverFor(el).native`,
  hedefi hangi sürücünün aldığını ve yerel (WAAPI) animasyon başlatıp başlatamadığını söyler.

## Nasıl çalışır

İlk eşleşen kazanır, sıra şöyledir:

1. Hedefin kendi sürücüsü: `DRIVER` anahtarı altında sürücü taşıyan nesne (`cssVars()`, `canvas2d()` ve `webgl()`
   dönüş değerleri taşır).
2. `defineDriver()` ile eklenen özel sürücüler, en yenisi önce. Her birine `supports(target)` sorulur.
3. Öğeler (`nodeType === 1`) için yerleşik `dom` sürücüsü: compositor özellikleri WAAPI ile ana iş parçacığı dışında
   çalışır, gerisi CSSOM ile yazılır.
4. Geri kalan her şey için yerleşik `object` sürücüsü: sayılar yerinde yazılır, diziler ve typed array'ler yeni
   bellek ayrılmadan doldurulur.

Son adım hiç başarısız olmaz; bu yüzden `driverFor` nesne sürücüsünün anlamlı canlandıramayacağı bir değer (örneğin bir
sayı) için bile sürücü döndürür. Önbellek tutmaz ve yan etkisi yoktur.

## Parametreler

- `target` (`unknown`): `animate()` çağrısının ilk argümanı olarak vereceğiniz şey.

## Dönüş değeri

Bir `Driver`: `{ name, supports, apply, flush?, read?, restore?, native?, element?, begin?, end? }`. `name` değeri
`"dom"`, `"cssVar"`, `"object"`, bir canvas / WebGL sürücüsünün adı ya da `defineDriver()` ile verdiğiniz addır.

## Örnek

```ts
import { defineDriver, driverFor, animate } from "march/motion";

// A custom target: a Web Audio gain node whose `gain.value` we want to tween
defineDriver<GainNode>("gain", {
  supports: (t) => typeof GainNode !== "undefined" && t instanceof GainNode,
  apply: (node, track) => { node.gain.value = track.out[0]!; },
  read: (node) => node.gain.value,
});

const ctx = new AudioContext();
const gain = ctx.createGain();
console.log(driverFor(gain).name);          // "gain"
console.log(driverFor(document.body).name); // "dom"
console.log(driverFor({ x: 0 }).name);      // "object"

animate(gain, { gain: [0, 1] }, { duration: 800 });
```

## Sık yapılan hatalar

- `driverFor`'un bilinmeyen hedefi reddedeceğini sanmak: hata fırlatmaz, `object` sürücüsüne düşer.
- `supports`'u fazla geniş yazılmış (`() => true`) bir sürücü kaydetmek: sonradan kaydedilen her şeyin, yerleşik DOM
  sürücüsünün de önüne geçer; bütün öğeleri yutar.
- Uygulama animasyonlarını doğrudan sürücülerle yazmak: `animate()` / `timeline()` kullanın; sürücü bir genişletme
  noktasıdır.
