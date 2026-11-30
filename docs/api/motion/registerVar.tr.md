`registerVar`, tarayıcıya bir CSS özel özelliğinin hangi türde değer taşıdığını söyler; böylece özellik pürüzsüz
animasyonlanabilir. Bu olmadan tarayıcı `--hue` gibi bir özel özelliği anlamsız bir metin sayar ve `0`'dan `360`'a
animasyon saymak yerine yolun ortasında bir anda atlar. `registerVar("--hue", "<number>", "0")` özelliği bir kez
(`CSS.registerProperty` ile) kaydeder; bundan sonra motor animasyonu tarayıcının yerel animasyon mekanizmasına devredebilir.

## Ne zaman kullanılır

- Kendi özel özelliğinizi (`--hue`, `--progress`, `--angle`) animasyonluyor ve CSS'iniz onu `calc()`, `hsl()`,
  `conic-gradient()` gibi yerlerde okuyorsa: baştan kaydedin.
- `animate(el, { "--hue": [0, 360] })` ile düz sayı, yüzde, uzunluk, açı ya da renk animasyonluyorsanız: motor türü
  tahmin eder ve `registerVar`'ı kendisi çağırır; sizin çağırmanıza gerek yoktur.
- CSS'te `@property` ile tanımlı özellik: zaten türlüdür; çağrı gerekmez (ikinci kayıt zararsızdır).

## Nasıl çalışır

Çağrı için `CSS.registerProperty` gerekir; modern tarayıcılarda vardır. Yoksa (eski tarayıcı, DOM'suz testler)
`false` döner ve motor JavaScript sürücüsüne geçer. Bir ad sayfa başına bir kez kaydedilir: aynı adla sonraki çağrılar
`true` döner ve başka bir sözdizimi verilse bile hiçbir şeyi değiştirmez; CSS `@property` ya da başka bir paket
tarafından kaydedilmiş ad sessizce kabul edilir. Kayıt geneldir ve geri alınamaz; bu yüzden kararlı adlar kullanın.

## Parametreler

- `name` — iki tireli özellik adı: `"--hue"`.
- `syntax` — bir CSS tür dizesi: `"<number>"`, `"<percentage>"`, `"<length>"`, `"<angle>"`, `"<color>"`, `"*"` vb.
- `initial` — sözdizimine uyan başlangıç değeri, metin olarak (`"0"`, `"0%"`, `"0px"`, `"0deg"`, `"transparent"`).
- `inherits` — alt öğelerin değeri devralıp devralmayacağı (varsayılan `true`).

## Dönüş değeri

`boolean`: özellik (şimdi ya da önceden) kayıtlıysa `true`, tarayıcı özellik kaydedemiyorsa `false`.

## Örnek

```ts
import { registerVar, animate } from "march/motion";

// once, at startup: --hue is a plain number the CSS can use inside hsl()
registerVar("--hue", "<number>", "0");

// .badge { background: hsl(var(--hue) 80% 55%); }
animate(badgeEl, { "--hue": [0, 360] }, { duration: 4000, iterations: Infinity, easing: "linear" });
```

## Sık yapılan hatalar

- Yanlış sözdizimiyle kaydetmek (`20px` gibi bir değer için `"<number>"`): animasyon ara değer üretmez.
- Başka sözdizimli ikinci çağrının türü değiştireceğini sanmak: ilk kayıt geçerlidir.
- Birimli özellikte kaydı atlamak: `0`'dan `10px`'e animasyon sayı değil `"<length>"` ister.
