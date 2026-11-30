`Spectrum` bir seste şu an hangi frekansların bulunduğunu gösterir: bir yanda pes sesler (bas, davulun kick'i, bir
erkek sesinin gövdesi), öbür yanda tiz sesler (ziller, konuşmadaki "s"); her çubuk sesin o kısmı ne kadar yüksekse o
kadar uzundur. Bir oynatıcının "müzik görselleştiricisi", bir ses aracının çözümleyicisi ya da mikrofonun bir şey
duyduğunun eğlenceli işaretidir. Çubuklar kulağın perdeyi duyduğu gibi logaritmik bir frekans ölçeğine yayılır;
böylece bas da tiz kadar yer alır. Çubukların üstünde yavaşça düşen küçük tepe başlıkları durur ve dört yerleşim
hazırdır: `bars`, `mirror`, `circle` ve `line`. Tek bir tema rengiyle, dört HADİ marka rengiyle ya da kendi
listenle renklendir.

## Ne zaman kullanılır

- Canlı sesin frekans içeriği: **Spectrum**.
- Dalga biçiminin kendisi (zamana göre iz): **Oscilloscope**.
- Bir kaydın tüm uzunluğu boyunca ses yüksekliği, konum seçmeyle: **Waveform**.
- Tek bir düzey, ibreler ya da LUFS hedefleri: **LevelMeter**, **StereoVu**, **LoudnessGraph**.
- Sayfada yalnız sesle *hareket etmesi* gereken bir şey: **AudioReactive** (canvas yok).

## Nasıl çalışır

`Spectrum` bir kez çalışır ve tek bir `<canvas>` ile bir boşta metni taşıyan bir `<div class="m-spec" role="img">`
döndürür.

- **Kaynak.** `source` march/audio'dan geçer: bir `AudioSource` olduğu gibi kullanılır; sayı, `"mic"`, `"demo"`, bir
  öğe ya da akış görünümün sahip olduğu bir kaynağa çevrilir ve sonradan verilen farklı kaynak onun yerini alır.
  Burada yapılan kaynak sayfanın ilk kullanıcı hareketinde başlar (sayfada zaten bir hareket olduysa hemen; sayı doğrudan
  başlar). Verdiğin bir `AudioSource`'u `await src.start()` ile başlatmak sana aittir (mikrofonu bir tıklamadan).
- **Okumalar.** Kaynak sesi yalnız görünüm ekrandayken FFT ile çözümler ve her okumadan sonra geri çağırır. Görünüm
  FFT kutularını `minHz` ile `maxHz` arasında (log ya da doğrusal) `bars` banda toplar, `gain` uygular, tepe
  başlıklarını saniyede `peakFall` yükseklik kadar indirir (daha yüksek bir çubuğa hemen çıkarır) ve çizer.
- **Yerleşimler.** `bars`: alttan; `mirror`: orta çizgiden yukarı ve aşağı; `circle`: bir halkanın çevresinde
  ışınlar (varsayılan yükseklik 240 px); `line`: yumuşak dolgulu bir eğri. `bars` ve `mirror`'da sessiz çubuk daha
  soluk da çizilir; biçim yalnız renge dayanmaz.
- **Renkler.** `color` tek bir belirteç verir; `colors` pesten tize birden çok renk verir, gradyan ya da keskin
  `segments` olarak (`circle`'da halkanın çevresinde). Renkler temadan okunur, tema ya da prop'lar değişince yeniden
  okunur.
- **Boşta.** Etkin kaynak yoksa çubuklar düz ve soluk durur, boşta metni görünür.
- Ekran dışındayken hiçbir şey hesaplanmaz ya da çizilmez; azaltılmış harekette kaynak saniyede iki kez okur ve
  başlıklar kapalıdır.

## Prop'lar

- `source` — bir `AudioSource`, `"mic"`, `"demo"`, bir `<audio>` / `<video>`, bir `MediaStream` ya da 0–1 bir sayı.
- `variant` — `"bars"` (varsayılan), `"mirror"`, `"circle"` ya da `"line"`.
- `bars` — çubuk sayısı. Varsayılan `48`.
- `scale` — `"log"` (varsayılan) ya da `"linear"`. `minHz` / `maxHz` — gösterilen aralık. Varsayılan `30` ve `16000`.
- `peaks` — düşen başlıklar. Varsayılan `true`. `peakFall` — saniyede tam yükseklik cinsinden düşüş hızları.
  Varsayılan `0.5`.
- `gap` / `radius` — çubuklar arası boşluk ve köşe yarıçapı, px. Varsayılan `2` ve `2`.
- `gain` — yükseltme. Varsayılan `1`.
- `color` — tek tema renk belirteci. Varsayılan vurgu rengi.
- `colors` — `"brand"` (turuncu, mavi, yeşil, mor), bir belirteç listesi ya da `"single"` (`color`'ı kullan).
- `paint` — birden çok rengin dizilişi: `"gradient"` (varsayılan) ya da `"segments"`.
- `height` — px sayısı ya da CSS uzunluğu. Varsayılan 160 px (`circle` için 240 px).
- `label` — erişilebilir ad. Varsayılan "Spectrum" (çevrilir).
- `idleText` — sinyal yokken metin. Varsayılan "No signal"; hiçbiri için `false`.
- `draw` — `(ctx, { width, height, values, peaks, edges, color, active }) => void`, her kareden sonra senin katmanın;
  `edges` Hz cinsinden çubuk sınırlarıdır, etiketler için işe yarar.
- `motion` — `false` ya da `"none"`: düşen başlık yok. `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Spectrum, Button } from "march/ui";
import { audioSource } from "march/audio";

function Visualizer(props: { player: HTMLAudioElement }) {
  // the <audio> keeps playing to the speakers; the analyser only listens
  const song = audioSource(props.player);
  let $look: "bars" | "mirror" | "circle" | "line" = "mirror";
  return <div>
    <Button on:click={async () => { await song.start(); void props.player.play(); }}>Play</Button>
    <Button variant="ghost" on:click={() => { $look = $look === "mirror" ? "circle" : "mirror"; }}>Change look</Button>
    <Spectrum source={song} variant={$look} colors="brand" bars={64} gap={1} label="Now playing" />
  </div>;
}

// speech only: a narrower range, one colour, no caps
const Voice = (props: { mic: ReturnType<typeof audioSource> }) =>
  <Spectrum source={props.mic} variant="line" color="success" minHz={80} maxHz={8000} peaks={false} height={96} />;
```

## Erişilebilirlik ve klavye

Görünüm "<ad>: <sözcüklerle düzey>, loudest near <frekans>" adlı bir görseldir (`role="img"`), örneğin "Spectrum:
loud, loudest near 220 Hz" (Türkçe arayüzde çevrilmiş hâli) ya da "<ad>: No signal". Ad saniyede en çok bir kez
değişir, ekran okuyucular boğulmaz. Odaklanmaz ve klavye eylemi yoktur. Azaltılmış harekette başlıklar kapanır ve
çubuklar saniyede iki kez güncellenir.

## Sık yapılan hatalar

- `source="mic"` verip mikrofon isteminin sayfa açılırken çıkacağını sanmak: kaynak sayfanın ilk hareketinde başlar. Anı
  kendin seçmek için `audioSource("mic")` ile kur ve `start()`'ı bir tıklamadan çağır.
- Konuşma için 16 kHz'e kadar göstermek: görünümün çoğu boş kalır. `minHz` / `maxHz`'i malzemeye göre daralt.
- `colors` verip `color`'ın uygulanmasını beklemek: liste kazanır; `color`'ı kullanmak için `colors="single"` ver ya
  da hiç verme.
- `draw` içinde pahalı iş yapmak: her karede çalışır.
