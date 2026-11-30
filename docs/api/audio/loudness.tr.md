`loudness(source, options)`, bir ses kaynağının ne kadar yüksek duyulduğunu yayın ve akış ölçerlerinin yaptığı gibi, LUFS
(tam ölçeğe göre ses yüksekliği birimi) cinsinden ölçer. Düzey ve RMS dalga biçiminin ne kadar büyük olduğunu söyler;
loudness ise algılanan yüksekliği: bir parçayı sonrakiyle aynı seviyede tutmak ya da akış için -14 LUFS, yayın için -23 LUFS
gibi bir hedefi tutturmak için gereken budur. Sinyal döndürdüğü için bir ölçer ya da uyarı doğrudan okuyabilir.
`LoudnessGraph` bu okumaları geçmiş olarak çizer.

## Ne zaman kullanılır

- Ses yüksekliği ölçeri, "çok yüksek" uyarısı ya da parçaları bir hedefe normalleştirmek: **loudness**.
- Yalnızca zıplayan bir çubuk ya da parıltı: kaynağın kendi `level()` ve `bands()` değerleri daha ucuz ve yeterli.
- Çözülmüş bir dosyayı ya da worker'daki örnekleri çevrimdışı ölçmek: `kWeighting` ve `lufs`'u kendin kullan.

## Nasıl çalışır

`loudness`, kaynağa `onUpdate` ile abone olur; kaynak her ölçüm yaptığında yeni bir okuma hesaplar (ölçüm yalnızca kaynağı bir
şey kullanıyorsa ve öğesi ekrandaysa olur; azaltılmış harekette saniyede iki kez). Her okumada iki kanalın son dalga
biçimi penceresini alır, K ağırlıklandırır (kaynağın örnekleme hızı için `kWeighting`), kanal başına ortalama kareyi alıp
toplar. Bu bloklardan şunları çıkarır:

- `momentary()` — son 400 ms'nin ortalaması, LUFS.
- `shortTerm()` — son 3 sn'nin ortalaması, LUFS.
- `integrated()` — başlangıçtan ya da son `reset()`'ten beri her şeyin yüksekliği: 400 ms'lik bloklar her 100 ms'de
  toplanır ve BS.1770'in dediği gibi geçitlenir (-70 LUFS altı bloklar atılır, sonra kalanların ortalamasının 10 LU'dan
  fazla altındaki bloklar atılır); böylece parçalar arası sessizlik değeri aşağı çekmez.
- `correlation()` — sol ve sağın ne kadar ilişkili olduğu: -1 (ters faz, mono'da birbirini siler), 0 (ilişkisiz, geniş),
  +1 (aynı, mono); `correlationWindow` ms (varsayılan 300) üzerinden ortalanır.

Sessizlik -70 (`LUFS_FLOOR`) ve korelasyon 0 okunur. Pencereler kaynağın kare başına okuduğu şeydir (`fftSize` örnek);
yani örnek-kesin bir ölçerin yaklaşığıdır: durağan malzemede birkaç desibelin onda biri içinde. Hedefi tutturmak için
iyidir, sertifikalı uyumluluk raporu için değil. Geçerli sahiple (`onCleanup`) durur ya da `stop()` çağır; yeni bir parça
için `reset()` geçmişi temizler.

## Parametreler

- `source` — bir `AudioSource` (`audioSource`'tan).
- `options.correlationWindow` — korelasyon ortalama süresi, ms; varsayılan 300 (en az 100).

## Dönüş değeri

`{ momentary, shortTerm, integrated, correlation, reset, stop }`: dört erişimci ve iki işlev.

## Örnek

```tsx
import { audioSource, loudness } from "march/audio";

function StreamingCheck(props: { audio: HTMLAudioElement }) {
  const song = audioSource(props.audio);
  const lu = loudness(song);
  const meter = <p>Measuring…</p> as HTMLElement;
  song.use(meter);                       // readings only run while this element is on screen

  props.audio.addEventListener("ended", () => console.log("Integrated:", lu.integrated().toFixed(1), "LUFS"));
  props.audio.addEventListener("loadstart", () => lu.reset());   // a new track: start the integrated reading again

  return <div>
    {meter}
    <p>Short-term {lu.shortTerm().toFixed(1)} LUFS</p>
    {lu.shortTerm() > -13 ? <strong>Too loud for streaming (target -14)</strong> : null}
    <p>Stereo correlation {lu.correlation().toFixed(2)}</p>
  </div>;
}
```

## Sık yapılan hatalar

- Değerleri okuyup -70 görmek: kaynak başlatılmamış, kimse `use(el)` çağırmamış ya da öğe ekranda değil.
- Kısa ya da değişken sinyalde donanım ölçerle karşılaştırmak: tüm parça için `integrated()` kullan; anlık değerler hızlı oynar.
- Yeni parça başlarken `reset()` çağırmayı unutmak: bütünleşik değer eski parçayı da ortalamaya katmaya devam eder.
- Bileşen dışında çağırıp otomatik durmasını beklemek: yalnızca bir sahiple ya da `stop()` ile durur.
