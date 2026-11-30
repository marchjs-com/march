`Waveform` bir sesi, sohbetteki sesli mesajın ya da podcast oynatıcısındaki bölümün gösterildiği gibi dikey çubuklar
sırası olarak çizer: sesin yüksek olduğu yerde uzun, sessiz olduğu yerde kısa çubuklar. Çubuklar elindeki sayılardan
(`peaks`), kendisinin indirip çözümlediği bir ses dosyasından (`src`) ya da bir mikrofon veya akıştan canlı olarak
(`source`) gelebilir; canlıda ses geldikçe sondan kayarak eklenir. Çubukların üstünde ne kadarının çalındığını
(oynatma çizgisi ve renkli çubuklar), isteğe bağlı bölümleri (`regions`) gösterir; `seekable` ile kayıtta atlamak
için basılan, sürüklenen ya da klavyeyle oynatılan bir kaydırıcıya dönüşür. `source` olmadan `live`, hiç ses
gerektirmeyen, yalnızca süs amaçlı bir "kaydediliyor…" hareketidir.

## Ne zaman kullanılır

- Dinlenen ve içinde gezinilen kayıtlar (sesli notlar, podcastler, röportajlar): `peaks` ya da `src` ile, yanına
  `currentTime` / `duration` ve `seekable` eklenmiş **Waveform**.
- Kayıt sırasında mikrofonun ses aldığını göstermek: `source` ya da `live` ile **Waveform**.
- Sinyalin canlı *biçimi* (salınan iz) ya da *frekansları*: **Oscilloscope** ya da **Spectrum**.
- Sesin biçimi olmadan herhangi bir medya için düz ilerleme çubuğu: **Slider** ya da **Progress**.

## Nasıl çalışır

`Waveform` bir kez çalışır. Kök, bölüm bantlarını, çubuklar için tek bir `<canvas>`'ı ve oynatma çizgisini taşıyan bir
iz ile altında bölüm adları sırası bulunan bir `<div class="m-wave">`'dir. Yalnız canvas yeniden çizilir; yeniden
oluşturma yoktur.

- **Çubuklar.** `peaks` ile sayılar çubuk sayısına yeniden örneklenir (`resamplePeaks`: kova başına en yüksek
  değer). `src` ile dosya yalnızca dalga biçimi ilk kez ekrana gelince indirilip çözülür (`decodePeaks`, adres başına
  önbellekli); `duration` verilmemişse dosyanın süresi kullanılır ve `onLoad` çalışır. Sonradan verilen `src` yeni
  dosyayı yükler. `source` ile her 70 ms'de son çubuktan beri en yüksek düzey satır sonuna eklenir (en çok 1024
  çubukluk geçmiş); yeni kaynak yeni bir geçmiş başlatır. `source` olmadan `live` ile bir DOM çubuk sırası
  bileşimci üzerinde (`play()`) canlandırılır: canvas yok, ses kodu yok, kare başına betik yok.
- **Konum.** `progress` (0–1) kazanır; yoksa `currentTime / duration`. Sürüklerken sürükleme konumu gösterilir; hiçbir
  şey konum vermezse kaydırıcı olan dalga biçimi son seçilen konumu hatırlar. Konumdan önceki çubuklar ilerleme
  rengini alır; kaydırıcı olan dalga biçiminin üzerine gelince işaretçiye kadar olan kısım önizlenir.
- **Konum seçme.** `seekable` kökü bir kaydırıcı yapar: basmak atlar, sürüklemek gezdirir (Escape iptal eder), oklar
  ±%5, Page Up / Page Down ±%10, Home / End uçlara götürür. Her seçim `onSeek(progress, seconds)` çağırır. Canlı
  `source`'lu dalga biçimi hiçbir zaman kaydırıcı olmaz.
- **Hareket.** Çubuklar gelince 600 ms içinde büyüyerek belirir, süs çubukları oynar; `motion={false}` ya da
  azaltılmış hareket onları durgun yapar ve canlı kaynağın saniyede iki kez okumasını sağlar.
- Canvas aygıt pikseliyle boyutlanır; tema ya da `color` değişince tema renklerini yeniden okur.
- Kökteki `data-state`: `idle`, `loading`, `ready`, `error` (dosya yüklenemedi) ya da `live`.

## Prop'lar

- `peaks` — 0–1 arası çubuk yükseklikleri, her uzunlukta (`number[]` ya da `Float32Array`); sinyal alabilir.
- `src` — ses dosyası adresi (aynı köken ya da CORS); sinyal alabilir.
- `source` — canlı ses: march/audio'dan bir `AudioSource` ya da ondan yapılabilecek bir şey. Başlatmak sana düşer.
- `live` — `source` olmadan `true`: süs amaçlı kayıt hareketi. Varsayılan `false`.
- `progress` — 0–1 oynatma konumu. `currentTime` / `duration` — saniye cinsinden konum ve uzunluk.
- `regions` — `[{ start, end, label?, color? }]`; süre biliniyorsa saniye, yoksa 0–1. Bantlar çubukların altında,
  adlar aşağıda durur; renkler varsayılan olarak sırayla kategori renkleridir.
- `bars` — sabit çubuk sayısı (genişlikleri kutuyu doldurur). Varsayılan: sığdığı kadar (süs çubuklarında 24).
- `barWidth` / `gap` — px, varsayılan 3 ve 2. `rounded` — yuvarlak çubuk uçları, varsayılan `true`.
- `align` — `"mirror"` (ortalanmış, varsayılan) ya da `"bottom"` (tabana dayalı).
- `height` — çubuk alanının px yüksekliği, varsayılan 48 (`--m-wave-h`).
- `color` / `progressColor` — çubukların (varsayılan sakin gri; canlı çubuklarda vurgu rengi) ve çalınmış çubuklarla
  oynatma çizgisinin (varsayılan vurgu rengi) tema renk belirteçleri.
- `playhead` / `regionLabels` — `false` çizgiyi / ad sırasını gizler. Varsayılan `true`.
- `seekable` — kaydırıcı yap. Varsayılan `false`; sinyal alabilir.
- `label` — erişilebilir ad. Varsayılan "Waveform" (kaynakla "Live waveform").
- `valueText` — `(seconds, duration) => string`, okunan konum. Varsayılan "1:05 of 4:00" ve bölümün adı.
- `motion` — `false`: büyüyerek belirme yok, süs çubukları durgun. `class` — köke eklenen sınıflar.

## Olaylar

- `onSeek(progress, seconds)` — basma, sürükleme ya da tuştan sonra; süre yoksa `seconds` 0'dır.
- `onRegionClick(region, index)` — sürüklemesiz bir basış bir bölümün içine düştü (oraya da atlar).
- `onLoad({ peaks, duration })` — `src` dosyası çözüldü.

## Örnek

```tsx
import { Waveform, Button } from "march/ui";

function VoiceNote(props: { url: string; peaks: number[]; seconds: number }) {
  const audio = new Audio(props.url);
  let $t = 0;
  let $playing = false;
  audio.ontimeupdate = () => { $t = audio.currentTime; };
  audio.onended = () => { $playing = false; };
  const toggle = () => { $playing ? audio.pause() : void audio.play(); $playing = !$playing; };
  return <div class="voice-note">
    <Button variant="ghost" on:click={toggle}>{$playing ? "Pause" : "Play"}</Button>
    {/* stored peaks: no download needed to draw the bars */}
    <Waveform peaks={props.peaks} currentTime={$t} duration={props.seconds} height={32} seekable
      onSeek={(_p, s) => { audio.currentTime = s; }} label="Voice message" />
  </div>;
}

const Episode = (props: { chapters: { start: number; end: number; label: string }[] }) =>
  <Waveform src="/episodes/42.mp3" regions={props.chapters} seekable align="bottom" />;
```

## Erişilebilirlik ve klavye

Kaydırıcıyken: `role="slider"`, odaklanabilir; `aria-valuenow` tam saniye (süre yoksa yüzde), `aria-valuetext`
"1:05 of 4:00, Chapter 2" gibi; böylece çalan bir kayıt saniyede en çok bir kez okunur. Sağdan sola sayfalarda ok
tuşları okuma yönünü izler. Kaydırıcı değilken: "<ad>, <süre>" adlı `role="img"`. Süs çubukları `aria-hidden`'dır.

## Sık yapılan hatalar

- `source={audioSource("mic")}` verip hiçbir şey görmemek: mikrofon kaynağı bir tıklamadan `await source.start()` ile
  başlatılmalıdır.
- Hem `progress` hem `currentTime` vermek: `progress` kazanır.
- `peaks`'i değiştirilmiş (mutate edilmiş) bir diziyle güncellemek: yenisiyle değiştir (`$peaks = [...next]`) ki
  sinyal değişsin.
- Çok uzun dosyalarda `src` kullanmak: her şey tarayıcıda çözülür; tepeleri sunucudan saklayıp ver.
