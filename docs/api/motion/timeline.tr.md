`timeline()` bir koreografi kurar: içine birçok animasyon eklediğin, her birini zamanda bir ana yerleştirdiğin ve sonra hepsini
tek bir animasyon gibi yönettiğin (oynat, duraklat, tersine çevir, konuma git, hızı değiştir, bitişi bekle) boş bir kap
(`Playback`). Tek animasyon yetmediğinde kullanılır: beliren bir başlık, ardından sırayla yukarı kayan üç kart, ardından
atan bir düğme; sırası sabit, yeniden oynatılabilir ya da elle gezilebilir.

## Ne zaman kullanılır

- Sıralanması ya da üst üste bindirilmesi gereken birkaç animasyon (giriş ekranı, tanıtım adımları, yükleme animasyonu):
  `timeline()`.
- Tek öğe, tek keyframe kümesi: `animate(target, frames, options)` daha kısadır ve aynı türde bir nesne döndürür.
- Saat yerine kaydırma konumuyla yürüyen diziler: `scrollTimeline(timeline, ...)` hazır bir zaman çizelgesi alıp kaydırmaya
  bağlar.
- Aynı efekti birçok öğeye küçük gecikmelerle vermek: tek bir `animate()` çağrısındaki `stagger` seçeneği yeter.

## Nasıl çalışır

`timeline(options)` duraklatılmış bir `Playback` döndürür. `defaults` (ve diğer seçenekler) eklediğin her animasyona
uygulanır. Sonra `add(target, frames, stepOptions)` çağrılarını zincirlersin:

- `target` bir öğe, seçici, öğe listesi, nesne, canvas / WebGL hedefi (`canvas2d`, `webgl`), CSS değişkeni sahibi ya da
  başka bir `Playback` (iç içe zaman çizelgeleri) olabilir.
- `frames` bir keyframe dizisi, özellik bazlı keyframe (`{ opacity: [0, 1] }`) ya da kayıtlı keyframe adı (`"fadeIn"`) olur.
- `at` adımın yerini belirler. Sayı, baştan itibaren milisaniyedir. `">"` (varsayılan) son adım bitince başlar, `"<"`
  öncekiyle birlikte başlar, `"+=100"` / `"-=100"` önceki bitişten sonra boşluk ya da bindirmedir, `"<+=50"` önceki
  başlangıçtan 50 ms sonradır, etiket adı o etiketten başlar, `"intro+=200"` etiketten kaydırır.

`label(name, at?)` bir konuma ad verir; `call(fn, at?)` oynatma o ana geldiğinde (ileri ya da geri) bir işlev çalıştırır.
Bir adım, birkaç hedefi birbirinden kaydırmak için `stagger` kullanabilir.

Aynı zaman çizelgesindeki yerel ve JavaScript animasyonları tek saati paylaşır; böylece bir DOM kartı, bir canvas ve bir
WebGL uniform'u uyum içinde ilerler. Genel hız, "hepsini duraklat" ve azaltılmış hareket geçerlidir (azaltılmış harekette,
`essential: true` değilse adımlar son durumlarına atlar).

Zaman çizelgesi sen başlatana kadar hiçbir şey yapmaz: `play()`. Denetimler: `pause()`, `reverse()`, `seek(msYaDaEtiket)`,
`finish()` ve `cancel()`; özellikler `currentTime`, `playbackRate`, `duration` (son adımın bitişi), `state`, `progress()`
(reaktif sinyal, 0..1) ve `finished` (söz; oynatma doğrudan `await` de edilebilir). `onUpdate` ve `onComplete` atanabilir.
`timeline({ autoplay: true })` hemen başlatır.

## Parametreler

`timeline(options?)` animasyon seçeneklerini (`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`, `stagger`,
`essential`, `onUpdate`, `onComplete`, ...) ve her adım için seçenekler içeren isteğe bağlı bir `defaults` nesnesini
alır. `add()` içinde verilen seçenekler varsayılanlara üstün gelir.

## Dönüş değeri

`Playback`. `add`, `label`, `call`, `play`, `pause`, `reverse`, `seek`, `finish` ve `cancel` onu geri döndürür; çağrılar
zincirlenir.

## Örnek

```ts
import { timeline } from "march/motion";

const intro = timeline({ defaults: { duration: 500, easing: "out", fill: "both" } })
  .add(".hero-title", [{ opacity: 0, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }])
  // Three cards one after another, each starting 80 ms after the previous one.
  .add(".card", [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { at: "<+=200", stagger: 80 })
  .label("cta", "+=100")
  .add(".cta", { transform: ["scale(1)", "scale(1.08)", "scale(1)"] }, { at: "cta", duration: 400 });

intro.play();
await intro.finished;
intro.reverse(); // plays the whole sequence backwards (calling it again flips the direction)
```

## Sık yapılan hatalar

- `play()` çağırmayı unutmak: `autoplay: true` yoksa zaman çizelgesi başlatılana kadar duraklatılmıştır.
- Uzun süre sonra adım ekleyip hemen başlamasını beklemek: konumlar saate değil zaman çizelgesine göredir.
- `iterations: Infinity` olan bir adımı olan çizelgenin `duration` değerini okumak: `Infinity` çıkar.
- Her karede ya da her kaydırma olayında yeni zaman çizelgesi kurmak: bir kez kur ve `seek` et.
