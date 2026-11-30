`ledArt(rows, palette?)` metin olarak yazılmış piksel çizimini bir `LedFrame`'e çevirir. Her dize bir LED satırıdır;
`"."` ya da boşluk sönük LED, başka her karakter yanık LED'dir. `palette` karakterleri renklere eşler; böylece tek bir
çizimde birden çok renk olabilir: `"rr.gg"` ve `{ r: "#f33", g: "#3d8" }`. Simge, çizim ve logo yapmanın en hızlı
yoludur; sonra bunları `blit` ile yerleştirirsin.

## Ne zaman kullanılır

- Elle yazılabilen küçük, sabit bir resim: **ledArt**; sonra daha büyük bir resme `blit` et ya da `LedMatrix`'e ver.
- Çizimi kendi ekranında olduğu gibi göstermek: `ledArt`'ı atlayıp satırları doğrudan
  `<LedMatrix frame={[…]} palette={…} />`'e verebilirsin.
- Birden çok karesi olan hareketli bir çizim: **PixelSprite** için bir sprite (`{ fps, palette, frames }`).
- Hesaplanan şekiller (göstergeler, grafikler): `ledFrame` + `setLed`.

## Nasıl çalışır

Resim en uzun satır kadar geniş, satır sayısı kadar yüksektir; kısa satırların kalanı sönük LED ile doldurulur.
Satırlar Unicode kod noktalarına bölünür; `"ş"` gibi bir karakter tek LED sayılır. Yanık LED'ler tam parlaklık (255)
alır. `palette` içinde bulunan karakter o rengi alır (`ledColor` ile çevrilir); diğer yanık karakterler 0, yani
ekranın rengini alır. Her çağrı yeni bir resim üretir: bir kez oluştur (modül düzeyinde ya da çizim fonksiyonunun
dışında) ve yeniden kullan.

## Parametreler

- `rows` — çizim, satır başına bir dize.
- `palette` — isteğe bağlı `{ karakter: renk }`; renk `"#rgb"`, `"#rrggbb"` ya da `0xRRGGBB` sayısı.

## Dönüş değeri

`en uzun satır` × `rows.length` LED'lik yeni bir `LedFrame`.

## Örnek

```tsx
import { LedMatrix, ledFrame, ledArt, blit } from "march/led";

// made once: the art does not change
const INVADER = ledArt([
  "..g.....g..",
  "...g...g...",
  "..ggggggg..",
  ".gg.ggg.gg.",
  "ggggggggggg",
  "g.ggggggg.g",
  "g.g.....g.g",
  "...gg.gg...",
], { g: "#3ddc84" });

function Invaders() {
  const f = ledFrame(40, 8);
  for (let i = 0; i < 3; i++) blit(f, INVADER, 1 + i * 13, 0);
  return <LedMatrix frame={f} pitch={8} label="Three space invaders" />;
}
```

## Sık yapılan hatalar

- Alışkanlıkla sönük LED için `"#"` yazmak: yalnız `"."` ve boşluk sönüktür.
- Birden uzun karakterli palet anahtarları: satırlar karakter karakter okunduğu için hiç eşleşmezler.
- `ledArt`'ı her animasyon karesinde çalışan bir fonksiyonun içinde çağırmak: her seferinde yeni bir resim kurar.
