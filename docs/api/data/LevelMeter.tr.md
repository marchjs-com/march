`LevelMeter`, stüdyo mikserindeki LED ışık sütunudur: düzey yükseldikçe önce yeşil, sonra amber, sonra kırmızı yanan
parçalar. Tepe ışığı son zamanlardaki en yüksek parçada bir süre kalır, sonra düşer; kırpılma ışığı sinyal en üste
vurunca yanar ve biri ona basana kadar yanık kalır. Ona ya elindeki bir sayıyı (`value`: işlemci yükü, indirme hızı,
bir puan; bir ya da iki kanal) ya da canlı bir sesi (`source`: mikrofon, bir `<audio>` ögesi, bir görüşmenin
`MediaStream`'i) verirsin; ölçekleme, bölgeler, desibel hesabı ve ekran okuyucu metni bileşende.

## Ne zaman kullanılır

- Hızlı değişen ve bir bakışta okunan düzey (ses girişi, VU ölçer, canlı yük): **LevelMeter**.
- 0'dan bitişe giden bir iş: **Progress**.
- İbreli bir kadranda değer (hız, devir): **Gauge**.
- Etiketi ve yüzdesi olan tek, yavaş bir değer: **Progress** ya da **StatTile**.
- Ölçekli bir tüpte sıcaklık: **Thermometer**.

## Nasıl çalışır

Parçalar bir kez kurulur (yalnızca `segments`, `zones` ya da kanal sayısı değişince yeniden). Yeni bir okuma hiç düğüm
üretmez: tek bir CSS değişkeni (`--m-lm-lit`, yanan parça sayısı) yazar ve `is-peak` sınıfını başka bir parçaya
taşır; böylece saniyede 60 kez güncellenen bir ölçer ucuz kalır.

- **`value` ile:** bir etki `value`'yu okur, `min`…`max`'tan 0–1'e çevirir ve çizer. Kare saati yalnızca bir tepe
  ışığı düşerken çalışır, sonra durur.
- **`source` ile:** `march/audio` gerektiğinde yüklenir (düz bir sayının ölçeri onu hiç indirmez). Kaynak, ölçer
  ekrandayken hareket motorunun saatiyle okunur; DOM motorun yazma aşamasında yazılır. `source`'u başkasıyla
  değiştirirsen eski abonelik temizlenir. Azaltılmış harekette canlı kaynak saniyede iki okuma verir.
- **Kanallar:** `channels` verilmemişse bir `source` ya da iki değerli bir dizi stereo çift (sol ve sağ sütun) verir;
  yoksa tek sütun. Sayı değişince sütunlar yeniden kurulur.
- **Ölçek:** `"linear"` değeri olduğu gibi yerleştirir. `"db"` 0–1 düzeyini desibele çevirir ve `floor` (varsayılan
  −48 dB) ile 0 dBFS arasına yerleştirir; stüdyo ölçerleri böyle okur ve sessiz sesler görünür olur.
- **Bölgeler:** her parça, ortasının `zones`'a göre yerine bakılarak `is-low`, `is-mid` ya da `is-high` sınıfı alır
  (varsayılan: ölçerin %70'inden amber, %90'ından kırmızı).
- **Tepe:** düzey düşünce tepe parçası `peakHold` ms bekler, sonra saniyede ölçerin %60'ı hızla iner
  (`motion={false}` ya da azaltılmış harekette hemen atlar).
- **Kırpılma:** giriş düzeyi eşiğe ulaşınca kanalın kırpılma ışığı yanar, `onClip(channel)` bir kez çalışır ve ışık
  (bir IconButton) basılana kadar yanık kalır; basmak tüm kanalları sıfırlar ve `onClipReset`'i çağırır.
- Tüm dinleyiciler, zamanlayıcılar ve ses aboneliği bileşenin sahibine bağlıdır; bileşen kalkınca durur.

## Prop'lar

- `value` — `min`'den `max`'a bir sayı ya da `[sol, sağ]`. Canlı değer için sinyal ya da erişimci.
- `source` — `value` yerine canlı ses: `march/audio`'dan bir `AudioSource` ya da onu yapan şey (`"mic"`, `"demo"`, bir
  `<audio>` / `<video>`, bir `MediaStream`, bir `AudioNode`, bir sayı erişimcisi).
- `channels` — `1` ya da `2`. Varsayılan: `source` ya da iki sayılı `value` ile 2, yoksa 1.
- `min` / `max` — `value`'nun aralığı. Varsayılan 0 ve 1. Dışındaki değerler sınıra çekilir.
- `orientation` — `"vertical"` (varsayılan, yukarı dolar) ya da `"horizontal"` (satır başından dolar; sağdan sola
  yazında aynalanır).
- `segments` — LED sayısı. Varsayılan 24 (en az 2).
- `zones` — ölçerin kesri olarak `[amberBaşı, kırmızıBaşı]`. Varsayılan `[0.7, 0.9]`.
- `colors` — bölgeler için üç tema renk belirteci. Varsayılan `["success", "warn", "danger"]`.
- `scale` — `"linear"` (varsayılan) ya da `"db"`. `floor` — dB ölçeğinin dibi. Varsayılan −48.
- `ticks` — çubukların yanında ölçek: `true` varsayılan işaretler (`"db"`'de dibin üstündeki 0, −3, −6, −12 … dB;
  `"linear"`'da `min`'den `max`'a beş eşit işaret) ya da kendi işaret listen. Varsayılan kapalı. `tickFormat(mark)` —
  işaretin metni (varsayılan: etkin dilde sayı).
- `peakHold` — tepe ışığının düşmeden önce kaldığı ms; tepe ışığı istemiyorsan `false`. Varsayılan 1500.
- `clip` — `true` (aralığın 0,99'unda yanar), 0–1 arası bir eşik ya da kırpılma ışığı yoksa `false`. Varsayılan `true`.
- `labels` — çubukların altındaki kanal harfleri: `true` (stereoda L / R, tek kanalda yok), kendi metinlerin ya da
  `false`.
- `label` — erişilebilir ad. Varsayılan "Level". `channelNames` — stereo kanalların okunan adları. Varsayılan
  `["left", "right"]`. `clipLabel` — kırpılma düğmesinin adı. Varsayılan "Reset clip". Varsayılan metinlerin hepsi
  çevrilir.
- `format(level, channel)` — okunan değer. Varsayılan: dB ölçeğinde "−12 dB", doğrusalda yüzde.
- `variant` — `"console"` (varsayılan: her temada parlayan LED'li koyu gövde) ya da `"flat"` (sayfanın yüzeyleri,
  parıltısız).
- `size` — çubuk kalınlığı `"sm"`, `"md"` (varsayılan), `"lg"`. `length` — px ya da CSS uzunluğu olarak çubuk boyu
  (varsayılan dikeyde 10rem, yatayda tam genişlik). `gap` — parçalar arası px (varsayılan 2).
- `motion` — `false`: tepe düşmek yerine atlar, LED'ler sönerek değil hemen kapanır.
- `class` — köke (`m-lm`) eklenen sınıflar.

## Olaylar

- `onClip(channel)` — bir kanal kırpılma eşiğine ulaştı (0 = sol ya da tek, 1 = sağ). Her yanışta bir kez çağrılır.
- `onClipReset()` — kırpılma ışığına basıldı ve söndü.

## Örnek

```tsx
import { LevelMeter } from "march/data";
import { audioSource } from "march/audio";
import { Button, toast } from "march/ui";

function MicCheck(props: { cpu: number }) {
  // the microphone asks for permission when start() runs, so start it from a click
  const mic = audioSource("mic");
  return <div class="mixer">
    <Button on:click={() => mic.start()}>Mikrofonu aç</Button>
    {/* decibels make quiet speech visible; the clip light warns when it is too loud */}
    <LevelMeter source={mic} channels={1} scale="db" floor={-60} ticks label="Mikrofon"
      onClip={() => toast("Çok yüksek: mikrofondan biraz uzaklaş")} />
    {/* a plain number: one horizontal column with custom zones and no clip light */}
    <LevelMeter value={props.cpu} orientation="horizontal" segments={32} zones={[0.6, 0.85]} clip={false}
      variant="flat" label="İşlemci" />
  </div>;
}
```

## Erişilebilirlik ve klavye

Her kanal 0'dan 100'e bir `role="meter"`'dır; `label` ile adlandırılır (stereoda "Level, left" / "Level, right") ve
okunan bir değeri vardır ("−12 dB" ya da "%45"). ARIA değeri saniyede en fazla dört kez yazılır; böylece canlı ses ekran
okuyucuyu boğmaz, son okuma her zaman yerine ulaşır. LED'ler, harfler ve ölçek yardımcı teknolojiden gizlenir.
Kırpılma ışığı yanarken `aria-pressed` taşıyan gerçek bir düğmedir: Tab ile ulaşılır, Enter ya da Boşluk sıfırlar.

## Sık yapılan hatalar

- `value`'yu `max={100}` vermeden yüzde (0–100) olarak vermek: 1'in üstü sınıra çekilir, ölçer hep tepede durur.
- `mic.start()`'ı sayfa açılırken çağırmak: tarayıcılar mikrofona yalnızca bir kullanıcı hareketinden sonra izin verir.
  Bir tıklamadan başlat.
- Tek bir sayıyla `channels={2}` vermek: iki sütun da aynı değeri gösterir. `[sol, sağ]` ver.
- "db" ölçeğinde `ticks`'in `min`…`max` cinsinden olmasını beklemek: o ölçekte işaretler dB'dir (0, −6, −12 …).
- Kırpılma ışığını "kapatmak" için CSS ile gizlemek: `clip={false}` kullan; `onClip` da durur.
