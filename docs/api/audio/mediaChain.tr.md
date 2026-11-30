`mediaChain(el)`, bir `<audio>` ya da `<video>` öğesinin Web Audio yolunu döndürür: `{ input, output }`. Tarayıcı bir
öğenin Web Audio'yu yalnızca bir kez, tek bir `MediaElementAudioSourceNode` ile beslemesine izin verir; `mediaChain` o
düğümü ilk seferde üretir ve öğenin tüm ömrü boyunca hatırlar. Varsayılan yol `input → output → hoparlör`'dür; öğe
önceden zaten böyle çalıyordu. Zincirin amacı, iki düğümün arasına efekt koyabilmendir; sonra her March ölçeri
işlenmiş sesi gösterir.

## Ne zaman kullanılır

- Bir medya öğesine ekolayzır, kompresör, yankı gibi bir Web Audio efekti koymak ve LevelMeter / Spectrum'un sonucu
  okumasını istiyorsan.
- Öğe üzerinde yalnızca ölçer istiyorsan: çağırma; `audioSource(el)` bunu senin yerine çağırır.

## Nasıl çalışır

Bir öğe için ilk çağrıda paylaşılan bağlamı (`audioContext()`) alır, öğenin kaynak düğümünü (`input`) ve bir kazanç düğümünü
(`output`) üretir, `input → output` ve `output →` hoparlör bağlantılarını kurar ve çifti öğeye göre anahtarlı bir
`WeakMap`'te saklar (öğeyle birlikte serbest kalır). Sonraki çağrılar aynı çifti döndürür. `audioSource(el)` analizörlerini
`output`'a bağlar, hoparlöre ikinci kez bağlamaz; ses ikilenmez. Öğenin çıkışı artık Web Audio'dan geçtiği için öğenin
ses düzeyi hâlâ çalışır, ama CORS başlığı olmayan başka kökenli bir dosya sessiz kalır: Web Audio onu okuyamaz.

## Parametreler

- `el` — medya öğesi.

## Dönüş değeri

`{ input: MediaElementAudioSourceNode, output: GainNode }`, Web Audio yoksa `null`.

## Örnek

```ts
import { mediaChain, audioContext, audioSource } from "march/audio";

const video = document.querySelector("video")!;
const chain = mediaChain(video);
const ctx = audioContext();
if (chain && ctx) {
  // a bass boost between input and output
  const boost = ctx.createBiquadFilter();
  boost.type = "lowshelf"; boost.frequency.value = 120; boost.gain.value = 8;
  chain.input.disconnect(chain.output);          // remove the straight path
  chain.input.connect(boost).connect(chain.output);
}
const meter = audioSource(video);                // the meter now shows the boosted sound
```

## Sık yapılan hatalar

- `ctx.createMediaElementSource(el)`'i kendin çağırmak: aynı öğe için ikinci düğüm hata fırlatır. Her zaman `mediaChain`'den geç.
- `output`'u hoparlörden ayırmak: öğe sessizleşir; efektler `input` ile `output` arasına girer.
- `crossorigin` ve CORS başlığı olmayan başka kökenli medya dosyası kullanmak: sessizlik alırsın.
- Web Audio yokken `null` durumunu unutmak.
