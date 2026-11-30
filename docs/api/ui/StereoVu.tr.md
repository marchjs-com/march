`StereoVu`, kasetçalardan ya da mikser masasından tanıdığın ibreli ölçer çiftidir: tek panelde yan yana iki VU ölçer,
sol kanal ve sağ kanal; her birinin altında, kanalı fazla yükselince kırmızı yanan küçük bir tepe ışığı. Stereo bir
sesin düzeyini mühendislerin on yıllardır okuduğu gibi gösterir: bilinçli olarak 300 ms'lik "VU" tepkisiyle salınan
bir ibre, üste doğru sıklaşan bir dB ölçeği ve 0 VU'dan yukarısı için kırmızı bölge. Ses ve yayın araçlarında, eski
tarz bir oynatıcıda ya da iki düzeyin bir bakışta karşılaştırılması gereken her yerde kullan. Kadranlar
`variant="vu"` olan iki `Gauge`'dur; StereoVu onları besler, ışıkları ekler ve paneli çizer.

## Ne zaman kullanılır

- Klasik ibreli görünümle sol ve sağ düzey: **StereoVu**.
- Çubuk olarak tek bir düzey (mikrofon denemesi, yükleme ölçeri): **LevelMeter**; her türden tek ibreli kadran:
  **Gauge**.
- Bir teslim hedefine göre LUFS cinsinden ses yüksekliği: **LoudnessGraph**.
- Dalga biçimi ya da frekanslar: **Oscilloscope**, **Spectrum**.

## Nasıl çalışır

`StereoVu` bir kez çalışır ve iki kanallı bir `group` öğesi (`.m-svu`) döndürür; her kanal bir Gauge ile kanal harfini
ve tepe ışığını taşıyan bir alt sıradan oluşur.

- **Düzeyler.** `source` ile march/audio'yu tembel olarak yükler ve panel ekrandayken kaynağın sol / sağ
  düzeylerini okur. `value` ile senin `[sol, sağ]` değerini (ya da ikisi için tek bir sayı) okur; sinyal olabilir.
  Düzeyler 0–1 arası genliklerdir.
- **dB.** Her düzey `vuDb(level, reference)` ile çevrilir: `20·log10(level / reference)`; böylece `reference`
  düzeyi 0 VU okunur. Varsayılan 0,5 −6 dBFS'dir; stüdyolar çoğunlukla 0,126'ya (−18 dBFS) göre ayar yapar.
- **İbreler.** Gauge her ibreyi hareket motorunda oynatır: `"vu"` balistiği (varsayılan), `"spring"` (yay) ya da
  `"none"` (atlama). `motion={false}` ve azaltılmış hareket de atlatır.
- **Tepe ışıkları.** Bir kanal `peak` VU dB'ye ulaşınca ışığı yanar (`onPeak(channel)` her yanışta bir kez çalışır)
  ve son yüksek okumadan sonra `peakHold` ms yanık kalır; `peakHold={0}` basılana dek yanık tutar. Işığa basmak onu
  söndürür ve `onPeakReset(channel)` çağırır. Panel kaldırılınca zamanlayıcılar temizlenir.
- Çift, sağdan sola sayfalarda da her zaman soldan sağa okunur: kanallar fiziksel yanlardır.

## Prop'lar

- `source` — canlı ses: bir `AudioSource` ya da onu yapan şey. Burada yapılan kaynak (`"mic"`, `"demo"`, öğe, akış) sayfanın ilk hareketinde başlar; verdiğin `AudioSource`'u başlatmak sana aittir (`await src.start()`).
- `value` — bunun yerine 0–1 düzeyler: `[sol, sağ]` ya da tek sayı; sinyal alabilir. `source` varken yok sayılır.
- `reference` — 0 VU okunan 0–1 düzey. Varsayılan `0.5`; ≤ 0 değerler varsayılana döner.
- `peak` — ışığın yandığı VU dB; `false` ışıkları kaldırır. Varsayılan `1`.
- `peakHold` — ışığın yanık kaldığı ms; `0` basılana dek tutar. Varsayılan `1200`.
- `redline` — kırmızı bölgenin başladığı VU dB; yok için `false`. Varsayılan `0`.
- `needle` — `"vu"` (varsayılan), `"spring"` ya da `"none"`.
- `caption` — her kadrandaki metin. Varsayılan "VU"; yok için `false`.
- `labels` — paneldeki harfler. Varsayılan `["L", "R"]`. `channelNames` — okunan adlar. Varsayılan
  `["left", "right"]` (çevrilir).
- `label` — panelin erişilebilir adı. Varsayılan "Stereo VU". `peakLabel` — ışık düğmesinin adı, ardından kanal adı
  gelir. Varsayılan "Reset peak".
- `panel` — `"metal"` (fırçalanmış, varsayılan), `"dark"` (siyah konsol) ya da `"wood"` (eski tip kabin).
- `size` — her ölçerin px genişliği. Varsayılan `220`.
- `color` — ibrelerin tema renk belirteci. Varsayılan kadranın koyu mürekkebi.
- `parts` — `{ panel, labels, lights, caption, ticks, glass }`; birini kaldırmak için `false` ver.
- `motion` — `false` ya da `"none"`: ibreler hemen değerde durur. `class` — köke eklenen sınıflar.

## Olaylar

- `onPeak(channel)` — bir ışık yandı (`0` sol, `1` sağ).
- `onPeakReset(channel)` — bir ışığa basıldı ve söndü. Işık süresi dolup kendiliğinden sönünce çağrılmaz.

## Örnek

```tsx
import { StereoVu, Button } from "march/ui";
import { audioSource } from "march/audio";

function Deck(props: { player: HTMLAudioElement }) {
  const song = audioSource(props.player);
  let $clips = 0;
  return <div>
    <Button on:click={async () => { await song.start(); void props.player.play(); }}>Play</Button>
    {/* studio line-up: 0 VU = -18 dBFS; lights latch until pressed */}
    <StereoVu source={song} reference={0.126} peak={2} peakHold={0} panel="dark"
      onPeak={() => { $clips = $clips + 1; }} />
    <p>Overloads: {$clips}</p>
  </div>;
}

// any two numbers, for example levels from a server
const Remote = (props: { left: () => number; right: () => number }) =>
  <StereoVu value={() => [props.left(), props.right()]} panel="wood" size={180} needle="spring" />;
```

## Erişilebilirlik ve klavye

Panel, `label` ile adlandırılan bir `group`'tur. Her kadran "Stereo VU, left" / "Stereo VU, right" adlı, değeri dB
cinsinden olan bir `meter`'dır ve saniyede en çok dört kez okunur. Her tepe ışığı, yanıkken `aria-pressed="true"`
taşıyan ve "Reset peak, left" adlı gerçek bir düğmedir; Tab ile ulaşılır, Enter ya da Boşluk söndürür. Azaltılmış
harekette ibreler atlar ve canlı kaynak saniyede iki kez okur.

## Sık yapılan hatalar

- Bir `AudioSource` verip hiç başlatmamak: ibreler dipte kalır.
- `value`'ya dB değerleri vermek: 0–1 doğrusal düzey alır. Elinde dBFS varsa `10 ** (db / 20)` ile çevir.
- `value`'nun `source` ile birlikte çalışmasını beklemek: `source` varken `value` yok sayılır.
- −18 dBFS civarında duran stüdyo malzemesinde `reference`'ı 0,5'te bırakmak: ibreler zar zor kıpırdar. `0.126`
  kullan.
