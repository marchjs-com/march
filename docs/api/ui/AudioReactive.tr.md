`AudioReactive`, içine koyduğun her şeyi bir sesle birlikte hareket ettiren bir sarmalayıcı öğedir: görüşmede biri
konuşurken büyüyen avatar halkası, şarkıyla nabız gibi atan oynat düğmesi, basta zıplayan bir logo. Kendisi bir şey
çizmez. `source` kaynağının her okumasında kendi öğesine beş CSS özel değişkeni yazar, her biri 0 ile 1 arası bir
sayıdır: `--m-level` (genel ses yüksekliği), `--m-bass`, `--m-mid`, `--m-treble` ve `--m-peak` (son kareden beri en
yüksek an, yumuşatılmamış). Bu değişkenleri senin CSS'in okur ya da dört hazır efektten biri okur: `pulse`, `glow`,
`ring` ve `bounce`.

## Ne zaman kullanılır

- Sayfadaki bir öğe canlı sese basit ve ucuz bir hareketle tepki vermeliyse: **AudioReactive**.
- Sesi bir resim olarak *göstermek* istiyorsan (iz, frekans çubukları, ibreler, geçmiş): **Oscilloscope**,
  **Spectrum**, **StereoVu**, **LoudnessGraph** ya da **Waveform** kullan; onlar canvas üzerine çizer.
- İzlemek istediğin değer hiç ses değilse (işlemci yükü, yükleme ilerlemesi): AudioReactive yine çalışır, çünkü 0–1
  arası bir sayı erişimcisi de geçerli bir kaynaktır (`source={() => $load / 100}`).

## Nasıl çalışır

Bileşen bir kez çalışır ve `m-ar` sınıflı tek bir öğe döndürür (`as` başka bir şey demedikçe `<div>`). `source`
march/audio'dan geçer: `audioSource(…)` ile yaptığın bir `AudioSource` olduğu gibi kullanılır; başka her şey (sayı
erişimcisi, `<audio>` öğesi, `MediaStream`, `"mic"`, `"demo"`) bir kaynağa çevrilir ve sarmalayıcı kaldırılınca
durdurulur. Sonradan verilen farklı bir `source` ilkinin yerini alır.

- Kaynak yalnızca sarmalayıcı ekrandayken okuma üretir (`source.use(el)`): ekran dışındayken hiçbir şey hesaplanmaz.
  Azaltılmış harekette kaynak her karede değil, saniyede iki kez okur.
- Her okuma `gain` ile çarpılır, 1'e sıkıştırılır, sonra yumuşatılır: yükseliş hemen uygulanır, düşüş `smoothing`
  kadar yavaşlatılır (0 = ek yumuşatma yok). `--m-peak` hiç yumuşatılmaz, keskin kalır.
- Değişkenler hareket saatinin yazma evresinde (diğer DOM yazımlarıyla toplu olarak) ve yalnızca üç ondalıklı metin
  gerçekten değiştiyse yazılır. İlk okumadan önce hepsi `0.000` olur; CSS'in hemen çalışır.
- `onLevel` her okumadan sonra yazılan değerlerle çağrılır.
- Bileşenin kendisinin yaptığı kaynak (sayı, `"mic"`, `"demo"`, öğe ya da akıştan) sayfanın ilk kullanıcı hareketinde
  başlar; sayfada zaten bir hareket olduysa hemen; sayı ise doğrudan başlar. Verdiğin bir `AudioSource`'u başlatmak sana
  aittir (`await source.start()`, mikrofon için bir tıklamadan).

## Prop'lar

- `source` (zorunlu) — neyi dinlediği: bir `AudioSource`, `"mic"`, `"demo"`, bir `HTMLMediaElement`, bir
  `MediaStream`, bir `AudioNode` ya da 0–1 arası sayı / sayı erişimcisi.
- `as` — öğenin etiketi. Varsayılan `"div"`. `span` sarmalayıcı `inline-flex` olarak yerleşir.
- `gain` — 1'e sıkıştırmadan önce her okumayı çarpar. Varsayılan `1`; sessiz mikrofonlar için 1,5–3.
- `smoothing` — düşüşe ek yumuşatma, `0` (varsayılan) ile `0.99` arası.
- `vars` — hangi değişkenlerin yazılacağı. Liste (`["level", "bass"]`) yalnız bunları varsayılan adlarla yazar; nesne
  adlarını değiştirir ya da çıkarır (`{ level: "--talk", peak: false }`; başında `--` olmayan ada eklenir).
  Varsayılan: beşi de `--m-level` … `--m-peak` olarak. Hazır efektler varsayılan adları okur; `level`'ın adını
  değiştirirsen `pulse` durur.
- `effect` — `"pulse"` (düzeyle %12'ye kadar büyür), `"glow"` (çevresinde yumuşak ışık), `"ring"` (büyüyen halka;
  yuvarlak avatarlar için, sarmalayıcıyı da yuvarlar), `"bounce"` (basta yukarı kalkar); biri ya da liste. Sinyal
  alabilir; hiçbiri için `false` / `null`.
- `color` — ışıltının ve halkanın tema renk belirteci (`"brand-green"`, `"success"`). Varsayılan vurgu rengi.
- `intensity` — efektlerin gücü, 0–2'ye sıkıştırılır. Varsayılan `1`. `--m-ar-k` olarak yazılır.
- `motion` — `false` her değişkeni 0'da tutar (hiçbir şey kıpırdamaz); kaynak okumayı sürdürür.
- `onLevel` — her okumadan sonra `{ level, bass, mid, treble, peak }` ile çağrılan `(levels) => void`.
- `class` — ek sınıflar. Diğer öznitelikler (`role`, `aria-label`, `id`, `data-*`, `style`) öğeye geçer; bileşen kendi
  değişkenini (`--m-ar-k`) senin `style`'ının yerine koymaz, ona ekler.

## Örnek

```tsx
import { AudioReactive, Avatar, Button } from "march/ui";
import { audioSource } from "march/audio";

function Speaker(props: { stream: MediaStream; name: string }) {
  // a source made here is ours to start; a MediaStream needs no permission
  const voice = audioSource(props.stream);
  void voice.start();
  return <AudioReactive source={voice} effect="ring" color="brand-green" gain={2}>
    <Avatar name={props.name} />
  </AudioReactive>;
}

function MicCheck() {
  const mic = audioSource("mic");
  let $on = false;
  return <div>
    {/* the microphone asks for permission, so start it from a click */}
    <Button on:click={async () => { await mic.start(); $on = mic.active(); }}>Test microphone</Button>
    {/* own CSS reads the renamed variable: .talk { opacity: calc(.3 + var(--talk) * .7) } */}
    <AudioReactive source={mic} vars={{ level: "--talk", peak: false }} class="talk">
      {$on ? "Listening" : "Off"}
    </AudioReactive>
  </div>;
}
```

## Erişilebilirlik ve klavye

Sarmalayıcı rol eklemez ve odak almaz; süstür. Hareket bir anlam taşıyorsa ("Ada konuşuyor") bunu yakında metinle
söyle ya da sarmalayıcıya `role` ve `aria-label` ver. Azaltılmış harekette `pulse` ve `bounce` boyut ve konum
değiştirmeyi bırakır; `glow` ve `ring` saniyede iki okumayla sesi izlemeye devam eder.

## Sık yapılan hatalar

- `"mic"` verip mikrofon isteminin sayfa açılırken çıkacağını sanmak: kaynak sayfanın ilk hareketinde başlar, yani istem ilk
  tıklama ya da tuştan sonra görünür. Anı kendin seçmek için kaynağı `audioSource("mic")` ile yap ve `start()`'ı bir
  tıklamadan çağır.
- `vars` içinde `level` ya da `bass`'ın adını değiştirip `effect`'i bırakmak: efektler `--m-level` / `--m-bass` /
  `--m-peak` okur.
- Değişkenleri sarmalayıcının dışındaki bir öğede kullanmaya çalışmak: özel değişkenler yalnız aşağı doğru miras
  kalır.
- Değişkenlerle yerleşim özelliklerini (`width`, `top`) canlandırmak: `scale`, `translate`, `opacity`, gölgeler
  kullan.
