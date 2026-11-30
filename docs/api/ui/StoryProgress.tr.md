`StoryProgress`, bir hikâye görüntüleyicisinin üstündeki ince çubuk sırasıdır: her hikâye için bir çubuk; görülenler
dolu, sıradakiler boş, şu anki de birkaç saniye içinde dolar. Şu anki çubuk dolunca `onDone`'u çağırır; sonraki hikâyeye
geçtiğin yer orasıdır. Parmağı hikâyenin üstünde tutmak (ya da bir menü açmak) dolmayı olduğu yerde durdurur. Fotoğraf
ve videolar için yapılmış, parçalı bir çizgi **Progress**'tir; bu yüzden medyanın üstünde açık renkte çizilir.

## Ne zaman kullanılır

- Kullanıcının izlediği, zamanla ilerleyen slaytlar (hikâyeler, kendiliğinden ilerleyen tanıtım karuseli):
  **StoryProgress**.
- Sola / sağa dokunma, basılı tutma, aşağı kaydırma ve yanıtlarıyla eksiksiz hikâye görüntüleyici: senin için bir
  StoryProgress çizen **StoryViewer**.
- Bir işin (yükleme, içe aktarma) ilerlemesi ya da bir formun adımları: **Progress** ya da **Steps**; StoryProgress
  yapılan işi değil, parça başına zamanı sayar.

## Nasıl çalışır

`StoryProgress` bir kez çalışır ve `segments`'li bir çizgi `Progress` döndürür (sınıfı `m-story-progress`, kapsayıcının
tam genişliği). `index` ile denetlenir: hangi hikâyenin şu anki olduğuna sen karar verirsin.

- `index`'ten önceki parçalar dolu, sonrakiler boştur; `index`'teki parça hareket motorunda `duration` ms içinde
  (varsayılan 6000) sıfırdan doluya ilerler.
- Bu dolma bitince `onDone()` bir kez çağrılır. `index`'i orada ilerlet (ya da son hikâyeden sonra görüntüleyiciyi
  kapat).
- `index`, `count`, `duration` ya da `run` değiştiğinde yeni bir dolma başlar. `run`, sıra aynı kalıp içerik
  değiştiğinde işe yarar: bir kişinin ilk hikâyesinden sonraki kişinin ilk hikâyesine geçmek `index={0}`'ı korur; çubuğu
  yeniden başlatmak için hikâyenin id'sini `run` olarak ver.
- `paused` dolmayı tam olduğu yerde tutar, `false` olunca oradan devam eder.
- Dolma temel (essential) bir animasyondur: kullanıcı azaltılmış hareket tercih etse bile zamanı tutar (yoksa hikâyeler
  hemen atlanırdı); genel hareket hızı ve "tümünü durdur" yine geçerlidir.
- Sağdan sola sayfalarda çubuklar sağdan dolar.

## Prop'lar

- `count` (zorunlu) — parça sayısı (bu gruptaki hikâyeler).
- `index` (zorunlu) — şu anki parça, 0'dan başlar.
- `duration` — şu anki parçanın dolma süresi (ms). Varsayılan `6000`. Video hikâyede videonun süresini ver.
- `paused` — `true` dolmayı durdurur (parmak basılı, menü açık, yanıt alanı odakta).
- `run` — herhangi bir değer; değişince şu anki dolma baştan başlar (hikâye id'si).
- `onDone` — `() => void`; şu anki parça dolunca çağrılır.
- `label` — `(index, count) => string`, ekran okuyucunun konum için aldığı metin (index 0'dan başlar). Varsayılan
  "Hikâye 2 / 5".
- `color` — dolgu için bir tema renk adı. Varsayılan: fotoğrafın üstünde beyaz.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { StoryProgress, Picture } from "march/ui";

interface Story { id: string; src: string; alt: string; ms?: number }

function StoryFrame(props: { stories: Story[]; close: () => void }) {
  let $i = 0;
  let $hold = false;
  const story = () => props.stories[$i]!;
  const next = () => { if ($i < props.stories.length - 1) $i = $i + 1; else props.close(); };
  return <div class="story" on:pointerdown={() => { $hold = true; }} on:pointerup={() => { $hold = false; }}>
    {/* run={story().id}: a new story restarts the bar even if the index stays the same */}
    <StoryProgress count={props.stories.length} index={$i} run={story().id}
      duration={story().ms ?? 5000} paused={$hold} onDone={next} />
    <Picture src={story().src} alt={story().alt} fit="cover" />
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök "Hikâyeler" adlı bir `progressbar`'dır; `aria-valuenow` şu anki sıra, `aria-valuemax` toplam sayı, `aria-valuetext`
de `label` metnidir ("Hikâye 2 / 5"); böylece konum sayı yerine sözcüklerle okunur. Hareket eden dolgu duyurulmaz.
Klavye davranışı yoktur; çevresindeki görüntüleyiciye denetimleri ver (önceki / sonraki / duraklat düğmeleri, ok
tuşları), çünkü yalnızca zamanla ilerlemek herkese uygun değildir.

## Sık yapılan hatalar

- `onDone` içinde `index`'i değiştirmemek: şu anki çubuk dolu kalır ve hiçbir şey ilerlemez. StoryProgress kendiliğinden
  ilerlemez.
- Başka bir kişinin hikâyelerine aynı sırayla ve `run` vermeden geçmek: çubuk yeniden başlamaz ve yeni hikâye için
  `onDone` bir daha tetiklenmez.
- Durdurmak için `duration`'ı çok büyük bir sayı yapmak: bu dolmayı baştan başlatır. `paused` kullan.
- Azaltılmış hareket tercih eden kullanıcının hiç hareket görmeyeceğini sanmak: dolma temel animasyondur ve yine
  çalışır; bir duraklatma denetimi sun.
