`Progress`, bir işin ne kadar ilerlediğini gösterir: bir yükleme, içe aktarma ya da kurulum sihirbazı ilerledikçe 0'dan
`max`'a dolan bir çubuk; üstünde isteğe bağlı bir etiket ("report.pdf yükleniyor"), sağında yüzde. Miktar henüz belli
değilse `value`'yu verme; çubuk belirsiz hâle geçer: kısa bir parça çubuk boyunca kayar, bir sayı vaat etmeden
"çalışıyorum" der. Aynı bileşen ince bir ilerleme çizgisi (okuma ilerlemesi, sunum), dikey bir ray ve eşit parçalardan
oluşan bir dizi (bir sihirbazın adımları, zamanlayıcıyla art arda dolan hikâyeler) de çizer.

## Ne zaman kullanılır

- Boyutu bilinen iş (gönderilen bayt, aktarılan satır, biten adım): `value` ve `max` ile **Progress**.
- Boyutu bilinmeyen ama bitecek iş: bir çubuğun yerini tutuyorsa `value`'suz (belirsiz) Progress; yoksa **Spinner**
  ya da **Loader**.
- Adları olan, tıklanabilen sihirbaz adımları: **Steps**. Progress `segments` yalnızca kaçının bittiğini gösterir.
- Bir sınırın ne kadarının dolduğu (kullanılan depolama, dolu koltuklar) da çubuğa uyar: `ariaLabel="Storage used"`
  ver. Kullanıcının verdiği puan (yıldızlar) **Rating**'dir; eğilimiyle birlikte bir sayı **Stat**'tır.

## Nasıl çalışır

`Progress` bir kez çalışır ve isteğe bağlı bir başlık (etiket ve değer) ile dolguyu taşıyan bir çubuk
(`role="progressbar"`) içeren `<div class="m-progress2">` kurar. Yüzde, `value` ve `max`'tan türetilen ve 0–100'e
sıkıştırılan bir değerdir; değişince yalnızca dolgudaki bir CSS değişkeni (`--m-progress`) yeniden yazılır ve dolgu
yeni genişliğe kayarak geçer (clip-path geçişi). Hiçbir şey yeniden çizilmez.

- `value`, `tone`, `label`, `ariaLabel` ve `segments` sinyal ya da erişimci olabilir. `max`, `size`, `showValue`,
  `colors` ve `paint` bir kez okunur.
- `value` `null` / `undefined` ise (ve `segments` ya da `fillRef` yoksa) belirsiz durum oluşur: `is-indeterminate`
  sınıfı, `aria-valuenow` yok. Azaltılmış hareket tercihinde kayan parça durur.
- `variant="line"` dolguyu kırpmak yerine bir dönüşümle (transform) ölçekler; böylece her karede `transform` yazan bir
  sürücü (kaydırma dinleyicisi, animasyon) dolguyu yönetebilir. `fillRef` o sürücüye dolgu öğesini verir.
- `segments`, tek dolgunun yerine `n` eşit parça koyar. `value` dolu parçaları sayar (`max` varsayılan `n`'dir): 5'te
  2.5, iki parçayı ve üçüncünün yarısını doldurur. Değerden önceki parçalar `is-done`, geçerli parça `is-now` alır.
- `segments` ile birlikte `duration` verilirse geçerli parça hareket motorunda (yalnızca o zaman yüklenir) `duration`
  ms'de dolar ve bu dolum gerçekten tamamlanınca `onDone` tetiklenir. `paused` onu durdurur, `value` ya da `run`
  değişimi yeniden başlatır, Progress'in kaldırılması iptal eder. Zamanlı dolum bilgi taşıdığı için azaltılmış hareket
  tercihinde de çalışmaya devam eder.

## Prop'lar

- `value` — 0…`max`, belirsiz için `null` ya da boş. Değer ya da erişimci. Aralık dışı değerler çizimde sıkıştırılır;
  `aria-valuenow` verdiğin değeri bildirir.
- `max` — dolu çubuğun değeri. Varsayılan `100` ya da parça sayısı.
- `label` — çubuğun üstündeki metin; aynı zamanda çubuğun erişilebilir adı. Değer ya da erişimci.
- `ariaLabel` — görünür etiket yokken erişilebilir ad. Varsayılan "Progress" (çevrilir).
- `showValue` — `true` yuvarlanmış yüzdeyi başlığın sağında gösterir; `(percent, value) => metin` fonksiyonu kendi
  metnini yazar ("8 dosyanın 3'ü").
- `valueText` — `(value, max) => string`; ekran okuyucular sayı yerine bunu okur (`aria-valuetext`).
- `tone` — `"primary"` (varsayılan), `"success"`, `"warn"`, `"danger"` ya da `"info"`: dolgu rengi. Değer ya da
  erişimci.
- `color` — dolgu için bir tema renk belirteci (`"brand-blue"`, `"cat-3"`).
- `colors` — birden çok renk: `"brand"` (dört marka rengi, HADİ temasının varsayılanı), belirteç listesi ya da çok
  renkli temada tek rengi zorlayan `"single"`. `paint` onları dizer: `"gradient"` (varsayılan), `"segments"` (eşit
  renk bantları) ya da `"cycle"` (renkler çubuk boyunca akar).
- `size` — çubuk kalınlığı: `"sm"`, `"md"` (varsayılan), `"lg"` ya da piksel sayısı.
- `variant` — `"bar"` (varsayılan) ya da `"line"` (ölçeklenen dolgulu 3px'lik ince çizgi).
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"`: çubuk dik durur ve yukarıdan dolar; üst öğesine bir
  yükseklik ver.
- `track` — `false` dolgunun arkasındaki çubuğu kaldırır. `inverse` — fotoğraf ve video üstünde kullanım için yarı
  saydam çubukta beyaz dolgu (`color` yine dolguyu boyar).
- `smooth` — `false` değeri kaydırmadan hemen izler (her karede sürülen bir değer için).
- `decorative` — ilerlemeyi başka bir metin zaten söylüyorsa çubuğu yardımcı teknolojiden gizler.
- `fillRef` — `(fill) => void`: dışarıdaki bir sürücü için dolgu öğesini alır; çubuk o zaman hiç belirsiz olmaz.
- `segments`, `duration`, `paused`, `run`, `onDone` — yukarıda anlatılan parçalı ve zamanlı dolum.
- `class` — köke eklenen sınıflar.

## Olaylar

`onDone()`, zamanlı her parça için bir kez, `duration` tamamen dolunca tetiklenir (iptal edildiğinde, yeniden
başlatıldığında ya da sayfa canlandırma yapamadığında tetiklenmez). Başka olay yoktur: çubuğu `value`'yu değiştirerek
sürersin.

## Örnek

```tsx
import { Progress, Button } from "march/ui";

function Upload(props: { file: File; url: string }) {
  let $sent = 0;
  let $failed = false;
  const start = () => {
    const xhr = new XMLHttpRequest();
    // the bar follows the signal; only a CSS variable on the fill changes
    xhr.upload.onprogress = (e) => { $sent = e.loaded; };
    xhr.onerror = () => { $failed = true; };
    xhr.open("POST", props.url);
    xhr.send(props.file);
  };
  return <div>
    <Progress value={$sent} max={props.file.size} label={`Uploading ${props.file.name}`} showValue
      tone={$failed ? "danger" : "primary"}
      valueText={(v, max) => `${Math.round(v / 1024)} of ${Math.round(max / 1024)} kilobytes`} />
    <Button on:click={start}>Upload</Button>
  </div>;
}

// stories: five segments, the current one fills in 6 seconds, then the next story opens
function StoryBar(props: { count: number }) {
  let $index = 0;
  let $hold = false;
  return <div on:pointerdown={() => { $hold = true; }} on:pointerup={() => { $hold = false; }}>
    <Progress variant="line" inverse segments={props.count} value={$index} duration={6000} paused={$hold}
      onDone={() => { if ($index < props.count - 1) $index = $index + 1; }} ariaLabel="Stories" />
  </div>;
}
```

## Erişilebilirlik ve klavye

Çubuk; `aria-valuemin="0"`, `aria-valuemax` ve `aria-valuenow` (belirsizken yok) taşıyan bir `role="progressbar"`'dır;
adını `label`, `ariaLabel` ya da "Progress"ten alır. `valueText` çıplak sayı yerine bir cümle verir. Odaklanamaz ve
klavye davranışı yoktur. Dolgu sağdan sola düzenlerde aynalanır. Ekran okuyucular bir ilerleme çubuğunun her
değişimini duyurmaz; "Yükleme tamamlandı" için ayrıca bir **LiveStatus** ya da `announce()` kullan. Yakındaki bir metin
ilerlemeyi zaten söylüyorsa `decorative` çubuğu gizler.

## Sık yapılan hatalar

- `max` başka bir şeyken yüzde vermek: `max={500}` ile `value={40}` %8 çizer. Ham sayıyı ve onun `max`'ını ver ya da
  varsayılan `max` ile yüzde ver.
- Henüz hiçbir şey bilinmezken `value={0}` vermek: bu belirsiz değil, boş bir çubuktur. `null` kullan.
- `max`, `size` ya da `showValue`'yu sinyalle değiştirmek: bunlar bir kez okunur.
- Yüksekliği olmayan bir üst öğede dikey Progress: hiçbir şeye büzülür.
- `duration` olmadan `onDone` beklemek: zamanlı dolum (ve olayı) yalnızca süresi verilmiş parçalarda vardır.
