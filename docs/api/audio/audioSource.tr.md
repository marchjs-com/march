`audioSource(input, options)`, "ses çıkaran bir şeyi" arayüzün çizebileceği sayılara çevirir. Neyi dinleyeceğini verirsin
(mikrofon, bir `<audio>` öğesi, bir akış, yerleşik demo ya da yalnızca bir sayı); sana sinyaller verir: şu an ne kadar
yüksek, ne kadar bas / orta / tiz, sol ve sağ düzeyler, ayrıca istenince ham dalga biçimi ve spektrum. March'ın her
ölçeri ve görselleştiricisi (`LevelMeter`, `Oscilloscope`, `Spectrum`, `Waveform` canlı kipi, `Gauge`'ın VU ibresi,
`AudioReactive`) böyle bir kaynaktan okur; bu yüzden tek kaynak aynı anda birçok görünümü sürebilir.

## Ne zaman kullanılır

- Canlı ses için özel bir görünüm istiyorsan (müzikle atan parlayan logo, kayıt göstergesi): bir kaynak üret, sinyallerini
  oku ya da `onUpdate` içinde çiz.
- Hazır bir bileşen kullanacaksan: aynı girdiyi onun `source` prop'una ver (`<LevelMeter source="mic" />`); kaynağı senin
  için `toAudioSource` ile üretir ve bileşen gidince durdurur. Kaynağı birkaç bileşen paylaşacaksa ya da `start()` /
  `stop()` senin elinde olmalıysa kendin üret.
- LUFS cinsinden ses yüksekliği gerekiyorsa: kaynağı `loudness(source)` ile sar.

## Nasıl çalışır

`audioSource` hemen bir nesne döndürür; gerçek girdili bir kaynak başlatılana kadar Web Audio yüklenmez. Girdi
türleri:

- `"demo"`: kısa sentezlenmiş bir döngü (akorlar, bas, hi-hat). Dosya yok, izin yok. `audible: true` olmadıkça sessizdir.
- `"mic"`: mikrofon. `start()` tarayıcıdan izin ister, bu yüzden bir tıklamadan çağır. Hoparlöre varsayılan olarak gitmez
  (yankı yapar); `audible: true` çaldırır.
- bir `<audio>` / `<video>` öğesi: öğenin `mediaChain`'i üzerinden (efektlerden sonra) okunur; hoparlöre eskisi gibi çalmaya
  devam eder.
- bir `MediaStream` (görüşme, ekran yakalama) ya da `audioContext()` üzerinde ürettiğin kendi `AudioNode`'un.
- bir sayı ya da 0–1 sayı döndüren işlev (`() => $cpu / 100`): yüksekliği o sayı olan yapay bir ton; böylece her ölçer ses
  olmadan çalışır. İzin gerekmez ve hemen başlar.

Başladıktan sonra kaynak, hareket motorunun saatinde ölçer; ama yalnızca onu bir şey kullanıyorsa (`use(el)`; her ses
bileşeni kendi öğesi için çağırır) **ve** o öğe ekrandaysa. Azaltılmış harekette saniyede iki kez ölçer. Düzey, bantlar ve
kanallar yumuşatılır: hemen yükselir, yavaş düşer. Her şeyi iki analizör (sol, sağ) besler. `stop()` mikrofonu bırakır ve
okumaları sıfırlar.

## Seçenekler

- `fftSize` — analiz penceresi boyutu, 32–32768 arası 2'nin kuvveti (en yakınına yuvarlanır). Varsayılan 2048. Büyüdükçe
  spektrum incelir, tepki yavaşlar. `bins` bunun yarısıdır.
- `smoothing` — düzey ve bantların düşüş yumuşatması, 0 (yok) – 0,99. Varsayılan 0,8.
- `audible` — `"mic"` / `"demo"`'yu hoparlöre de verir. Varsayılan false.
- `bandEdges` — bas ve orta bantların üst sınırları (Hz). Varsayılan `[250, 4000]`; tiz, örnekleme hızının yarısına kadar gider.

## Dönüş değeri

Bir `AudioSource`:

- sinyaller: `level()` 0–1 (RMS; tam ölçekli sinüs 1 okunacak şekilde ölçeklenir), `bands()` `{ bass, mid, treble }`,
  `channels()` `[left, right]`, `peak()` (iki kanalın yumuşatılmamış en yükseği; kırpılma ışıkları için), `active()`,
  `error()` (`null`, `"unsupported"`, `"denied"` ya da hata iletisi);
- `sampleRate()` (başlamadan 0; sayı girdilerinde 48000) ve `bins`;
- `waveform(out?, channel?)` (−1…1; sol, ya da sağ için `1`) ve `spectrum(out?)` (kutu başına 0–1; i. kutu
  `i × sampleRate() / fftSize` Hz'de); yeniden kullanmak için tipli dizi ver, yoksa yenisi üretilir;
- `start()`, `stop()`, `use(el)` (`el` görünürken okumayı sürdürür; bırakma işlevini döndürür), `onUpdate(fn)` (her
  okumadan sonra; abonelikten çıkma işlevini döndürür).

## Örnek

```tsx
import { audioSource } from "march/audio";
import { LevelMeter } from "march/ui";

function Recorder() {
  const mic = audioSource("mic");
  let $on = false;

  const toggle = async () => {
    if ($on) { mic.stop(); $on = false; return; }
    await mic.start();                 // asks for permission; must come from a click
    $on = !mic.error();                // error() is "denied" or "unsupported" when it failed
  };

  return <div>
    <button on:click={toggle}>{$on ? "Stop" : "Record"}</button>
    {/* the meter reads the same source and calls use() for its own element */}
    <LevelMeter source={mic} channels={2} />
    <p>{mic.error() === "denied" ? "Microphone blocked" : `Bass ${Math.round(mic.bands().bass * 100)}%`}</p>
  </div>;
}
```

## Sık yapılan hatalar

- `start()`'ı kullanıcı jesti dışında çağırmak: mikrofon izni de askıdaki ses bağlamı da jest ister.
- Sinyalleri okuyup sıfır görmek: bir bileşen `use(el)` çağırana (ya da ekranda bir ölçer olana) kadar ölçüm yapılmaz;
  kaynak yalnızca görünürken çalışır.
- Bileşenin her çizilişinde yeni kaynak üretmek: bir kez üret ya da girdiyi bileşenin `source` prop'una ver.
- Kendi ürettiğin kaynakta `stop()` çağırmayı unutmak: mikrofon açık kalır. Bileşenler yalnızca kendi ürettiklerini durdurur.
- `"mic"`'in duyulmasını beklemek: `audible: true` ver ve kulaklık kullan.
