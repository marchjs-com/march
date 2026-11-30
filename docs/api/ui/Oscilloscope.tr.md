`Oscilloscope` bir sesin biçimini o anda çizer: laboratuvar osiloskobunun ekranındaki gibi hava basıncıyla inip
çıkan çizgi. Temiz bir ton düzgün bir dalga, bir insan sesi sivri tepeler, sessizlik düz bir çizgi çizer. Her taramayı
dalganın aynı noktasında "tetikleyerek" resmi sabit tutar, hareket akıcı okunsun diye kısa bir fosfor izi bırakır ve
`mode="xy"` ile sol kanalı sağa karşı çizebilir (Lissajous şekli, klasik stereo görüntüsü). İki görünüm hazırdır:
`modern` (temanın renklerinde sade bir panel) ve `crt` (tarama çizgili koyu yeşil tüp). Ses araçlarında, müzik
uygulamalarında, ses özelliklerinde ve mikrofonun çalıştığını gösteren canlı bir süs olarak kullan.

## Ne zaman kullanılır

- Dalga biçiminin kendisini canlı göstermek: **Oscilloscope**.
- Hangi frekansların bulunduğunu göstermek (bas mı tiz mi): **Spectrum**.
- Bir kaydın çubuklarını, oynatma çizgisi ve konum seçmeyle göstermek: **Waveform**.
- Bir hedefe göre ses yüksekliği ya da VU ibreleri: **LoudnessGraph**, **StereoVu**, **LevelMeter**.

## Nasıl çalışır

`Oscilloscope` bir kez çalışır ve isteğe bağlı bir ızgara, tek bir `<canvas>` ve bir boşta metni taşıyan bir
`<div class="m-osc" role="img">` döndürür. Çizim yalnız canvas üzerinde olur.

- **Kaynak.** `source` march/audio'dan geçer: bir `AudioSource` olduğu gibi kullanılır; sayı, `"mic"`, `"demo"`, bir
  öğe ya da akış osiloskobun sahip olduğu bir kaynağa çevrilir. Sonradan verilen farklı kaynak onun yerini alır.
  Burada yapılan kaynak sayfanın ilk kullanıcı hareketinde başlar (sayfada zaten bir hareket olduysa hemen; sayı doğrudan
  başlar). Verdiğin bir `AudioSource`'u başlatmak sana aittir (`await src.start()`, mikrofon için bir tıklamadan).
- **Kareler.** Kaynak yalnız osiloskop ekrandayken okur ve her okumadan sonra geri çağırır; osiloskop da bir kare
  çizer. Ekran dışındayken hiç çizmez; azaltılmış harekette saniyede iki okuma alır.
- **Dalga kipi.** Genişliği `timebase` ms'lik örnek doldurur. `trigger` açıkken her tarama sinyalin 0'dan (ya da
  verilen düzeyden) yükseldiği yerde başlar; periyodik bir ses kaymak yerine sabit durur.
- **XY kipi.** Sol kanal yatay, sağ kanal dikey gider. Tek kanallı giriş çapraz bir çizgi çizeceği için çeyrek periyot
  sonraki kendisiyle eşlenir; yerine bir elips çizilir.
- **İz kalıcılığı.** Her kare öncekini silmek yerine `1 − persistence` kadar soldurur. Boştayken, `motion={false}` ile
  ve azaltılmış harekette kapalıdır.
- **Boşta.** Kaynak yoksa ya da etkin değilse soluk düz bir çizgi (XY'de bir nokta) ve boşta metni görünür.
- Renkler temadan okunur (`--m-osc-line`, `color`'ı izler); tema, `color` ya da `look` değişince yeniden okunur.
  Çizimi etkileyen her prop değişikliği geçerli kareyi yeniden çizer.

## Prop'lar

- `source` — bir `AudioSource`, `"mic"`, `"demo"`, bir `<audio>` / `<video>`, bir `MediaStream` ya da 0–1 bir sayı.
- `mode` — `"wave"` (varsayılan) ya da `"xy"`.
- `trigger` — `true` (varsayılan: 0'dan yükselirken), −1…1 arası bir düzey ya da `false` (serbest akış).
- `timebase` — ekranın enine sığan milisaniye. Varsayılan `20` (50 Hz uğultusunun bir periyodu).
- `persistence` — `0` (yok) ile `0.95` (uzun iz) arası iz kalıcılığı. Varsayılan `0.55`.
- `grid` — `true` (10 × 8 bölme, varsayılan), `false` ya da `{ x, y }` bölme sayısı.
- `look` — `"modern"` (varsayılan) ya da `"crt"`.
- `color` — izin tema renk belirteci (`"brand-green"`, `"success"`). Varsayılan vurgu rengi; CRT'de fosfor yeşili.
- `lineWidth` — px. Varsayılan `2`. `glow` — izin çevresindeki bulanıklığın px'i; yok için `0` / `false`.
  Varsayılan 8 (CRT'de 14).
- `gain` — dikey yükseltme; ekranı aşan değerler kırpılır. Varsayılan `1`.
- `height` — px sayısı ya da CSS uzunluğu. Varsayılan 180 px.
- `label` — erişilebilir ad. Varsayılan "Oscilloscope" (çevrilir).
- `idleText` — sinyal yokken metin. Varsayılan "No signal"; hiçbiri için `false`.
- `draw` — `(ctx, { width, height, samples, color, active }) => void`, her izden sonra senin katmanın (işaretler,
  imleç).
- `motion` — `false` ya da `"none"`: iz kalıcılığı yok. `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Oscilloscope, Button } from "march/ui";
import { audioSource } from "march/audio";

function Scope() {
  // a synthesized loop: no file, no permission, silent unless audible is set
  const demo = audioSource("demo");
  let $xy = false;
  return <div>
    <Button on:click={() => demo.start()}>Start</Button>
    <Button variant="ghost" pressed={$xy} on:click={() => { $xy = !$xy; }}>XY</Button>
    <Oscilloscope source={demo} look="crt" mode={$xy ? "xy" : "wave"} persistence={0.8} height={220}
      draw={(ctx, f) => {
        // a centre marker drawn on top of every frame
        ctx.fillStyle = f.color; ctx.fillRect(f.width / 2 - 1, 0, 2, 6);
      }} />
  </div>;
}

// no audio at all: a number 0–1 drives a synthetic tone
const CpuScope = (props: { load: () => number }) =>
  <Oscilloscope source={() => props.load()} timebase={10} grid={false} idleText="Waiting…" />;
```

## Erişilebilirlik ve klavye

Osiloskop "<ad>: <sözcüklerle düzey>" adlı bir görseldir (`role="img"`): silent, quiet, moderate, loud ya da very
loud (çevrilir) veya "<ad>: No signal". Sözcükler saniyede en çok bir kez değişir, ekran okuyucular boğulmaz.
Odaklanmaz ve klavye eylemi yoktur; denetimleri yanına koy. Azaltılmış harekette iz kalıcılığı yoktur.

## Sık yapılan hatalar

- `source="mic"` verip mikrofon isteminin sayfa açılırken çıkacağını sanmak: kaynak sayfanın ilk hareketinde başlar. Anı
  kendin seçmek için onu `audioSource("mic")` ile kur ve `start()`'ı bir tıklamadan çağır.
- Kayan bir dalga: `trigger`'ı açık tut (varsayılan) ve birkaç periyot gösteren bir `timebase` seç.
- Sessiz bir sinyali görmek için `gain`'i artırıp düz tepeler almak: tam ölçeği aşan her şey kırpılır; mümkünse giriş
  düzeyini yükselt.
- `draw` içinde ağır iş yapmak: her karede çalışır.
