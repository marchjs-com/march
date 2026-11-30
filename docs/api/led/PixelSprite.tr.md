`PixelSprite` bir LED ekranında küçük bir piksel çizimi gösterir; duran ya da bir GIF gibi kare kare oynayan. 30 hazır
8 × 8 çizimden birini adıyla seçersin (`"heart"`, `"fire"`, `"rocket"`, `"check"`…) ya da `.led.json` biçiminde kendi
çizimini verirsin (`{ fps, palette, frames }`). Altında bir `LedMatrix` vardır; bu yüzden tüm LED görünüm prop'ları
(`shape`, `color`, `bloom`, `pitch`…) burada da çalışır.

## Ne zaman kullanılır

- LED tarzı bir arayüzde süs, durum işareti ya da eğlenceli bir vurgu olarak piksel emoji veya simge: **PixelSprite**.
- LED metninin içinde bir emoji: bunun yerine **PixelFont** ya da **LedBoard** metnine `:heart:` yaz.
- Bir panoda sahnelerden biri olarak emoji: **LedBoard** `scenes` içinde `{ emoji: "heart" }`.
- Hesapladığın bir resim (gösterge, oyun): kendi resminle **LedMatrix**.
- Düğme, menü ya da metin içinde normal bir ikon: `march/icons`'tan bir ikon.

## Nasıl çalışır

- `sprite` bir çizim nesnesine çözülür: hazır ya da `defineSprite` ile verilmiş bir ad, veya senin nesnen. Bilinmeyen
  bir ad (ya da boş değer) ya da `frames` listesi boş bir nesne kalbi gösterir. Çizimin kareleri bir kez LED resmine ayrıştırılır
  ve önbelleğe alınır; verilen bir `fps` de önbellekteki kareleri okur, yani `fps`'i değiştirmek yeniden ayrıştırmaz.
- İki ya da daha çok karesi olan çizim `fps` hızında oynar (prop, yoksa çizimin kendi `fps`'i, o da yoksa 4).
  `loop: false` olan çizim son karesinde durur.
- Zaman hareket motorunun saatinden gelir: genel hareket hızı ve duraklatma uygulanır, çizim ekran dışındayken hiçbir
  şey çalışmaz. Azaltılmış harekette, `motion={false}` / `"none"` ile ya da `playing={false}` ile `frameIndex`
  karesini (varsayılan 0) gösterir ve ilerlemez.
- Ekran çizimin boyutundadır (`w` / `h`, yoksa karenin boyutu). Daha büyük `cols` / `rows` çizimi ortalar.
- Erişilebilir ad, tireleri boşluğa çevrilmiş çizim adıdır (`"thumbs-up"` → "thumbs up"); kendi nesnende ise "Pixel
  drawing" (çevrilir). `label` verirsen o kullanılır.

## Prop'lar

- `sprite` — hazır bir ad (`LED_SPRITE_NAMES`'e bak), `defineSprite` ile kaydedilmiş bir ad ya da bir çizim nesnesi.
- `fps` — saniyedeki kare sayısı, çizimin kendi değerini geçersiz kılar. Varsayılan: çizimin `fps`'i (yoksa 4).
- `playing` — `true` (varsayılan) kareleri oynatır; `false` `frameIndex` karesinde durur.
- `frameIndex` — oynatılmazken (ya da azaltılmış harekette) gösterilen kare, kare sayısına sınırlanır. Varsayılan 0.
- `cols` / `rows` — LED cinsinden ekran boyutu; varsayılan çizimin boyutu. Daha büyük ekran çizimi ortalar.
- `motion` — `false` ya da `"none"`: kare animasyonu yok, azaltılmış hareketteki gibi.
- `label` — erişilebilir ad; varsayılan çizimin adı.
- `class` — köke eklenen sınıflar (kök ayrıca `m-pixel-sprite` taşır).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — LED görünümü, LedMatrix'teki
  ile aynı. Tek bir `color` ("amber", "green"…) seçsen de çizim okunur: yüzler ve ayrıntılar koyu piksel değil
  boşluktur.

`class` dışındaki her prop düz değer ya da sinyal alır.

## Örnek

```tsx
import { PixelSprite } from "march/led";
import { Button } from "march/ui";

// your own two-frame sprite in the .led.json shape
const blinkDot = { fps: 2, palette: { g: "#3ddc84" }, frames: [["gg", "gg"], ["..", ".."]] };

function OrderStatus(props: { ready: boolean }) {
  let $paused = false;
  return <div class="status">
    {/* the drawing follows the prop: fire while cooking, a check when ready */}
    <PixelSprite sprite={props.ready ? "check" : "fire"} pitch={10}
      label={props.ready ? "Order ready" : "Cooking"} playing={!$paused} />
    <PixelSprite sprite={blinkDot} cols={4} rows={4} color="green" pitch={6} label="Live" />
    <Button variant="ghost" on:click={() => { $paused = !$paused; }}>{$paused ? "Play" : "Pause"}</Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök, `label` ya da çizim adıyla adlandırılmış bir görseldir (`role="img"`). Çizim bir anlam taşıyorsa resmi değil
anlamı söyle ("Sipariş hazır", "check" değil). Klavye etkileşimi yoktur. Kullanıcının azaltılmış hareket ayarında
animasyon durur; `playing` ile ayrıca bir duraklatma sunabilirsin.

## Sık yapılan hatalar

- Adda yazım hatası (`"thumbsup"`): hata verilmez, kalp görünür. `LED_SPRITE_NAMES` ile karşılaştır.
- JSX içinde bir sinyal de okuyan satır içi yeni bir çizim nesnesi yazmak: nesne her değişimde yeniden kurulur ve
  kareleri yeniden ayrıştırılır. Çizimleri bileşenin dışında bir kez tanımla.
- Oynarken `frameIndex`'in kareyi seçmesini beklemek: yalnız çizim oynamıyorken uygulanır.
- Boş bir `frames` dizisi: `{"frames":[]}` bir çizim sayılmaz (`parseLedJson` `null` verir), bu yüzden kalp görünür. En az bir
  kare ver.
