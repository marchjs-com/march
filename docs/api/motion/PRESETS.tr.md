`PRESETS`, March'ın yerleşik animasyonlarının düz veri olarak tablosudur. Her kayıt `ad: [kareler, varsayılanZamanlama]`
biçimindedir: `fadeUp`, `expo` yavaşlamasıyla 320 ms süren bir opaklık ve `translateY` çiftidir; `shake` yedi adımlı
yatay bir sallanma, `spin` bitmeyen bir dönüştür. Hepsi yalnızca `transform`, `opacity` ya da `filter` oynatır; tarayıcı
bunları yerleşim hesabı yapmadan compositor'da çalıştırabilir.

## Ne zaman kullanılır

- Yerleşiklerin neler olduğunu ve hangi zamanlamayı getirdiğini öğrenmek için (bu tablo tek doğru kaynaktır).
- Onlardan kendi listenizi ya da aracınızı yapıyorsanız (Studio'da seçici, belge sayfası): `Object.keys(PRESETS)`.
- Birini *oynatmak* için: bir kez `installPresets()` çağırın, sonra `animate(el, "fadeUp")`. Uygulama kodunda
  `PRESETS`'i doğrudan okumanız nadiren gerekir.

## Nasıl çalışır

`PRESETS` bir sabittir; içe aktarmak hiçbir şey kaydetmez. `installPresets()` tabloyu gezer ve her kayıt için
`keyframes(name, frames, defaults)` çağırır; böylece adlar oynatılabilir olur, `keyframeNames()` ve `keyframesCss()`
içinde (`.m-anim-fadeUp` sınıfları olarak) görünür. `installPresets()` çağırmayan uygulamalar bu kayıtları pakete
katmaz. `PresetName` türü anahtarların birleşimidir.

Yerleşikler: `fadeIn`, `fadeOut`, `fadeUp`, `fadeDown`, `slideInStart`, `slideInEnd` (satır başından ve sonundan
`translateX`; sağdan sola bir öğede birbirlerinin karelerini oynatır, bkz. `keyframes` içindeki `mirror`), `zoomIn`, `zoomOut`, `pop` (yay), `blurIn`, `flipIn`, `bounceIn`, `shake` ve döngüye giren `pulse`,
`heartbeat`, `spin`, `float` (`iterations: Infinity`).

## Örnek

```ts
import { PRESETS, installPresets, animate, preset, type PresetName } from "march/motion";

installPresets();

// read the default timing of a built-in
const [, timing] = PRESETS.fadeUp;      // { duration: 320, easing: "expo" }

// list them, e.g. for a picker
const names = Object.keys(PRESETS) as PresetName[];

// play one, then derive your own variant with different timing
animate(cardEl, "fadeUp");
preset("fadeUpSlow", "fadeUp", { duration: 700 });
```

## Sık yapılan hatalar

- `installPresets()`'tan önce bir adı oynatmak: `animate` `unknown keyframes` hatası verir.
- `PRESETS`'i değiştirmeye çalışmak: `as const`'tır; varyantları `preset()` ile türetin.
- Döngülü preset'ler (`pulse`, `spin`, `float`) hiç bitmez; dönen Playback'in `cancel()`'ı ile durdurun.
