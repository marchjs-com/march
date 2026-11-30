`TimeRuler`, bir zaman çizelgesinin üstünde duran cetveldir: çentikler, zaman etiketleri ("0s", "0.25s", "0.5s"…) ve
geçerli zamanı gösteren bir oynatma başı çizgisi. Salt okunurken bir çalıştırmanın, animasyonun ya da kaydın nerede
olduğunu gösterir. `onSeek` verince bir sarma çubuğuna dönüşür: cetvelin herhangi bir yerine basmak oraya atlar,
sürüklemek sarar, oynatma başı klavyeyle kullanılan bir kaydırıcı olur. Cetvelin altına çizilen satırlar (izler,
anahtar kareler, bir izlemenin aralıkları) `timePercent(ms, duration)` ile ona hizalanır.

## Ne zaman kullanılır

- Animasyon düzenleyicisinin, video ya da ses izinin, performans izlemesinin zaman ekseni: **TimeRuler**.
- Çentiksiz, düz bir oynatma konumu çubuğu (müzik çalar): **Slider** ya da **Progress** daha basittir.
- Takvim ölçeğinde tarihler (gün, hafta): **Gantt** ya da bir grafiğin zaman ekseni.
- Bileşen olmadan kendi çizimin için çentikler: `timeTicks(duration)`.

## Nasıl çalışır

`TimeRuler` bir kez çalışır ve çentik rayı olan bir `.m-time-ruler` kutusu, `value` verildiyse bir de oynatma başı
çizer.

- Çentikler `timeTicks(duration, { step, major, minor })`'tan (ya da kendi `ticks` fonksiyonundan) türetilen bir
  listedir. `duration`, `step` ya da `major` değişince (erişimci alırlar) ray yeniden çizilir. Her çentik,
  `timePercent(at, duration)` değerine ayarlanan `--m-time-ruler-at` CSS değişkeniyle konumlanır.
- Çakışacak etiketler kenara çekilir: her çizimden sonra ve her boyut değişiminde cetvel ilk etiketi ve sığan her k.
  etiketi (çakışmanın olmadığı en küçük k), yer varsa sonuncuyu da tutar; diğerleri gizlenir (`is-quiet`). Sağ kenarı
  aşacak bir etiket çentiğinin önüne çizilir (`is-end`).
- Oynatma başı her görünüşünde bir kez kurulur. Hareket eden `value` yalnızca konumunu değiştirir; odağını ve süren
  sürüklemesini korur. `value` `null` / `undefined` iken ya da `head={false}` ile kaybolur.
- `onSeek` ile ray ve oynatma başı sürükleme hedefidir (drag davranışı `track`): basış `onSeekStart`'ı çağırır, sonra
  her hareket `onSeek(ms)`'yi 0…duration arasına sınırlanmış ve verildiyse `snap`'ten geçmiş değerle çağırır. Cetvel
  oynatma başını kendisi taşımaz: `value`'yu oynatıcından sen verirsin.
- Boyut gözlemcisi ve sürükleme dinleyicileri bileşenin sahibine bağlıdır; bileşen kalkınca durur.
- `--m-time-ruler-reach` (CSS, varsayılan 0) oynatma başı çizgisini cetvelin altına, zaman çizelgesinin satırları
  boyunca uzatır.

## Prop'lar

- `duration` — cetvel boyunca süre, ms. Zorunlu. Sayı ya da erişimci.
- `value` — ms cinsinden oynatma başı konumu; `null` / `undefined` oynatma başı yok demektir.
- `onSeek(ms)` — cetveli sarılabilir, oynatma başını kaydırıcı yapar; atlanacak zamanla çağrılır.
- `onSeekStart()` — bir sürükleme ya da tuş basışı başlıyor; oynatmayı burada duraklat.
- `step` — ms cinsinden küçük çentik aralığı. Varsayılan: süreye göre seçilir (en fazla yaklaşık 40 çentik).
- `major` — ms cinsinden etiketli çentik aralığı. Varsayılan: süreye göre seçilir (en fazla yaklaşık 8 etiket).
- `minor` — `false` etiketler arasındaki etiketsiz çentikleri kaldırır. Varsayılan `true`.
- `ticks` — `(duration) => { at, major?, label? }[]`: hesaplananlar yerine kendi çentiklerin. `label`'ı olan çentik ana
  olmasa da o etiketi gösterir.
- `format(ms)` — ana çentiğin etiketi. Varsayılan: `"1.5s"` gibi saniye.
- `valueText(ms)` — oynatma başının okunan değeri. Varsayılan `"1.50 s"`.
- `snap(ms, event)` — sürüklenen zamanı yuvarla (karelere, ızgaraya); işaretçi olayı değiştirici tuşları söyler.
- `keyStep` — bir ok tuşunun oynatma başını kaydırdığı ms. Varsayılan 100; Shift on katı kaydırır.
- `head` — `true` (varsayılan), `false` ya da kendi tutamacın olarak kullanılan bir düğüm.
- `headClass` — oynatma başına ek sınıf.
- `labels` — `{ ruler?, playhead? }`: erişilebilir adlar. Varsayılan "Zaman cetveli" ve "Oynatma başı" (Türkçe çevirisi
  hazır).
- `class` — cetvele eklenen sınıflar.

Oynatma başının rengi vurgu rengidir; ortak prop `m:color="brand-orange"` ile değiştir.

## Olaylar

- `onSeek(ms)` — sarılabilir cetvelde her basışta, her sürükleme hareketinde ve her tuş basışında.
- `onSeekStart()` — bir sürüklemenin başında bir kez ve oynatma başının işlediği her tuş basışından önce.

## Örnek

```tsx
import { TimeRuler, timePercent } from "march/data";

function AnimationTrack(props: { player: { time: () => number; seek: (ms: number) => void; pause: () => void } }) {
  const duration = 2000;
  const keyframes = [0, 400, 1250, 2000];
  return <div class="track" style="--m-time-ruler-reach: 48px">
    <TimeRuler
      duration={duration}
      value={props.player.time()}
      onSeekStart={props.player.pause}
      onSeek={props.player.seek}
      // snap to 60 fps frames, or to 100 ms with Shift held
      snap={(ms, e) => (e.shiftKey ? Math.round(ms / 100) * 100 : Math.round(ms / (1000 / 60)) * (1000 / 60))}
      m:color="brand-orange"
    />
    <div class="keys">
      {keyframes.map((at) => <span class="key" style={`inset-inline-start: ${timePercent(at, duration)}`} />)}
    </div>
  </div>;
}
```

## Erişilebilirlik ve klavye

Salt okunurken cetvel süstür (`aria-hidden="true"`): önemli olduğu yerde geçerli zamanı metin olarak yaz. Sarılabilirken
"Zaman cetveli" adlı bir `role="group"`'tur; oynatma başı `aria-valuemin` 0, `aria-valuemax` süre, ms cinsinden
`aria-valuenow` ve okunan `aria-valuetext` taşıyan bir `role="slider"`'dır. Odaklı oynatma başında tuşlar: ← →
(sağdan sola yazında aynalanır) ve ↑ ↓ `keyStep` kadar kaydırır, Shift on katı; PageUp / PageDown on adım kaydırır;
Home ve End uçlara atlar. Tutamaç odak halkası gösterir.

## Sık yapılan hatalar

- `value`'yu güncellemeden sürüklenen oynatma başının hareket etmesini beklemek: cetvel yalnızca `onSeek` ile bildirir.
- `duration`'ı saniye olarak vermek: TimeRuler'daki her zaman milisaniyedir.
- Satırları `timePercent` yerine kendi hesabınla yerleştirmek: süre değişince çentiklerden kayarlar.
- `color="…"` yazmak: `color` prop'u yoktur; `m:color` kullan.
- `step`'in katı olmayan bir `major` seçmek: ana çentikler yalnızca küçük çentik konumlarına düşer, bazı etiketler
  kaybolur.
