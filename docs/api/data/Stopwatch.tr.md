`Stopwatch`, çalışan bir kronograftır: saniye ibresi dakikada bir tur atan bir kadran, küçük bir 30 dakikalık alt
kadran, dijital gösterge (`00:12.34`), Başlat / Durdur, Tur ve Sıfırla düğmeleri ve en hızlı ile en yavaş turu
işaretlenmiş bir tur listesi. İnsanların elle süre tuttuğu işler içindir: bir antrenman aralığı, bir sunum, bir hız
denemesi, bir laboratuvar adımı. Gerçek zamanı `performance.now()` ile ölçer; animasyonları yavaşlatmak ya da
duraklatmak gösterilen süreyi değiştirmez, ibreler yalnızca onu gösterir. Sıfırla'da ibreler kısa yoldan, bir yay
hareketiyle sıfıra geri uçar.

## Ne zaman kullanılır

- Kullanıcı başlatır, durdurur ve tur alır: **Stopwatch**.
- Günün saatini kadranda göstermek: **AnalogClock** (rakamlar için **FlipClock**).
- Zaman olmayan bir değeri kadranda göstermek (hız, yük): **Gauge** (Stopwatch iki Gauge'dan kurulur).
- Yalnızca metin olarak gösterilecek bir süre (görüşme süresi, video zamanı): sayıyı kendin biçimle ve JSX'e yaz; koca
  bir kadran fazladır.

## Nasıl çalışır

Bileşen üç durum tutar: önceki çalışmalardan biriken süre, şu anki çalışmanın başlangıcı ve turlar. Çalışırken geçen
süre `biriken + (şimdi − başlangıç)`'tır. Bir "vuruş" sinyali göstergenin ve ibrelerin saati yeniden okumasını sağlar:

- Çalışırken ve ekranda görünürken vuruş hareket motorunun her karesinde atar; saniye ibresi akıcı döner.
  `motion={false}` / `"none"` ya da azaltılmış harekette saniyede on kez atar (ibreler adım adım ilerler). Kronometre
  görünümden çıkınca vuruş durur; süre ölçülmeye devam eder, hiçbir şey kaybolmaz.
- Ana kadran, sarmalanan 60 saniyelik ölçekli bir `Gauge`'dır; alt kadran onun yüzüne yerleştirilmiş küçük bir
  Gauge'dır ve ibresi 30 dakikada bir tur atar. Gösterge Gauge'un okuma penceresinde durur; denetimler `Button`'dır.
- İlk düğme önce Başlat, çalışırken Durdur, biriken süre varken Sürdür yazar. İkinci düğme çalışırken Tur, dururken
  Sıfırla'dır (sıfırdayken devre dışı).
- `running` dışarıdan yönetmeyi sağlar: `true` olunca başlar, `false` olunca durur. Düğmeler çalışmaya devam eder; prop
  onlarla çatışmaz (yalnızca kendi değeri değişince iş yapar).
- Zamanlayıcı ve görünürlük gözlemcisi bileşenin sahibine bağlıdır; bileşen kalkınca durur.

## Prop'lar

- `running` — dışarıdan başlat (`true`) ya da durdur (`false`); canlı değer. Verilmezse yalnızca düğmeler yönetir.
- `decimals` — göstergede ve tur listesinde saniyenin kesir basamakları, 0–3. Varsayılan 2 (`00:12.34`).
- `subDial` — 30 dakikalık alt kadran. Varsayılan `true`. Reaktif.
- `texts` — düğme metinleri ve tur adları: `{ start, stop, resume, lap, reset, lapName: (n) => metin }`. Varsayılanlar
  çevrilmiş "Start", "Stop", "Resume", "Lap", "Reset" ve "Lap 3" metinleridir.
- `label` — grubun erişilebilir adı. Varsayılan "Stopwatch".
- `size` — kadranın px genişliği. Varsayılan 240.
- `color` — iki ibrenin de tema renk belirteci. Varsayılan `"danger"`.
- `parts` — parçaları aç ya da kapat: `face`, `ticks`, `numbers`, `subDial`, `readout`, `glass`, `controls`, `laps`
  (varsayılan hepsi açık). `running` ile birlikte `parts={{ controls: false }}` yalnızca gösteren bir kronometre yapar.
- `motion` — `false` ya da `"none"`: ibreler saniyede on kez adımlar ve Sıfırla'da geri atlar (azaltılmış hareketteki
  gibi).
- `class` — köke eklenen sınıflar (`m-stopwatch`; çalışırken ayrıca `is-running`).

## Olaylar

- `onStart(elapsed)` — başladı ya da sürdü; `elapsed`, bu çalışmadan önce biriken ms'dir (temiz başlangıçta 0).
- `onStop(elapsed)` — durdu; o ana kadarki toplam ms.
- `onLap(lap, laps)` — tur alındı: `lap`, ms cinsinden `{ lap, total }`'dır (turun kendi süresi ve sonundaki toplam),
  `laps` listenin tamamı.
- `onReset()` — sıfıra döndü; turlar silindi.

## Örnek

```tsx
import { Stopwatch, type StopwatchLap } from "march/data";

function IntervalTraining(props: { save: (laps: readonly StopwatchLap[]) => void }) {
  let $best = 0;
  let $laps: readonly StopwatchLap[] = [];
  return <section>
    <Stopwatch
      decimals={1}
      texts={{ start: "Başla", stop: "Dur", resume: "Sürdür", lap: "Tur", reset: "Sıfırla", lapName: (n) => `Set ${n}` }}
      // keep the fastest lap in a signal and store all laps on stop
      onLap={(lap, laps) => { $laps = laps; $best = Math.min(...laps.map((l) => l.lap)); }}
      onStop={() => props.save($laps)}
      onReset={() => { $best = 0; $laps = []; }}
    />
    <p>En hızlı set: {($best / 1000).toFixed(1)} sn</p>
  </section>;
}

// display only: the app decides when it runs (a quiz timer)
function QuizClock(props: { active: boolean }) {
  return <Stopwatch running={props.active} size={160} subDial={false} parts={{ controls: false, laps: false }} />;
}
```

## Erişilebilirlik ve klavye

Kronometre, `label` ile adlandırılmış bir `role="group"`'tur. Düğmeler gerçek Button'lardır (Tab, Enter, Boşluk) ve
metinleri o an ne yaptıklarını söyler (Başlat, Durdur, Sürdür, Tur, Sıfırla). Kadran ekran okuyucudan gizlidir; gizli
bir `role="timer"` metni süreyi tam saniye olarak tutar (zamanlayıcı her saniye duyurulmaz, gelindiğinde okunur). Tur
listesi "Laps" adlı nazik bir canlı bölgedir; yeni tur duyurulur, en yeni tur en üsttedir.

## Sık yapılan hatalar

- `setInterval` ve bir sayaç sinyaliyle kronometre kurmak: zamanlayıcılar kayar ve arka plan sekmelerinde durur; bu
  bileşen gerçek zamanı ölçer.
- Durdur düğmesinden sonra `running={true}`'nun onu çalıştırmaya devam etmesini beklemek: düğme kazanır; yalnızca
  uygulama yönetecekse `parts={{ controls: false }}` ver.
- `onStart`'ın argümanını başlangıç zamanı sanmak: bu, biriken süredir (ms), zaman damgası değil.
- `decimals={4}` vermek: 3'e indirilir.
- `color`'a CSS rengi vermek (`"#f00"`): bir tema renk belirteci bekler (`"danger"`, `"brand-blue"`).
