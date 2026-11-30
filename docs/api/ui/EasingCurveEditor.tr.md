`EasingCurveEditor`, kullanıcının bir yumuşatma eğrisini (bir animasyonun nasıl hızlanıp yavaşladığını) iki tutamacı
sürükleyerek biçimlendirmesini ve sonucu anında hareket hâlinde görmesini sağlar. Değer bir CSS
`cubic-bezier(x1, y1, x2, y2)` dizgisidir; doğrudan bir CSS `transition`'a, March'ın `animate()` fonksiyonuna ya da
kaydedilen bir temaya gidebilir. `name` verilirse her değişiklik March'ın hareket motoruna o adla da kaydedilir;
uygulamadaki her animasyon eğriyi `easing: "<ad>"` diye kullanabilir. Tasarım araçları, tema düzenleyicileri,
animasyon denetçileri ve "hareket ayarları" sayfaları içindir.

## Ne zaman kullanılır

- Kullanıcının bir yumuşatma eğrisi tasarlaması ya da ince ayar yapması: **EasingCurveEditor**.
- Bilinen birkaç eğriden birini seçtirmek: `EASING_PRESETS` adları üzerinde bir **Select** ya da **RadioGroup**.
- Zaman içinde anahtar karelerle bütün bir animasyonu düzenlemek: **KeyframeTimeline** (içinde sıkışık bir
  EasingCurveEditor kullanır).
- Kodda yalnızca CSS dizgisi ile dört sayı arasında çevirmek: `parseBezier` ve `bezierCss`.

## Nasıl çalışır

Düzenleyici bir **Card**'dır (`.m-ec`): içinde bir grafik, bir yan sütun ve hazır eğriler satırı bulunur.

- Grafik bir SVG'dir: zaman soldan sağa (x, 0–1), ilerleme aşağıdan yukarı (y) akar. Kalın eğri (0, 0)'dan (1, 1)'e
  gider; iki tutamaç onun kontrol noktalarıdır. x 0–1 arasında tutulur; y −0.6 ile 1.6 arasında olabilir; bu, geri
  çekilme (0'ın altına inme) ve aşma (1'i geçme) etkisini verir. Görünen aralık eğriyle birlikte büyür ve sürükleme
  sırasında sabit kalır; tutamaç imlecin altında zıplamaz.
- Grafiğin herhangi bir yerinde sürüklemek yakın olan tutamacı (ya da bastığın tutamacı) taşır. Sürüklerken Shift y'yi
  0.05'lik adımlara oturtur. Her hareket işlenir: sayılar üç ondalığa yuvarlanır, değer sıkışık CSS olarak
  (`cubic-bezier(.34, 1.56, .64, 1)`) geri yazılır (`bind:value` / `onChange`) ve `name` varsa
  `defineEasing(name, css)` çalışır.
- Önizleme (`preview`) hareket motorunun kare saatinde çalışır; genel hız, "hepsini durdur" ve azaltılmış hareket
  geçerlidir (azaltılmış harekette son durumu gösterir). Her turda ileri ve geri gider (her yön `duration` artı kısa
  beklemeler) ve yalnızca ekrandayken çalışır. `move` kipinde bir top eğriyle, yanındaki soluk top doğrusal ilerler;
  `scale` bir topu büyütür, `fade` görünür kılar. Grafikte de eğrinin üstünde bir işaretçi ilerler.
- Yan sütunda dört sayı alanı (x1, y1, x2, y2; hep noktayla yazılır) ve CSS satırı da vardır; `name` verilince
  kaydedilen eğrinin nasıl kullanılacağını gösteren bir not çıkar.
- Hazır eğriler, eğrinin küçük resmini taşıyan düğmelerdir; o anki eğriye eşit olan basılı görünür.
- Dışarıdan gelen bir `value` (değiştirdiğin bir sinyal, başka bir hazır eğri adı) ayrıştırılıp yeniden çizilir.
  `parseBezier`'ın okuyamadığı bir değer (ör. `"steps(4)"`) yok sayılır, eğri olduğu gibi kalır.

## Prop'lar

- `value` / `bind:value` — eğri: bir `cubic-bezier(…)` dizgisi ya da motorun bir eğri adı (`"out"`, `"expo"`,
  `"back"`, `"ease-in"` …). Varsayılan `"cubic-bezier(.34, 1.56, .64, 1)"` (motorun `back` eğrisi). Değişiklikler hep
  `cubic-bezier(…)` olarak yazılır.
- `onChange(css)` — her değişiklikte yeni CSS dizgisiyle çağrılır.
- `name` — eğriyi her değişiklikte bu adla hareket motoruna kaydeder. Diğer form denetimlerinin aksine burada `name`
  bir form alanı adı değildir.
- `presets` — hazır eğri düğmeleri: `{ name, label?, value: [x1, y1, x2, y2] }` dizisi ya da hiçbiri için `false`.
  Varsayılan `EASING_PRESETS`.
- `preview` — `"move"` (varsayılan), `"scale"`, `"fade"` ya da `"none"`.
- `duration` — önizlemenin tek yön süresi, ms, varsayılan `900` (en az 200).
- `compact` — sayıların yanında küçük bir eğri, tek kayan satırda hazır eğriler, CSS satırı yok: bir denetçi için.
- `inputs` — dört sayı alanı, varsayılan `true`.
- `cssLine` — CSS değerini gösteren satır, varsayılan `true`.
- `nameNote` — `name` ile gösterilen "Registered as …" notu, varsayılan `true`.
- `grid` — grafiğin çeyrek çizgileri, varsayılan `true` (0 ve 1 eksenleri hep kalır).
- `handleColors` — iki tutamacın `[birinci, ikinci]` renk belirteçleri. Varsayılan `brand-orange` ve `brand-blue`.
- `labels` — kendi sözlerin: `firstHandle`, `secondHandle`, `presets` ve `curve(css)`, `handleValue(time, progress)`,
  `controlPoint(axis)`, `registered(name)` fonksiyonları. İstediğin kadarını ver; kalanlar çevrilmiş kalır.
- `readonly` / `disabled` — eğri değiştirilemez (sürükleme yok, tuşlar yok, hazır eğriler devre dışı); `disabled`
  ayrıca tutamaçları Tab sırasından çıkarır.
- `aria-label` — düzenleyicinin erişilebilir adı (varsayılan "Easing curve editor"). `class` ve `m:color` her zamanki
  gibi (renk eğri parıltısını, önizleme topunu, işaretçiyi ve seçili hazır eğriyi boyar).

## Olaylar

Her düzenlemede (sürükleme adımı, tuş, sayı değişikliği, hazır eğri tıklaması) `onChange(css: string)`. Ayrı bir
"sürükleme bitti" olayı yoktur.

## Örnek

```tsx
import { EasingCurveEditor, Button } from "march/ui";
import { animate } from "march/motion";

function MotionSettings() {
  let $ease = "out";
  let card: HTMLElement | undefined;
  // replay a sample animation with the registered curve
  const play = () => card && animate(card, { transform: ["translateY(24px)", "none"], opacity: [0, 1] },
    { duration: 600, easing: "app-enter" });
  return <section>
    <EasingCurveEditor bind:value={$ease} name="app-enter" preview="move" />
    <p>Saved value: <code>{$ease}</code></p>
    <Button on:click={play}>Play sample</Button>
    <div class="sample" bind:this={card}>Card</div>
  </section>;
}
```

## Erişilebilirlik ve klavye

Her tutamaç adı ("First handle" / "Second handle") ve değer metni ("time .33, progress 1") olan, odaklanabilen bir
`role="slider"`'dır. Ok tuşları odaktaki tutamacı 0.01 (Shift ile 0.1), Page Up / Page Down ilerlemede 0.1 taşır. Dört
sayı etiketli alanlardır; eğri işaretçi olmadan da tam olarak ayarlanabilir. Grafiğin etiketi CSS değeridir; önizleme
süs amaçlıdır (`aria-hidden`). Zaman her yazı yönünde soldan sağa akar.

## Sık yapılan hatalar

- Değerin hazır eğri adı olarak kalmasını beklemek: ilk düzenlemeden sonra `cubic-bezier(…)` olur.
- `name`'e `"out"` gibi motorda var olan bir ad vermek: düzenleyici onu bütün uygulama için yeniden tanımlar.
- Değeri elle dört sayı olarak saklamak: CSS dizgisini sakla, çevirmek için `parseBezier` / `bezierCss` kullan.
- `value` olarak `steps()` ya da `spring()` eğrisi vermek: düzenleyici yalnızca cubic-bezier eğrilerini düzenler, onu
  yok sayar.
