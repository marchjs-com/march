`Playback`, March'taki her animasyondan geri aldığın nesnedir. Tek bir eleman için `animate(el, ...)` çağırsan da çok adımlı
bir `timeline()` kursan da bir `Playback` alırsın: oynat, duraklat, ters çevir, ara, bitir ve iptal et düğmeleri olan bir
uzaktan kumanda; bir zaman konumu, bir hız, arayüzde gösterebileceğin bir ilerleme ve bittiğinde çözülen bir promise.
Bir `Playback` birçok animasyonu (farklı elemanlar, bir canvas, bir WebGL uniform'u) tutabilir ve onları tek zaman
çizelgesinde adım adım ilerletir.

Neredeyse hiç kendin `new Playback()` yazmazsın. Onu alır, bir değişkende tutar ve metotlarını çağırırsın.

## Ne zaman kullanılır

- Başladıktan sonra bir animasyonu kontrol etmek (üzerine gelince duraklat, kapanırken ters çevir, kaydırıcıyla ara):
  `Playback`'i tut.
- Adımları sırayla ya da örtüşecek biçimde, etiketlerle çalıştırmak: `timeline()` boş bir `Playback` yapar; `.add()` doldurur.
- Bitişi beklemek: `await playback` ya da `.finished`.
- Kontrol gerekmeyen tek bir animasyon: dönen değeri yok say.

## Nasıl çalışır

Bir `Playback`'in milisaniye cinsinden bir konumu (`currentTime`), bir `state`'i (`"idle"`, `"running"`, `"paused"` ya da
`"finished"`) ve bir öğe listesi vardır: tek animasyonlar (bir eleman, anahtar kareleri, gecikmesi ve yumuşatmasıyla) ya da
içine yerleştirilmiş başka playback'ler; her biri bir başlangıç zamanında. Oynarken konumu ortak saatle ilerletir ve her
öğeyi o zamanda uygular. Tarayıcının yerel çalıştırabildiği animasyonlar (opacity, transform, CSS değişkenleri...) Web
Animations API'ye verilir ve ana iş parçacığı meşgulken bile akıcı çalışmaya devam eder; geri kalanı (canvas, WebGL, sayılar,
nesneler) saat üzerinde örneklenir. İkisi de playback'in zamanını paylaşır; böylece adım adım uyumlu kalırlar.

- `animate(...)` hemen oynar (tutmak için `autoplay: false`). `timeline()` boşta başlar: adımları ekledikten sonra
  `play()` çağır.
- Başka bir playback'in içine yerleştirilmiş playback, en dıştaki playback üzerinden kontrol edilir: iç olanda `play()`
  çağırmak kökü oynatır.
- Genel ayarlar geçerlidir: `motion.config({ speed })` hızı ölçekler, `pauseAll()` onu durdurur; azaltılmış harekette yeni bir
  `play()` doğrudan sona atlar ve tamamlanır (`essential: true` değilse).
- `finished`, bittiğinde **ya da iptal edildiğinde** çözülür. Sondan `play()` yapınca 0'dan yeniden başlar ve yeni bir
  `finished` promise'i olur.

## Özellikler

- `state` - `"idle"`, `"running"`, `"paused"`, `"finished"`.
- `duration` - ms cinsinden toplam uzunluk (bir şey sonsuza dek tekrar ediyorsa `Infinity`).
- `currentTime` - ms cinsinden konum; atama yapmak arar.
- `playbackRate` - hız çarpanı (1 normal, 2 çift, negatif geriye oynar); atama hızı hemen değiştirir.
- `finished` - bitiş için bir promise. Nesne ayrıca thenable'dır; yani `await animate(...)` çalışır.
- `essential` - azaltılmış harekette de çalışmaya devam et (ilerleme çubuğu; süs değil).
- `onUpdate(progress, time)` ve `onComplete()` - atayabileceğin geri çağırmalar.
- `labels`, `items`, `defaults`, `parent` - yapı; senin için salt okunur.
- `animation` - ilk yerel Web Animation ya da `null`; uyumluluk için.

## Metotlar

- `play()` - başlat ya da sürdür. Sondan yeniden başlar; negatif hızla sondan başlar.
- `pause()` - geçerli konumda dur.
- `reverse()` - yönü çevir ve bulunduğun yerden oynat.
- `seek(zamanYaDaEtiket)` - ms cinsinden bir zamana ya da adlandırılmış bir etikete atla, durumu koruyarak (bitmiş ya da boştaki
  playback duraklatılmış olur). Değerleri hemen uygular.
- `finish()` - sona (hız negatifse başa) atla ve tamamla. Sonsuz animasyonlarda mümkün değildir.
- `cancel()` - durdur ve her etkiyi kaldır; elemanlar kendi stillerine döner; `finished`'ı çözer.
- `progress()` - tepkisel 0..1: ilerleme çubuğu çizmek için işaretlemede ya da bir etkide oku.
- `add(target, frames, options)` - bir konuma animasyon ekle: `at` ms, önceki bitişten sonra `"+=100"` / `"-=100"`, önceki
  başlangıçla birlikte `"<"`, bitişinde `">"` ya da bir etiket adı (`"intro+=100"`). `this` döner, çağrılar zincirlenir.
- `label(name, at?)` - bir konumu adlandır. `call(fn, at?)` - oynatma kafası bir konumu geçtiğinde (iki yönde de) fonksiyon çalıştır.

## Örnek

```tsx
import { timeline, stagger } from "march/motion";

function Onboarding() {
  let tl: ReturnType<typeof timeline> | undefined;
  // an action: it builds the timeline when the section is created
  const setup = (el: HTMLElement) => {
    tl = timeline({ root: el, defaults: { duration: 500, easing: "out" } })
      .add("h1", [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }])
      .label("cards")
      .add(".card", [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { at: "cards", stagger: stagger(80) })
      .call(() => console.log("cards in"), "cards+=300");
    tl.play();
    return () => tl?.cancel();
  };
  return <section use:setup>
    <h1>Welcome</h1>
    <div class="card">One</div><div class="card">Two</div><div class="card">Three</div>
    <button on:click={() => tl?.reverse()}>Play it backwards</button>
    <button on:click={() => tl?.seek(0).pause()}>Rewind</button>
  </section>;
}
```

## Sık yapılan hatalar

- Bir `timeline()`'da `play()` çağırmayı unutmak: duraklatılmış başlar. `animate()` kendiliğinden oynar.
- `cancel()` sonrasında `finished`'ı beklemek ve "tamamlandı" saymak: iptalde de çözülür. `state`'e bak ya da `onComplete`
  kullan.
- Sonsuza dek tekrar eden bir şeyde `finish()` çağırmak: hiçbir şey yapmaz. Sonlu bir `iterations` ver.
- Çalışırken `seek` yapıp duraklamış kalmasını beklemek: `seek` durumu korur; `pause()` de çağır.
- `new` ile adımsız bir `Playback` oluşturmak: süresi 0'dır ve hemen biter.
