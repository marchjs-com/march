`LoudnessGraph`, bir yayın ya da canlı akış aracının ses yüksekliği ölçeridir: bir sesin insanlara *ne kadar yüksek
geldiğini* LUFS (tam ölçeğe göre ses yüksekliği birimi) cinsinden ve bu yüksekliğin son saniyelerde nasıl değiştiğini
gösterir. Akış servisleri ve yayıncılar bir hedef ister (çoğu akış platformu için yaklaşık −14 LUFS, EBU R128
televizyon yayını için −23 LUFS); bu görünüm bir podcast miksleyen ya da canlı yayın yapan kişinin hedefi tutturup
tutturmadığını görmesini sağlar. Üç parçası vardır: üstte sayısal göstergeler, hedef çizgili bir geçmiş grafiği ve
stereo korelasyonun (sol ve sağ kanalın aynı fazda olup olmadığının) ikinci bir grafiği.

## Ne zaman kullanılır

- Bir yapımcı, yayıncı ya da kurgucu bir ses yüksekliği hedefine nişan almalıysa: **LoudnessGraph**.
- Basit bir çubukla "ses var mı, ne kadar güçlü?": **LevelMeter**; kanal başına klasik ibreler: **StereoVu**.
- Sesin frekansları ya da dalga biçimi: **Spectrum** / **Oscilloscope**.
- Görünüm olmadan yalnız sayılar: march/audio'nun `loudness(source)` işlevi `momentary()`, `shortTerm()`,
  `integrated()` ve `correlation()` erişimcilerini verir.

## Nasıl çalışır

`LoudnessGraph` bir kez çalışır ve göstergeleri ve iki LineChart'ı taşıyan bir `group` öğesi (`.m-lg`) döndürür.

- **Girdi.** `source` ile march/audio'yu tembel olarak (yalnız o zaman) yükler, kaynağın ses yüksekliği ölçerini kurar
  ve grafik ekrandayken okur. Ölçer K ağırlıklandırması (ITU-R BS.1770) uygular; anlık (400 ms) ve kısa süreli (3 sn)
  ses yüksekliğini, başlangıçtan beri kapılı bütünleşik ses yüksekliğini ve korelasyonu verir. Bunun yerine `value`
  ile senin `{ momentary, shortTerm, integrated, correlation }` nesneni (sinyal olabilir) okur; başka bir yerde, örneğin
  sunucuda çalışan bir ölçer için. Eksik değer boşluk olarak çizilir.
- **Kayıt.** Hareket motorunun saatinde saniyede `rate` okuma kaydeder; geçmiş `span` saniye uzunluğundadır, eski
  satırlar düşer. Zaman ekseni her zaman tüm aralığı kapsar (başta boş satırlarla doldurulur). Ekran dışındayken,
  `paused` iken ve girdi yokken kayıt durur.
- **Göstergeler.** Her sayı en yeni okumaya `duration` ms içinde geçiş yapar (yarı yolda gelen yeni okuma bulunduğu
  yerden devam eder). `motion={false}` ya da azaltılmış harekette atlar. `paused` iken göstergeler girdiyi izlemeyi
  sürdürür; yalnız grafik durur.
- **Grafikler.** Ses yüksekliği grafiği seçilen çizgileri ve her hedef için düz bir çizgiyi `range` ekseninde çizer;
  korelasyon grafiği −1 … +1'e sabittir ve 80 px yüksekliğindedir. İkisi de tam birer LineChart'tır (ipucu, klavye,
  veri tablosu).

## Prop'lar

- `source` — canlı ses: bir `AudioSource` ya da onu yapan şey. Burada yapılan kaynak sayfanın ilk hareketinde başlar; verdiğin `AudioSource`'u (mikrofon ya da dosya) sen başlatmalısın.
- `value` — kaynak yerine okumalar: `{ momentary, shortTerm, integrated, correlation }`, sayı ya da `null`.
- `span` — geçmişin saniyesi, 2–3600. Varsayılan `30`. `rate` — saniyede kaydedilen okuma, 0,5–60. Varsayılan `10`.
- `show` — ses yüksekliği çizgileri: `"momentary"`, `"shortTerm"`, `"integrated"` içinden. Varsayılan ilk ikisi.
- `targets` — LUFS cinsinden hedef çizgileri `[{ value, label?, color? }]`; hiçbiri için `false`. Varsayılan −14 ve
  −23; `label`'ı olmayan hedef "Target" ve değeriyle adlandırılır.
- `range` — LUFS ekseni `[alt, üst]`. Varsayılan `[-40, 0]`.
- `height` — ses yüksekliği grafiğinin px yüksekliği. Varsayılan `200`.
- `colors` — çizgi başına tema belirteçleri: `{ momentary, shortTerm, integrated, correlation }`. Varsayılanlar `info`,
  `brand-purple`, `success`, `brand-gold`.
- `labels` — okumaların metinleri; `label` — tüm ölçerin adı. Varsayılanlar "Momentary", "Short-term",
  "Integrated", "Correlation" ve "Loudness" (çevrilir).
- `format` — her LUFS sayısı için `(lufs) => string`. Varsayılan sayfanın dilinde bir ondalık; −70 ve altı (sessizlik)
  "–∞".
- `paused` — kaydı durdur. Varsayılan `false`.
- `parts` — `{ readouts, loudness, correlation, targets, legend }`; birini kaldırmak için `false` ver.
- `duration` — gösterge geçişinin ms süresi. Varsayılan `180`. `motion` — `false` ya da `"none"`: göstergeler atlar.
- `class` — köke eklenen sınıflar.

## Olaylar

- `onSample(reading)` — kaydedilen her satırla `{ momentary, shortTerm, integrated, correlation }` (sayı ya da `null`)
  çağrılır; kayıt tutmak ya da kendi uyarıların için.

## Örnek

```tsx
import { LoudnessGraph, Button } from "march/ui";
import { audioSource } from "march/audio";

function MixCheck(props: { player: HTMLAudioElement }) {
  // the element keeps playing to the speakers; the meter only listens
  const song = audioSource(props.player);
  let $paused = false;
  return <section>
    <Button on:click={() => song.start()}>Measure</Button>
    <Button variant="ghost" pressed={$paused} on:click={() => { $paused = !$paused; }}>Freeze graph</Button>
    <LoudnessGraph source={song} paused={$paused} span={60} show={["shortTerm", "integrated"]}
      targets={[{ value: -16, label: "Podcast" }, { value: -14, label: "Streaming" }]} />
  </section>;
}

// readings from a server meter, without the correlation part
const Remote = (props: { meter: () => { shortTerm: number; integrated: number } }) =>
  <LoudnessGraph value={props.meter} rate={4} parts={{ correlation: false }} />;
```

## Erişilebilirlik ve klavye

Ölçer, `label` ile adlandırılan bir `group`'tur. Her gösterge adı, `aria-valuenow`'u ve "-14,2 LUFS" gibi metin
değeriyle bir `role="meter"`'dır (okuma yoksa "no reading"); okunan değer saniyede en çok dört kez değişir.
Grafikler LineChart'tır: başlıklı görseller, noktalar arasında ok tuşlarıyla gezinme ve gizli bir veri tablosu.
Korelasyon çubuğu, faz ölçerlerde olduğu gibi her dilde soldaki −1'den sağdaki +1'e uzanır.

## Sık yapılan hatalar

- Bir kaynak verip `start()`'ı hiç çağırmamak: okuma gelmez, grafik boş kalır.
- `value` ile `source`'u birlikte beklemek: `source` verilince `value` yok sayılır.
- Onu bir teslim belgesi saymak: çözümleyicinin örnek pencereleriyle çalışır ve sabit malzemede birkaç onda bir dB
  içinde kalır; hedefe nişan almak için iyidir, uygunluk raporu için değil.
- `value`'nun döndürdüğü nesneyi yerinde değiştirmek: her okuma için yeni bir nesne (ya da yeni sinyal değeri) ver.
