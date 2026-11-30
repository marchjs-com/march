`LedBoard`, dükkân kapılarının üstünde ya da stadyumlarda gördüğün türden hareketli bir LED tabeladır. En basit
halinde bir `text` gösterir: kısa metin ortada durur, uzun metin kayıp geçer. Bunun yerine `scenes` verirsen art arda
sahneler oynatan küçük bir gösteriye dönüşür: metin, piksel emoji, ağızlı gözler, piksel çizim, canlı saat, geri sayım,
değişen rakamları yuvarlanan skor, haber bandı, ses çubukları. Sahneler silme, çözülme, piksel yağmuru ya da iris
geçişiyle değişir. Diğer LED parçalarından kurulmuştur (ekran için LedMatrix, PixelFont metin motoru, PixelSprite
çizimleri ve LedEyes yüzleri); bu yüzden tüm LED görünüm prop'ları burada da çalışır.

## Ne zaman kullanılır

- Hareketli ya da değişen LED içeriği (karşılama mesajı, duyuru, skor tabelası, geri sayım bandı): **LedBoard**.
- Tek bir duran etiket: **PixelFont** (daha hafif, saat çalışmaz). Tek bir emoji: **PixelSprite**. Yalnız gözler:
  **LedEyes**.
- Gerçek bildirimler, fiyatlar ya da güvenilir biçimde okunması gereken her şey: normal metin, `Toast` ya da `Banner`.
  Panoyu bilginin tek yeri olarak değil, göz alıcı ek bir katman olarak kullan.

## Nasıl çalışır

Pano kendi zamanını hareket motorunun saatinde tutar. Yalnız `playing` false değilken, pano ekrandayken, klavyeden
duraklatılmamışken ve (`pauseOnHover` ile) üzerine gelinmemişken ilerler; genel hareket hızı ve duraklatma uygulanır.
Her adımda o anki sahne kendini bir resme çizer; resmi bir LedMatrix boyar (yalnız değişen LED'ler).

- **Sahne süresi.** Sığan metin `duration` kadar, yoksa `2 × pause` (en az 2,4 sn) ortada durur. Sığmayan metin
  `direction` yönünde, saniyede `speed` LED hızla tamamen geçene kadar kayar. Diğer varsayılanlar: gözler 3,2 sn,
  emoji / piksel 2,6 sn, saat, geri sayım ve skor 5 sn, çubuklar 6 sn. Sonra sonraki sahne kendi geçişiyle başlar;
  sonuncudan sonra pano baştan başlar ya da `loop={false}` ile sonda kalır.
- **Boyut.** Metin ve çizim `scale` ile çizilir (her yazı tipi pikseli scale × scale bir blok olur; "auto" = satır ÷ 8,
  en çok 3). Çok geniş gelen duran metin daha küçük ölçeğe iner. Emoji ve piksel çizimler sığan en büyük tam ölçeğe
  büyür ve gelişte bir kez zıplar.
- **Canlı veri.** Bir sahnenin `text`, `score` ve `ticker` değerleri fonksiyon olabilir; sahne oynarken okunur.
  Fonksiyon olarak verilen metin her zaman durur (asla kaymaz) ve değeri değiştiğinde değişen sütunlar yuvarlanır:
  eski rakamlar yukarı çıkar, yenileri aşağıdan gelir. Saat ve skor da aynı biçimde yuvarlanır.
- **Yeniden başlama.** Yeni bir `scenes` listesi, yeni `text` ya da herhangi bir yerleşim prop'unun (`cols`, `rows`,
  `font`, `scale`, `speed`, `effect`, `ink`…) değişmesi o anki sahneyi yeni ayarlarla yeniden başlatır.
- **Azaltılmış hareket** (ya da `motion={false}`): metin sığan sayfalara bölünür ve tek tek gösterilir; kayma, yanıp
  sönme, dalga, yuvarlanma ve geçiş olmaz; sahneler yine birbirini izler.
- `bars` sahnesi `march/audio`'yu yalnız böyle bir sahne varsa yükler ve kaldırılınca kaynağı kullanmayı bırakır.
- DOM: LedMatrix'i (o anki sahneyle adlandırılan bir görsel) ve görünmez bir canlı bölgeyi tutan
  `<div class="m-led-board" role="region" tabindex="0">`.

## Prop'lar

- `text` — gösterilecek metin, emoji için `:heart:`; `scenes={[{ text }]}` ile aynı. `scenes` doluysa yok sayılır.
- `scenes` — sırayla oynayan sahneler (aşağıya bak).
- `cols` / `rows` — yatay / dikey LED sayısı. Varsayılan 64 × 16 (en az 4 × 5).
- `direction` — uzun metnin hareket yönü: `"left"` (varsayılan), `"right"`, `"up"`, `"down"` (yukarı / aşağı metni
  satırlara böler ve dikey taşır).
- `speed` — saniyede LED cinsinden kayma hızı. Varsayılan 30.
- `pause` — ms cinsinden bekleme: duran metin `2 × pause` sürer (en az 2400); daktilo, sayfalanan ve dikey metin sonda
  bekler. Varsayılan 1400.
- `effect` — `"none"` (varsayılan), `"typewriter"` (harfler imleçle tek tek belirir), `"blink"`, `"wave"` (harfler
  dalgalanır), `"rainbow"` (renkler boydan boya akar).
- `font` — `"5x7"` (varsayılan) ya da `"8x8"`. `spacing` — harfler arası LED (varsayılan 1).
- `scale` — 1–4 ya da `"auto"` (varsayılan; 16 satırda 2).
- `ink` — metin rengi (`"#ff8a00"`); varsayılan ekranın rengi.
- `transition` — `"wipe"` (varsayılan, parlak bir kenarla), `"cut"`, `"dissolve"`, `"rain"`, `"iris"`.
  `transitionDuration` — ms, varsayılan 650.
- `loop` — son sahneden sonra baştan başla (varsayılan `true`).
- `playing` — `false` o anki resimde durdurur. `pauseOnHover` — işaretçi panonun üstündeyken durdurur.
- `alive` — göz sahneleri kırpar ve bakınır (varsayılan `true`). `follow` — göz sahneleri işaretçiyi izler.
- `label` — panonun erişilebilir adı (varsayılan "LED board"; çevrilir). `live` — `"polite"` (varsayılan) ya da
  `"off"`.
- `motion` — `false` / `"none"`: kayma yerine sayfalar, efekt ve geçiş yok.
- `onScene` — `(index, scene) => void`, her sahne başladığında (ilki dahil) çağrılır.
- `class` ve LED görünümü: `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch`.

**Sahneler.** Her sahne nesnesi bir tür belirler: `text` (dize, sayı ya da fonksiyon), `emoji` (çizim adı ya da
nesnesi), `eye` (bir LedEyes ifadesi, isteğe bağlı `mouth` ile), `pixels` (çizim satırları, `palette` ile), `clock`
(`true` HH:mm:ss gösterir, sığmazsa HH:mm; ya da `"HH:mm"` / `"HH:mm:ss"`), `countdown` (Date, ms ya da tarih metni;
`mm:ss`, `h:mm:ss` ya da günler için `3g 04:12` gösterir (gün birimi çevrilir: İngilizcede `3d`), sonra `done`, varsayılan "00:00"), `score` (`[ev, deplasman]`
ya da fonksiyon, isteğe bağlı `teams` ile), `ticker` (" • " ile birleştirilip kayan öğe listesi), `bars` (ses kaynağı:
`"mic"`, `"demo"`, bir medya öğesi ya da bir march/audio kaynağı). Sahneye özel seçenekler: `duration`, `direction`,
`speed`, `effect`, `transition` (bu sahneye geçiş), `ink`, `label` (ekran okuyucunun duyduğu).

## Olaylar

`onScene(index, scene)` bir sahne başladığında, zamanla ya da ok tuşlarıyla, tetiklenir. Diğer arayüzü (bir alt yazı,
panonun altındaki noktalar) eşitlemek için kullan.

## Örnek

```tsx
import { LedBoard } from "march/led";
import { Button } from "march/ui";

function MatchBoard() {
  let $home = 0, $away = 0;
  // scenes are made once; live values are functions read while the scene plays
  const scenes = [
    { text: "DERBİ GÜNÜ :fire:", effect: "wave" as const },
    { score: () => [$home, $away] as [number, number], teams: ["EV", "DEP"] as [string, string], duration: 8000 },
    { eye: "happy" as const, mouth: "grin" as const },
    { countdown: "2027-01-01T00:00", done: "MUTLU YILLAR", label: "Countdown to the new year" },
    { clock: true },
  ];
  return <div>
    <LedBoard scenes={scenes} transition="rain" color="amber" pauseOnHover label="Stadium board" />
    <Button on:click={() => { $home++; }}>Goal home</Button>
    <Button on:click={() => { $away++; }}>Goal away</Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

- Pano odaklanabilir bir bölgedir (`aria-roledescription="LED board"`, `label` ile adlandırılır). **Boşluk** ya da
  **Enter** duraklatır ve sürdürür (küçük bir duraklatma işareti görünür); **←** / **→** önceki / sonraki sahneye
  geçer (sağdan sola sayfalarda ters çalışır).
- Kibar bir canlı bölge her sahnenin metnini sahne başladığında bir kez söyler (`:emoji:` belirteçleri adlarıyla,
  gözler "Happy eyes" gibi sözcüklerle okunur); çalışan bir saat her saniye yeniden okunmaz. Süs amaçlı bir pano için
  `live="off"` ver; metni tek başına anlaşılmayan sahnelere `label` ekle.
- Hareketli içerik durdurulabilir (WCAG 2.2.2): klavye, `playing` ve `pauseOnHover` ile; azaltılmış hareket ayarında da
  hareket etmez.

## Sık yapılan hatalar

- `scenes` dizisinde sinyalleri doğrudan okumak (`{ score: [$home, $away] }`): her değişimde tüm liste yeniden kurulur
  ve sahne baştan başlar. Canlı değerleri fonksiyona koy: `{ score: () => [$home, $away] }`.
- `text={() => …}` verip uzun metnin kaymasını beklemek: fonksiyon metni her zaman durur. Kayan ve değişince yeniden
  başlayan metin için değeri ver (`text={$msg}`).
- `scenes` ile `text`'i birlikte vermek: `scenes` doluyken `text` yok sayılır.
- `onScene`'in yalnız kendiliğinden değişimlerde tetiklenmesini beklemek: ilk sahnede ve ok tuşlarıyla geçişlerde de
  tetiklenir.
