`defineSprite(name, sprite)` kendi piksel çizimini bir adla kaydeder; böylece çizim tıpkı hazır olanlar gibi
kullanılabilir: `<PixelSprite sprite="ad">`, LedBoard sahnesinde `{ emoji: "ad" }` ve her LED metninin içinde `:ad:`.
Logon, maskotun ya da LED mesajlarında görünmesi gereken uygulamaya özel simgeler için kullan.

## Ne zaman kullanılır

- Adıyla, özellikle metin içinde (`"Hoş geldin :logo:"`) anmak istediğin bir çizim: **defineSprite**.
- Yalnız tek bir yerde kullanılan çizim: çizim nesnesini doğrudan `<PixelSprite sprite={…}>`'e ver; kayıt gerekmez.
- `.led.json` dosyası olarak saklanan çizim: `parseLedJson` ile oku, sonra kaydet.

## Nasıl çalışır

Çizim LED çizimlerinin ortak tablosuna (hazır çizimlerin de durduğu tabloya) yazılır; böylece ad sayfadaki tüm LED
parçalarınca bilinir. Var olan bir adı kaydetmek onu değiştirir, hazır olanlar dahil: `"heart"`'ı yeniden tanımlamak
bilinmeyen adlar için gösterilen yedek çizimi de değiştirir. Tablo reaktif değildir: adı kullanan bileşenler
çizilmeden önce kaydet; genellikle modül düzeyinde ya da uygulama açılışında.

Bir çizimde `frames` vardır (bir ya da daha çok kare; her kare satır dizelerinden oluşan bir dizi, `"."` ya da boşluk
sönük); isteğe bağlı olarak `palette` (`{ karakter: "#renk" }`), `fps` (varsayılan 4), `loop` (varsayılan true) ve
`w` / `h` (ekran boyutu; varsayılan karenin boyutu).

## Parametreler

- `name` — ad. Metinde `:ad:` belirteci olarak çalışması için harf (büyük harf dahil), rakam, tire ve alt çizgi içerebilir
  (`"my-logo"`, `"My_Logo_1"`). Yeni ad `LED_SPRITE_NAMES`'e eklenir.
- `sprite` — çizim nesnesi.

## Dönüş değeri

Yok.

## Örnek

```tsx
import { defineSprite, LedBoard, PixelSprite } from "march/led";

// registered once, when the module loads
defineSprite("bike", {
  fps: 4,
  palette: { w: "#e8eefc", r: "#ff3b5c" },
  frames: [
    ["....rr..", "...r....", "..rrr...", ".ww..ww.", "w..ww..w", "w..ww..w", ".ww..ww.", "........"],
    ["....rr..", "...r....", "..rrr...", ".ww..ww.", "w.w..w.w", "w.w..w.w", ".ww..ww.", "........"],
  ],
});

function Delivery() {
  return <div>
    <PixelSprite sprite="bike" label="Courier on the way" pitch={8} />
    <LedBoard text="On its way :bike: 12 min" rows={8} />
  </div>;
}
```

## Sık yapılan hatalar

- Adda büyük harf ya da boşluk: PixelSprite onu bulur ama metindeki `:My Logo:` hiç tanınmaz.
- Bileşenler çizildikten sonra kaydetmek: adı zaten aramış bir PixelSprite ya da PixelFont yeniden bakmaz. Önce kaydet.
- Adın `LED_SPRITE_NAMES` içinde olmasını beklemek: o liste yalnız hazır çizimleri tutar.
