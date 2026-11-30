`resolveColor(token, element)`, `"brand-orange"`, `"cat-3"` ya da `"primary"` gibi bir tema renk adını, sayfada belirli bir
yerde şu anda sahip olduğu gerçek renge çevirir. Tema renkleri CSS değişkenleridir; değerleri etkin temaya (açık,
koyu, özel palet) ve DOM'da nerede sorduğuna bağlıdır. `ColorPicker` ve `GradientEditor`, tema token'ı listeleyen palet
kutularının ve hazır gradyanların gerçek renkleri göstermesi ve yazması için bunu kullanır.

## Ne zaman kullanılır

- Bir prop hem CSS rengi hem tema token'ı kabul ediyor ve gerçek sayılar gerekiyor: `parse`, `contrastOf`, canvas ya da
  gradyan dizesi için.
- Bir token'ı yalnızca CSS renklerini anlayan bir yere koyacaksın (`gradientCss`, canvas, `var()` kullanamayan SVG özniteliği).
- Sıradan stil için token'ı CSS'te doğrudan kullan (`var(--m-primary)`); çözmeye gerek yok.

## Parametreler

- `token` — bir tema token'ı (tireyle bağlanmış küçük harfli sözcükler: `brand-blue`, `cat-5`, `success`) ya da zaten bir
  CSS rengi.
- `el` — değişkenlerin okunacağı isteğe bağlı element. Temalı alanın içinden bir element ver (bileşenin kökü); böylece yerel
  tema geçersiz kılması gözetilir. Element ya da DOM yoksa hiçbir şey çözülemez.

## Dönüş değeri

Bir CSS renk dizesi. `token` zaten renkse (`#f2801f`, `rgb(…)`) ya da token'a benzemiyorsa olduğu gibi döner. Token'a
benzeyen her şey, `gold` gibi düz bir renk adı da dahil, önce temadan sorulur: fonksiyon o token'ın temsil ettiği tema
değişkenlerini `el` üzerinde arar ve `parse` edebileceğin ilk renk değerini döndürür; yani `gold`'u tanımlayan bir tema,
CSS adının önüne geçer. Hiçbir şey bulunamazsa (element yok, sunucuda çizim, değişken tanımsız) token olduğu gibi geri gelir
(`"gold"` `"gold"` kalır; tarayıcıda `parse` onu yine CSS adı olarak okuyabilir); önemliyse sonucu `parse` ile denetle.

## Örnek

```ts
import { resolveColor, parse, contrastOf } from "march/ui";

const root = document.querySelector(".m-app") as HTMLElement;

const orange = resolveColor("brand-orange", root);   // e.g. "#f2801f" in the active theme
resolveColor("#336699", root);                       // "#336699": colours pass through
resolveColor("brand-orange");                        // "brand-orange": no element, cannot resolve

// numbers for a contrast check
const c = parse(resolveColor("success", root));
if (c) contrastOf(c, parse("#ffffff")!);
```

## Sık yapılan hatalar

- Element sayfaya girmeden çağırmak: sayfadan ayrılmış elementin stilleri boştur, token çözülmeden geri gelir. Bileşen
  bağlandıktan sonra çöz.
- Bir kez çözüp tema değişse de sonucu saklamak: yanıt, o anda etkin olan temaya aittir.
- Sonucun her zaman renk olduğunu varsaymak: hiçbiri eşleşmezse token'ın kendisidir.
