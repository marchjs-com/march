`LedMatrix`, otobüslerdeki, dükkân tabelalarındaki ve eski atari makinelerindeki noktalı ekranlar gibi LED'lerden
oluşan bir ekrandır. Ona bir resim verirsin: `ledFrame` / `setLed` / `blit` ile çizdiğin bir `LedFrame` ya da metin
satırları olarak yazılmış piksel çizimi (`"..#.."`). O da bu resmi bir `<canvas>` üzerine yuvarlak LED, kare piksel
ya da parlayan tüp olarak boyar. `march/led` içindeki tüm LED ailesinin temelidir: PixelFont, PixelSprite, LedEyes ve
LedBoard bir resim hesaplayıp bir LedMatrix'e verir; böylece hepsi aynı görünümü ve aynı boyayıcıyı paylaşır.

## Ne zaman kullanılır

- Kendi resmin var (seviye göstergesi, oyun tahtası, küçük bir grafik, logo) ve onu LED ekranda göstermek istiyorsun:
  **LedMatrix**.
- LED tarzında duran yazı: **PixelFont** (metni senin yerine yerleştirir).
- Hazır bir piksel emoji ya da hareketli bir `.led.json` çizimi: **PixelSprite**.
- Kayan yazı, birden çok sahne, saat ya da skor: **LedBoard**.
- Canlı gözler: **LedEyes**.
- Sıradan bir görsel ya da ikon: `Picture` ya da ikon kullan; LED ekranı arkasında canvas olan bir süslemedir.

## Nasıl çalışır

`LedMatrix` bir kez çalışır. `frame` değerini bir `LedFrame`'e çevirir (metin satırları `ledArt` ve `palette` ile her
yeni değerde bir kez ayrıştırılır) ve boyar. `frame` bir fonksiyon ya da sinyalse izlenir: her yeni değerde boyayıcı
yeni resmi ekrandakiyle karşılaştırır ve **yalnız parlaklığı ya da rengi değişen LED'leri** yeniden boyar. Boyama bir
sonraki animasyon karesinde, karede en fazla bir kez yapılır.

- Ekran `cols` × `rows` LED'dir. Varsayılan olarak resmin boyutunu alır (resim yoksa 32 × 8). Daha büyük ekran resmi
  ortalar; daha küçük ekran resmin ortadaki kısmını gösterir.
- Her LED, her renk için bir kez küçük bir çizim olarak hazırlanır ve `drawImage` ile kopyalanır; büyük ekranlar bile
  ucuzdur.
- Işıma halesi, canvas'ın CSS ile bulanıklaştırılmış dörtte bir boyutlu kopyasıdır (LED sayısı ne olursa olsun tek GPU
  kopyası).
- Ekran görünür alanın dışındayken hiçbir şey boyanmaz; geri geldiğinde tüm LED'ler yeniden boyanır.
- Herhangi bir görünüm prop'u (`shape`, `gap`, `color`…) değişince tüm LED'ler tema renkleri yeniden okunarak boyanır;
  tema değişimi de böylece yakalanır.
- `<div class="m-led" role="img">` üretir; içindeki `.m-led-screen` haleyi ve LED canvas'ını tutar (ikisi de
  `aria-hidden`). `pitch` bir LED'in boyutunu sabitlemedikçe genişliği kapsayıcıyı doldurur.

## Prop'lar

- `frame` — resim: bir `LedFrame`, dizelerden oluşan bir dizi (satır başına bir dize; `"."` ya da boşluk sönük, başka
  her karakter yanık) ya da bunlardan birini döndüren bir fonksiyon / sinyal. Boşsa ekran boş kalır.
- `palette` — metin çizimindeki karakterlerin renkleri, `{ r: "#f33", y: "#fc0" }`. Listede olmayan karakterler ekranın
  rengini alır. `frame` bir `LedFrame` ise yok sayılır (resim kendi renklerini taşır).
- `cols` / `rows` — LED cinsinden ekran boyutu; varsayılan resmin boyutu (resim yoksa 32 × 8). En az 1.
- `shape` — `"round"` (varsayılan) mercek gibi LED'ler, `"square"` kare pikseller, `"tube"` dik duran parlak kapsüller.
- `gap` — LED'ler arasındaki boşluk, bir LED hücresinin payı olarak 0–0,8. Varsayılan 0,18.
- `roundness` — `"square"` piksellerin köşe yuvarlaklığı, 0 (keskin) ile 1 (yuvarlak) arası. Varsayılan 0,3.
- `bloom` — yanan LED'lerin çevresindeki ışımanın px cinsinden bulanıklığı (0–40). Varsayılan 6; `0` ya da `false`
  hale canvas'ını tamamen kaldırır.
- `ghost` — sönük LED'lerin ne kadar göründüğü, 0 (görünmez) ile 0,4 arası. Varsayılan 0,1: ızgara seçilir.
- `scanlines` — `true` ekranın üstüne eski monitörlerdeki gibi ince koyu yatay çizgiler çizer.
- `color` — `"rgb"` (varsayılan): her LED kendi saklanan rengini kullanır, rengi olmayanlar temanın vurgu rengini.
  `"theme"`: tüm LED'ler vurgu renginde. `"amber"`, `"green"`, `"red"`, `"blue"`, `"white"`: hepsi için klasik tek bir
  LED rengi. Bir tema renk belirteci (`"brand-pink"`) tüm LED'leri o renge boyar. `"rgb"` dışındaki her değer saklanan
  renkleri yok sayar.
- `panel` — `"dark"` (varsayılan): açık ve koyu temada siyah panel (LED'ler en iyi siyahta parlar). `"theme"`:
  sayfanın kenarlıklı yüzey rengi. `"none"`: panel ve iç boşluk yok.
- `pitch` — bir LED'in px boyutu; ekran o zaman `cols × pitch` genişliğinde olur (kapsayıcısından geniş olmaz).
- `label` — erişilebilir ad: resmin ne gösterdiği. Varsayılan "LED display" (çevrilir).
- `class` — köke eklenen sınıflar.

`class` dışındaki tüm prop'lar düz değer ya da sinyal / fonksiyon alır.

## Örnek

```tsx
import { LedMatrix, ledFrame, setLed, ledColor } from "march/led";
import { Button } from "march/ui";

const GREEN = ledColor("#3ddc84"), RED = ledColor("#ff3b5c");

function VolumeMeter() {
  let $level = 6;                          // how many of the 16 columns are lit
  const f = ledFrame(16, 4);              // one buffer, reused for every picture
  // Reading $level inside the function makes it live: LedMatrix calls it again on every change.
  const picture = () => {
    const level = $level;
    f.lit.fill(0); f.rgb.fill(0);          // clear brightness AND color
    for (let x = 0; x < level; x++) for (let y = 0; y < 4; y++) setLed(f, x, y, 255, x >= 12 ? RED : GREEN);
    return f;
  };
  return <div>
    <LedMatrix frame={picture} shape="square" pitch={14} label={`Volume ${$level} of 16`} />
    {/* text art with a palette: no frame helpers needed */}
    <LedMatrix frame={[".r.r.", "rrrrr", ".rrr.", "..r.."]} palette={{ r: "#ff3b5c" }} pitch={10} label="Heart" />
    <Button on:click={() => { $level = Math.max(0, $level - 1); }}>Quieter</Button>
    <Button on:click={() => { $level = Math.min(16, $level + 1); }}>Louder</Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök `role="img"` ve `label`'dan gelen `aria-label` taşır; canvas'lar yardımcı teknolojilerden gizlenir. Resmin ne
anlama geldiğini söyleyen bir etiket yaz ("Ses 16 üzerinden 6") ve resim değişiyorsa etiketi de canlı tut. Ekran
odaklanamaz, klavye davranışı yoktur; yalnız resmi değiştiğinde hareket eder.

## Sık yapılan hatalar

- Bir resmi yerinde değiştirip hiçbir sinyal okumayan bir fonksiyondan aynı nesneyi döndürmek: LedMatrix'e yeniden
  bakmasını söyleyen bir şey olmaz. Fonksiyonda bir sinyal oku (yukarıdaki gibi) ya da yeni bir resim ver.
- Yalnız `f.lit`'i temizlemek: sönük LED'ler soluk hayalette eski renklerini göstermeye devam eder. `f.rgb`'yi de
  temizle.
- `LedFrame` ile `palette` vermek: palet yalnız metin çizimini boyar. Resimleri `setLed(…, ledColor("#f80"))` ile boya.
- `color="amber"` ile LED başına renk beklemek: `"rgb"` dışındaki her değer tüm LED'leri tek renge boyar.
- `march/ui`'den içe aktarmak: LED ailesinin kendi giriş noktası vardır, `march/led`.
