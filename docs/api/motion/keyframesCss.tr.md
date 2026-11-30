`keyframesCss(options)`, hareket motoruna kayıtlı animasyonları **tek bir düz CSS dizesine** çevirir: `@keyframes`
kuralları ve her animasyon için hazır bir sınıf. Sonra bunları çalışma zamanında JavaScript olmadan oynatabilirsiniz:
`<div class="m-anim-fadeUp">`. Statik bir sayfanın, önceden render edilmiş bir kabuğun ya da tanıtım sayfasının
uygulamayla aynı adlı hareketleri tek bir tanımdan almasının yoludur.

## Ne zaman kullanılır

- Betik olmadan yüklenirken canlanması gereken statik sayfalar, önceden render edilmiş HTML ya da yalnızca CSS'ten oluşan
  bileşenler için.
- CSS'i derleme anında bir dosyaya yazmak (bir derleme betiği `keyframesCss()` çağırıp sonucu kaydeder) ya da çalışma
  zamanında bir `<style>` öğesine koymak için.
- Kod içinden denetimli (duraklat, sar, kademeli) oynatmak için `animate(el, "fadeUp")`; bu, ateşle-unut durumu içindir.

## Nasıl çalışır

Her ad için (kayıtlı hepsi ya da verdiğiniz `names`) şunları yazar:

- `@keyframes m-<ad>`: CSS'e çevrilmiş kareler. Özellik birimsiz değilse (`opacity`, `scale`, `z-index`, özel
  özellikler, …) sayılar `px` alır. Kare başına easing'in CSS karşılığı varsa `animation-timing-function` olur.
- `.m-anim-<ad>`: varsayılan zamanlamalı (süre, easing, gecikme, tekrar, yön, fill `both`) `animation` kısaltması.
  Süre yoksa easing'in doğal süresi (yaylar), o da yoksa 300 ms kullanılır. Yay ve sekmeler `linear()` zamanlama
  fonksiyonu alır; `linear()` olmayan tarayıcılar için öncesine yakın bir cubic-bezier yazılır.
- `.m-anim-<ad>:dir(rtl)`: `mirror` ile kaydedilmiş kareler (örneğin `slideInStart`) için sağdan sola öğelerde aynanın
  `@keyframes`'ini oynatan bir kural.
- Azaltılmış hareket: sonda, üretilen her sınıfı 1 ms'lik tek geçişe kısaltan kurallar gelir; hem sistem tercihi
  (`prefers-reduced-motion`) hem uygulama ayarı (`<html data-m-reduced>`) için.

Ön ayarlar (`preset("modalIn", "zoomIn", …)`) yalnızca kendi zamanlamalarıyla sınıflarını alır ve temelin
`@keyframes`'ine işaret eder; bu yüzden `names` verirken temel adı da ekleyin. Yalnızca JavaScript fonksiyonu olarak var
olan easing'lerin CSS karşılığı yoktur ve varsayılan eğriye düşer. Değerleri düz dize ya da sayı olmayan kareler atlanır.

## Parametreler

`options` (isteğe bağlı):

- `names` (`string[]`): yalnızca bu animasyonlar (varsayılan: kayıtlı her şey).
- `prefix` (`string`, varsayılan `"m-"`): keyframe ve sınıfların öneki (`m-fadeUp`, `m-anim-fadeUp`).

## Dönüş değeri

`string`: CSS metni (bir satır sonu ile biter).

## Örnek

```ts
import { installPresets, keyframes, keyframesCss } from "march/motion";

installPresets();
keyframes("wiggle", { transform: ["rotate(-4deg)", "rotate(4deg)"] }, { duration: 160, iterations: 6, direction: "alternate" });

// Build step: write the CSS for the three animations a landing page uses
const css = keyframesCss({ names: ["fadeUp", "pop", "wiggle"] });
// -> "@keyframes m-fadeUp { 0% { opacity: 0; transform: translateY(16px) } … }\n.m-anim-fadeUp { animation: m-fadeUp 320ms … }\n…"
console.log(css);

// In the HTML: <h1 class="m-anim-fadeUp">Hello</h1>  (plays on load, no script)
```

## Sık yapılan hatalar

- `names` içine bir ön ayarın adını temeli olmadan vermek: sınıf, yazılmamış bir `@keyframes`'e başvurur.
- Yalnızca JavaScript easing'lerin (özel fonksiyon) yeniden üretilmesini beklemek: varsayılan eğriye düşerler.
- CSS'i her istekte üretmek: derleme ya da başlangıçta bir kez üretip önbelleğe alın.
