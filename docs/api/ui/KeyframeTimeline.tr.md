`KeyframeTimeline`, bir zaman ekseni üzerinde çizilen animasyonlar için düzenleyicidir. Ona bir model verirsin (bir süre
ve izlerin listesi; her iz, adlandırılmış bir hedefin tek bir özelliğini anahtar karelerle canlandırır). Bileşen de bir
oynatma çubuğu (oynat, duraklat, döngü, hız), sürükleyerek gezdiğin bir cetvel, her iz için değer eğrisi ve sürüklenebilir
anahtar kare elmasları olan bir şerit, hedeflerin hareket ettiği bir önizleme sahnesi ve seçili anahtar kareyi
düzenleyen bir denetçi gösterir. Gördüğün şey motorun oynattığıdır: değerler hareket motorunun kendi yumuşatma
eğrileriyle örneklenir; yani bir iz düzenleyicide nasıl görünüyorsa uygulamanda da öyle çalışır.

## Ne zaman kullanılır

- İnsanların hareketi elle tasarladığı bir araç (animasyon düzenleyici, açılış sahnesi hazırlayıcı, tema ya da oyun
  stüdyosu): **KeyframeTimeline** kullan ve `value` modelini belgenin içinde tut.
- Yalnızca tek bir yumuşatma eğrisini ayarlamak: **EasingCurveEditor** (zaman çizelgesi her anahtar kare için bir tane
  gömer).
- Düzenleyici olmadan, kodla animasyon oynatmak: motorun kendisi (`march/motion`'dan `timeline()`). Model,
  `timelineCode(model)` ile bu koda çevrilebilir.
- Video ya da ses üzerinde gezinme çubuğu: tam bir zaman çizelgesi yerine **TimeRuler** ya da Slider.

## Nasıl çalışır

Model düz bir nesnedir: `{ duration, tracks }`. Bir iz `{ id, target, prop, color?, keys }` biçimindedir; `prop`
`"x"`, `"y"` (px), `"scale"`, `"rotate"` (derece) ya da `"opacity"` olur; `keys` ise `{ at, value, easing? }` öğeleridir
ve `at` milisaniyedir. Bir anahtar karenin `easing`'i, o kareyle **biten** parçanın eğrisidir; varsayılan `"in-out"`.
Aynı `target`'ı paylaşan izler aynı önizleme öğesini hareket ettirir.

`value`, her March kontrolü gibi çalışır: `bind:value={$model}`, bir sinyal, canlı `value` ile `onChange` ya da başlangıç
değeri. Bileşen nesneni asla yerinde değiştirmez: her düzenleme (sürükleme, yazılan sayı, eklenen ya da silinen anahtar
kare, yeni yumuşatma) `onChange`'i / yazıcıyı yeni bir modelle çağırır. Model verilmezse `{ duration: 2000, tracks: [] }`
ile başlar.

- Oynatma bir hareket motoru `Playback`'i üzerinde çalışır; bu yüzden genel hız, "hepsini durdur" ve azaltılmış hareket
  geçerlidir. `loop` (varsayılan true) sonda başa sarar; `autoplay` gösterilince başlatır. Oynatma kafası, sahne ve şerit
  vurguları tek bir saatten boyanır; şeritler yalnızca iz ya da anahtar kare eklenip silindiğinde yeniden çizilir, bu
  yüzden sürükleme imleci kaybetmez.
- Anahtar kareler `snap` milisaniyeye yapışır (varsayılan 50, `0` = serbest). Sürüklerken ya da çift tıklarken Alt
  tuşuna basılı tutmak da yapışmayı kapatır. Bir şeride çift tıklamak o ana anahtar kare ekler (değeri o andaki
  eğriden okunur). Bir izin son anahtar karesi silinemez.
- Sahne her hedef için bir önizleme öğesi gösterir (hedefin renginde etiketli bir hap). `renderTarget(name)` kendi
  öğeni döndürür, örneğin gerçek logo; bileşen onu CSS değişkenleriyle (`--m-kt-x`, `-y`, `-s`, `-r`, `-o`) sürer.
- `readonly` / `disabled` bütün düzenlemeleri kilitler; oynatma ve gezinme çalışmaya devam eder.

## Prop'lar

- `value` / `bind:value` / `onChange` — model (yukarıya bak).
- `renderTarget` — `(name) => Element`, bir hedef için kendi önizleme öğen.
- `snap` — ms cinsinden yapışma adımı (varsayılan 50).
- `autoplay` — gösterilince oynatmaya başlar (varsayılan false). `loop` — döngü (varsayılan true).
- `stage` — şeritlerin üstündeki önizleme sahnesi (varsayılan true).
- `transport` — oynatma çubuğu: `true`, `false` ya da `"play"`, `"start"`, `"loop"`, `"time"`, `"speed"` içinden
  tutulacak parçaların dizisi. Çubuk gizliyken de Boşluk tuşu oynatır ve duraklatır.
- `speeds` — hız seçenekleri (varsayılan `[0.25, 0.5, 1, 2]`).
- `inspector` — şeritlerin altındaki anahtar kare denetçisi (zaman, değer, silme, yumuşatma; varsayılan true). `hint` —
  hiçbir şey seçili değilken onun yerinde görünen satır (varsayılan true).
- `curves` — her şeritte çizilen küçük değer eğrisi (varsayılan true).
- `labels` — kendi metinlerin (`timeline`, `playback`, `play`, `pause`, `start`, `loop`, `speed`, `playhead`, `hint`,
  `time`, `value`, `remove`, `easing` ve `keyframe(number, target, prop)` ile `lane(target, prop)` işlevleri).
- `readonly`, `disabled`, `aria-label`, `class` — ortak prop'lar.

## Örnek

```tsx
import { KeyframeTimeline, timelineCode, type TimelineModel } from "march/ui";

function IntroEditor() {
  let $model: TimelineModel = {
    duration: 2400,
    tracks: [
      // the logo slides in from the left and fades up
      { id: "logo-x", target: "logo", prop: "x", keys: [{ at: 0, value: -120 }, { at: 800, value: 0, easing: "out" }] },
      { id: "logo-o", target: "logo", prop: "opacity", keys: [{ at: 0, value: 0 }, { at: 600, value: 1 }] },
      { id: "tag-s", target: "tagline", prop: "scale", keys: [{ at: 600, value: 0.6 }, { at: 1400, value: 1, easing: "back" }] },
    ],
  };
  return <section>
    <KeyframeTimeline bind:value={$model} snap={50} />
    {/* the engine code of what the editor plays */}
    <pre>{timelineCode($model)}</pre>
  </section>;
}
```

## Erişilebilirlik ve klavye

Kök, etiketli bir gruptur. Her anahtar kare odaklanabilir bir `role="slider"`'dır (değeri zamanıdır) ve "Keyframe 2 of
logo x" gibi bir adı vardır: Sol / Sağ onu bir yapışma adımı oynatır (Shift: on adım), Home / End başa / sona götürür,
Enter oynatma kafasını üstüne koyar, Delete ya da Backspace siler. Odak bir alanda değilse Boşluk oynatır ve
duraklatır. Cetvel de bir slider'dır (ok tuşları bir kare, Shift on kare gezdirir). Sahne ekran okuyuculardan gizlidir;
yalnızca modeli yansıtır.

## Sık yapılan hatalar

- Yumuşatmayı anahtar karenin başlangıcına ait sanmak: o, kareyle biten parçaya aittir. İlk karenin `easing`'i hiç
  kullanılmaz.
- Aynı `target` ve `prop` için iki iz: önizlemede sonraki kazanır. Özellik başına tek iz kullan.
- Sırasız ya da yinelenen `at` değerleri hoş görülür (örneklenirken sıralanır), ama aynı anda iki kare eğri değil
  sıçrama üretir.
- Düzenlenebilir aralığın dışındaki değerlerin reddedileceğini sanmak: denetçi yazılan değerleri `PROP_RANGE`'e kırpar,
  ama dışarıdan verdiğin model olduğu gibi kullanılır.
- `$model.tracks[0].keys.push(...)` ile yerinde değiştirmek: düzenleyicinin değişikliği görmesi için yeni bir nesne ata.
