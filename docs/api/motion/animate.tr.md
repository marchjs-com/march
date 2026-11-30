`animate(el, frames, options)` bir öğe üzerinde tek bir animasyon oynatır: öğeyi belirginleştirmek, kaydırmak,
ölçeklemek, rengini değiştirmek gibi. March hareket motorunun günlük kullanım girişidir. Motor, özellikler uygunsa
tarayıcının Web Animations API'sini (WAAPI) kullanır; böylece `transform` ve `opacity` compositor'da çalışır ve
JavaScript meşgulken bile akmaya devam eder. WAAPI'nin anlatamadığı durumlarda ortak kare saatine (clock) düşer. Hangi
yolla çalışırsa çalışsın animasyon küresel hareket ayarlarına uyar: hız, "hepsini durdur", ağır çekim ve kullanıcının
azaltılmış hareket tercihi.

## Ne zaman kullanılır

- Elinizde referansı olan bir öğeye tek seferlik efekt (rozet açılışı, vurgu parlaması, hatalı gönderimde sallanma):
  **animate**.
- `<If>` / `<For>` ile oluşturulan ya da kaldırılan bir öğenin girişi ve çıkışı: aynı motoru kullanan `transition:`
  yönergesi (`transition:fade`) daha kısadır.
- Eklenen, silinen ve yeri değişen liste öğeleri: **animateList**.
- DOM hedefi olmayan sayı, vektör ya da renk (sayaç): **animateValue**.
- Birbirine bağlı çok sayıda animasyon (sıralı akış): motorun `timeline()` yapısı; `animate` onun tek adımıdır.

## Nasıl çalışır

`animate` hemen bir **Playback** döndürür ve (`autoplay: false` vermediyseniz) başlatır. Hiçbir şey reaktif değildir:
animasyon sinyal okumaz ve yeniden çalışmaz. Öğe kaldırılırsa animasyon sadece biter.

- Anahtar kare dizisi (`[{ opacity: 0 }, { opacity: 1 }]`) ya da özellik indeksli nesne (`{ opacity: [0, 1] }`) ile
  durumları siz anlatırsınız; zamanlamayı motor tamamlar.
- Bir metin verirseniz `defineMotion({ keyframes })` ile kaydettiğiniz adlandırılmış anahtar kareler (ör. `"fadeIn"`)
  kullanılır.
- Yalnız compositor gerektiren özellikler (`transform`, `opacity`, `filter`) yerel çalışır. `width`, `top` gibi
  özellikleri animasyonlamak da çalışır; ancak geliştirme kipinde March bunun compositor-only olmadığını özellik
  başına bir kez uyarır.
- Azaltılmış hareket: `essential: true` vermediyseniz animasyon çalışmaz, doğrudan bitiş durumuna atlar. `essential`
  yalnız bilgi taşıyan şeyler için kullanılmalıdır (ilerleme göstergesi gibi).
- WAAPI olmayan bir öğe (test DOM'u) bitiş durumunu hemen alır; böylece `finished` bekleyen kod yine çalışır.

## Parametreler

- `el` (`Target`): hedef. Genellikle bir öğedir, ama motorun sürücüsü olan her hedef tip olarak kabul edilir ve olduğu gibi
  verilir, tür dönüştürmeye gerek yoktur: düz bir nesne, canvas 2D bağlamı (`canvas2d`), CSS değişken tutucusu (`cssVars`),
  hedef listesi; bkz. `defineDriver`.
- `frames` (`Keyframe[] | PropertyIndexedKeyframes | string`): neyin animasyonlanacağı, yukarıdaki gibi.
- `options`:
  - `duration` (ms): varsayılan küresel süredir (240 ms; hareket karakterine göre ölçeklenir).
  - `delay`, `endDelay` (ms), `iterations` (`Infinity` döngü), `direction`, `fill` (`"forwards"` bitiş durumunu tutar).
  - `easing`: CSS easing, motorda kayıtlı bir ad (`"out"`, `"in-out"`, `"expo"`, `"back"`, `"spring"`, `"bounce"`...)
    ya da `(t) => number` fonksiyonu. Varsayılan `"out"`.
  - `stagger`: birden çok hedefi animasyonlarken hedefler arası ms ya da `stagger()` fonksiyonu.
  - `essential`, `autoplay`, `js` (JS yolunu zorla), `onUpdate(progress, time)`, `onComplete()`.

## Dönüş değeri

Bir `Playback`: `play()`, `pause()`, `reverse()`, `seek(ms)`, `finish()`, `cancel()`, `playbackRate`, `currentTime`,
`progress()` ve animasyon bitince (iptalde de) çözülen `finished` promise'i. Playback'in kendisi de beklenebilir
(`await animate(...)`).

## Örnek

```tsx
import { animate } from "march/motion";

function SaveButton() {
  let $busy = false;
  let badge!: HTMLElement;

  const onSave = async () => {
    $busy = true;
    await save();
    $busy = false;
    // Pop the badge in, wait for it, then fade it out again and keep the end state
    await animate(badge, [{ transform: "scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 280, easing: "spring", fill: "forwards" });
    await animate(badge, { opacity: [1, 0] }, { delay: 1200, fill: "forwards" });
  };

  return (
    <div>
      <button on:click={onSave} disabled={$busy}>Save</button>
      <span bind:this={badge} style={{ opacity: 0 }}>Saved</span>
    </div>
  );
}
```

`stagger(40, { from: "center" })` bir gecikme fonksiyonu döndürür; birden çok öğeyi aynı anda animasyonlarken
`{ stagger: stagger(40) }` biçiminde verin (`animate(elemanListesi, ...)`).

## Sık yapılan hatalar

- Varsayılan `fill: "none"` ile öğenin eski haline sıçramasına şaşırmak: stil yalnız animasyon çalışırken uygulanır.
  `fill: "forwards"` verin ya da son stili kendiniz yazın.
- Uzun listede yerleşim özelliklerini (`width`, `height`, `top`, `left`) animasyonlamak. `transform` ve `opacity`
  tercih edin.
- `finished` promise'inin `cancel()` ile de çözüldüğünü unutmak; önemliyse oynatma durumuna bakın.
- Azaltılmış hareket isteyen kullanıcılarda animasyonun çalışacağını sanmak. `essential` yoksa bitiş durumuna atlar.
