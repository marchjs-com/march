`stickyReveal(section, options)` uzun bir bölümü kaydırmayla ilerleyen bir hikâyeye çevirir. Bölümün içinde ekranın
üstüne yapışan bir "sahne" vardır; sahnenin içindeki adımlar kullanıcı bölümü kaydırdıkça sırayla gelir: ilk adım hemen
görünür, sonra yukarı doğru solarak çıkarken sıradaki adım aşağıdan yükselerek girer. Ürün turları, özellik anlatımları ve
"nasıl çalışır" sayfaları bu kalıbı kullanır. Durdurma işlevi döndürdüğü için doğrudan `use:` eylemi olarak da çalışır.

## Ne zaman kullanılır

- Sahne ekranda sabit dururken, kaydırma ilerledikçe birbirinin yerine geçen birkaç içerik: `stickyReveal`.
- Kaydırmayla birlikte tek bir öğeyi canlandırmak (solma, hareket, ilerleme etkisi): `scrollTimeline`.
- Derinlik için farklı hızda kayan katmanlar: `parallaxLayers`.
- Görünür olduğunda yalnızca bir kez beliren öğeler: bunun yerine `m:reveal` ortak prop'u ya da `Reveal`.

## Nasıl çalışır

Yapıyı ve yapışkan konumu sen kurarsın; zamanlamayı işlev yapar.

1. `section` uzundur (örneğin `height: 400vh`): bu yükseklik, hikâyenin kaydırma mesafesidir.
2. Alt öğe olan "sahne" `position: sticky; top: 0` ve ekran yüksekliğindedir; bölüm kayarken yerinde kalır.
3. Adımlar (varsayılan `[data-step]`, ya da `steps` ile verdiğin seçici) sahnenin içinde üst üste dizilir; örneğin tek
   hücreli bir grid içinde.

Bölümün kaydırma ilerlemesi 0'dan (tepesi kaydırma alanının tepesine geldiğinde) 1'e (dibi kaydırma alanının dibine
geldiğinde) gider. Bu aralık adım sayısı kadar eşit dilime bölünür. Duraklatılmış bir motor zaman çizelgesi her karede
ilgili noktaya götürülür: ilerleme 0'dayken ilk adım görünür; sonraki her adım kendi diliminin başı civarında solarak
girer (opaklık 0'dan 1'e, 24px aşağıdan yükselir, hafif ölçek değişir), son adım dışındaki her adım dilimin sonu civarında
yukarı doğru solar. Son adım kalır. Her animasyonu etkileyen hız, hepsini duraklat ve ağır çekim ayarları burada da
geçerlidir.

Azaltılmış harekette (reduced motion) adımlar kaymaz ya da yavaşça solmaz: görünen adım, diliminin ortasında hareketsiz
olarak değişir.

İşlev ayrıca ilerlemeyi her karede bölümün üzerine `--m-scroll` CSS özel özelliği olarak yazar (0..1, dört ondalık);
böylece kendi CSS'in ek JavaScript olmadan tepki verebilir (ilerleme çizgisi, arka plan rengi değişimi).

## Parametreler

- `section` - uzun bölüm öğesi (`HTMLElement`).
- `options.steps` - bölümün içindeki adım öğeleri için seçici. Varsayılan `"[data-step]"`. Eşleşme yoksa bölüm tek
  adımlı sayılır.
- `options.source` - sayfa değil de kaydırılan başka bir öğe varsa (örneğin `overflow: auto` olan bir panel) o öğe.
  Varsayılan: sayfa.
- `options.track` - adımları süren geçişi ölçülen eleman, bölümün kendisi değilse (varsayılan: bölüm).
- `options.range` - `[start, end]`: geçişin kullanılan kısmı; `start` 0, `end` 1 olacak şekilde yeniden eşlenir.
  Varsayılan `[0, 1]`.
- `options.axis` - `"y"` (varsayılan) ya da yatay bir anlatı için `"x"` (yana kayan bir kaptaki geniş bölüm).
- `options.onStep` - etkin adım değiştiğinde adımın sırasıyla (0'dan başlar) çağrılır; örneğin yan menüde ilgili öğeyi
  vurgulamak için.

## Dönüş değeri

Durdurma işlevi. Dinleyicileri kaldırıp animasyonu iptal eder. `use:stickyReveal={options}` biçiminde kullanırsan öğe
kaldırıldığında temizlik kendiliğinden yapılır.

## Örnek

```tsx
import { stickyReveal } from "march/motion";

function Tour() {
  let $step = 0;
  // The steps are looked up when the action runs, after the element's children exist.
  return <section use:stickyReveal={{ steps: ".tour-step", onStep: (i: number) => { $step = i; } }} style="height: 400vh">
    {/* The stage sticks to the top; the steps are stacked in one grid cell. */}
    <div style="position: sticky; top: 0; height: 100vh; display: grid; place-items: center">
      <h3 class="tour-step" style="grid-area: 1 / 1">1. Write your page</h3>
      <h3 class="tour-step" style="grid-area: 1 / 1">2. Preview it live</h3>
      <h3 class="tour-step" style="grid-area: 1 / 1">3. Publish</h3>
      <p>Step {$step + 1} of 3</p>
    </div>
  </section>;
}
```

## Sık yapılan hatalar

- Bölüm yüksekliğini ya da sahnedeki `position: sticky` tanımını unutmak: kaydırılacak mesafe olmaz, adımlar hiç
  değişmez.
- Adımları üst üste dizmemek: sahnede çakışmaları gerekir, yoksa sayfa onları alt alta gösterir.
- Sahnenin bir atasına `overflow: hidden` vermek; böyle bir ebeveynin içinde `position: sticky` çalışmaz.
- Adımlar DOM'a girmeden çağırmak: adımlar çağrıldığı anda bir kez toplanır. İçerik sonradan geliyorsa ilkini durdurup
  yeniden çağır.
