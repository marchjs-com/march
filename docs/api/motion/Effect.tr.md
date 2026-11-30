`Effect`, hareket motorunun oynattığı en küçük birimdir: **bir hedef, bir keyframe izi kümesi ve bir zamanlama**.
`animate([kart1, kart2], { opacity: [0, 1] }, { stagger: 60 })` dediğinizde motor her kart için bir `Effect` kurar ve
ikisini bir `Playback` içine koyar. Geri aldığınız ve yönettiğiniz (`pause()`, `seek()`, `finished`) `Playback`'tir;
`Effect`'ler onun parçalarıdır.

## Ne zaman kullanılır

- Uygulama kodunda: neredeyse hiç. Tek animasyon için `animate()`, bir dizi için `timeline()` kullanın; ikisi de
  Effect'leri sizin yerinize oluşturur.
- Bir animasyonu incelerken: `playback.items`, `{ at, node }` kayıtları tutar; iç içe olmayan her `node` bir
  `Effect`'tir ve `duration`, `delay`, `ease` ile `useNative` gerçekte ne çalışacağını söyler.
- Özel sürücü ya da hata ayıklama paneli yazarken, bir animasyonun hangi özelliklere dokunduğunu (`props`) ya da
  compositor'da çalışıp çalışmadığını (`useNative`) bilmek için.

## Nasıl çalışır

`new Effect(target, frames, timing, forceJs)` yapıcısı kararları bir kez verir:

- `driverFor(target)` sürücüyü seçer (DOM, CSS değişkenleri, nesne, canvas, WebGL ya da sizin sürücünüz).
- `frames` izlere (`raw`) normalleştirilir, özellik adları `props` içinde toplanır.
- Zamanlama çözülür: `ease` için `timing.easing` (yoksa motor varsayılanı); `duration` için `timing.duration`, yoksa
  easing'in doğal süresi (yaylar), yoksa motor varsayılanı; `delay` ve `endDelay` 0, `iterations` 1, `direction`
  `"normal"`, `fill` `"both"` olur.
- Yol seçilir: sürücü WAAPI animasyonu başlatabiliyor, easing'in CSS karşılığı var ve değerler yerel keyframe olarak
  yazılabiliyorsa **yerel** yol (`useNative` true); aksi halde ortak saatte örneklenen **JS yolu**. `forceJs`
  (`js: true` seçeneği) JS yolunu zorlar.

Oynatma anında sahibi olan `Playback`, duraklatılmış tarayıcı animasyonunu oluşturmak için `ensureNative()`'i, JS yolunda
her karede `sample(t)`'yi çağırır. `progressAt(t)` saf kısımdır: yerel bir zaman verildiğinde gecikmeyi, tekrarı, yönü
ve fill'i uygular ve easing uygulanmış ilerlemeyi döndürür; efektin o anda etkisi yoksa (gecikmeden önce ve backwards
fill yoksa, bitişten sonra ve forwards fill yoksa) `null` döner. `end`, `delay + duration × iterations + endDelay`
değeridir, sonsuz efektlerde `Infinity`. `restore()` canlandırılan özellikleri geri koyar, `dispose()` yerel animasyonu
iptal eder ve görünürlük izlemesini durdurur. Sonsuz yerel efektler, öğeleri ekran dışındayken duraklar.

## Özellikler

`target`, `driver`, `raw`, `props`, `delay`, `duration`, `iterations`, `endDelay`, `direction`, `fill` ve `ease`
salt okunurdur ve efekti tarif eder. `start`, kök playback içindeki mutlak başlangıçtır (kök efektlerini toplarken
atanır), `useNative` hangi yolun izlendiğini söyler, `native` ve `tracks` oluşturulduktan sonra tarayıcı animasyonunu
ya da derlenmiş JS izlerini tutar, `liveRoot` çalışan kök playback'tir.

## Örnek

```ts
import { animate, Effect } from "march/motion";

const play = animate(document.querySelectorAll(".card"), { opacity: [0, 1], transform: ["scale(.9)", "none"] }, {
  duration: 300,
  stagger: 60,
});

// Each item of a playback is an Effect (or a nested Playback)
for (const { at, node } of play.items) {
  if (node instanceof Effect) {
    console.log(node.props, node.useNative ? "native" : "JS", `ends at ${at + node.end} ms`);
  }
}
```

## Sık yapılan hatalar

- Bir `Effect`'i kendiniz kurup oynamasını beklemek: bir `Playback` sahip olmadıkça hiçbir şey yapmaz. `animate()`
  kullanın.
- `native`'i playback başlamadan okumak: `ensureNative()` çalışana kadar `null`'dır.
- `useNative`'in hiç değişmediğini varsaymak: sürücü `ensureNative()` sırasında reddederse efekt JS yoluna düşer ve
  `useNative` false olur.
