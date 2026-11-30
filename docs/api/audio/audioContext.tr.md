`audioContext()`, her March ses kaynağının, ölçerinin ve efekt zincirinin paylaştığı tek tarayıcı `AudioContext`'ini
döndürür. Tarayıcı bir sayfanın açabileceği bağlam sayısını sınırlar ve her biri bir donanım bağlantısı maliyeti taşır;
bu yüzden March biri ilk istenişte tek bir bağlam üretir ve herkese aynısını verir. Web Audio olmayan ortamlarda (Node,
testler, çok eski tarayıcılar) `null` döner.

## Ne zaman kullanılır

- Kendi Web Audio düğümlerini (osilatör, süzgeç, konvolver) yazıyorsan ve bir March kaynağının onları dinlemesini
  istiyorsan: düğümleri bu bağlamda üret, son düğümü `audioSource(node)`'a ver. Farklı bağlamların düğümleri
  birbirine bağlanamaz.
- `mediaChain` ile bir medya öğesine efekt zinciri kuruyorsan: aradaki düğümler bu bağlamdan gelir.
- Yalnızca ölçer istiyorsan: gerekmez; `audioSource` onu senin yerine çağırır.

## Nasıl çalışır

İlk çağrı `new AudioContext()` üretir (yoksa önekli `webkitAudioContext`'e düşer) ve modül düzeyinde saklar; sonraki
çağrılar aynısını döndürür. Üretmek ses çalmaz ve kullanıcı jesti gerektirmez, ama tarayıcılar sayfa bir jest alana
kadar bağlamı `"suspended"` (askıda) tutar; kaynağın `start()`'ı `resume()`'u senin için çağırır, bu yüzden onu bir
tıklama ya da tuş basışından başlat. Bağlamı kaynaksız kullanırsan `ctx.resume()`'u kendin çağır. Bağlam hiç
kapatılmaz: sayfa kadar yaşar.

## Dönüş değeri

Paylaşılan `AudioContext`, ortamda Web Audio yoksa `null`. Sunucuda da çalışabilecek kodda kullanmadan önce `null`'ı
kontrol et.

## Örnek

```ts
import { audioContext, audioSource } from "march/audio";

// a 440 Hz tone for a meter demo: nodes of your own, listened to by a March source
const ctx = audioContext();
if (ctx) {
  const osc = ctx.createOscillator();
  osc.frequency.value = 440;
  osc.start();
  const tone = audioSource(osc, { audible: false });
  await tone.start();        // resumes the context, then the readings begin
  console.log(tone.sampleRate());   // the context's sample rate, e.g. 48000
}
```

## Sık yapılan hatalar

- Yanına kendi `new AudioContext()`'ini üretmek: iki bağlamın düğümleri bağlanamaz, tarayıcı ikincisini reddedebilir.
- Sunucuda çizilen ya da test kodunda `null` durumunu unutmak.
- Kullanıcı jestinden önce ses beklemek: bağlam, jestten sonra `resume()` çalışana kadar askıda kalır.
