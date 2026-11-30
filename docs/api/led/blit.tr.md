`blit(dst, src, dx, dy, scale?, rgb?)` bir LED resmini başka birinin üzerine basar: `src` resmi, sol üst köşesi
(`dx`, `dy`) noktasına gelecek şekilde `dst` içine kopyalanır. Bir sahneyi parçalardan böyle kurarsın: arka plan
üzerinde bir çizim, metin satırında bir harf, panonun ortasında bir logo. PixelFont, PixelSprite ve LedMatrix de
resimleri ortalamak ve yerleştirmek için bunu kullanır.

## Ne zaman kullanılır

- Hazır bir resmi (`ledArt`, `layoutText` ya da başka bir resimden) bir konuma yerleştirmek: **blit**.
- Tek tek LED ayarlamak: `setLed`.
- Bir resmi daha büyük bir ekranda ortalanmış göstermek: blit gerekmez, `LedMatrix`'e daha büyük `cols` / `rows` ver.

## Nasıl çalışır

- Konumlar tam LED'e yuvarlanır. `src`'nin `dst` dışına düşen kısımları kırpılır; eksi konumlar ve hedeften büyük
  resimler sorun değildir (kayan yazı da böyle çizilir).
- `src`'nin yalnız **yanan** LED'leri kopyalanır. Sönük olanlar `dst`'yi olduğu gibi bırakır; yani `src` saydamlığı
  olan bir çizim gibi davranır. Bir alanı tamamen değiştirmek istiyorsan önce temizle.
- `scale` kopyalanan her LED'in parlaklığını çarpar: `0.5` daha sönük bir kopya verir (gölge, kaybolan iz). Sonuçlar
  0–255 arasına sınırlanır.
- `rgb` kopyalanan her LED'i tek bir saklanan renge boyar (`ledColor` ile); `0` ekranın rengini zorlar. Verilmezse her
  LED `src`'deki rengini korur.
- `dst`'ye yerinde yazar, bir şey döndürmez.

## Parametreler

- `dst` — içine çizilen resim.
- `src` — kopyalanan resim.
- `dx`, `dy` — `src`'nin sol üst LED'inin `dst` içinde düştüğü yer.
- `scale` — parlaklık çarpanı. Varsayılan 1.
- `rgb` — kopyanın tamamı için tek renk (`ledColor(…)`); `src`'nin renklerini korumak için verme.

## Örnek

```tsx
import { onCleanup } from "march";
import { LedMatrix, ledFrame, ledArt, blit, ledColor } from "march/led";

const SHIP = ledArt([".#.", "###", "#.#"]);

function Scene() {
  let $x = 0;
  const id = setInterval(() => { $x = ($x + 1) % 32; }, 120);
  onCleanup(() => clearInterval(id));
  const picture = () => {
    const f = ledFrame(32, 8);
    blit(f, SHIP, $x - 2, 5, 0.3);                       // a faint trail one step behind
    blit(f, SHIP, $x, 5, 1, ledColor("#4aa8ff"));        // the ship in blue
    return f;
  };
  return <LedMatrix frame={picture} pitch={10} label="A ship flying right" />;
}
```

## Sık yapılan hatalar

- `src`'deki sönük LED'lerin `dst`'yi sileceğini beklemek: saydamdırlar. Önce resmi temizle (`f.lit.fill(0)`).
- `rgb` olarak onaltılık renk metni vermek: `ledColor` ile çevir.
