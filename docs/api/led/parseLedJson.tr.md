`parseLedJson(text)` bir `.led.json` dosyasının metnini PixelSprite, LedBoard ve `defineSprite`'ın kabul ettiği bir
çizim nesnesine çevirir. Dosya olarak saklanan, sunucudan gelen ya da bir düzenleyicinin kaydettiği piksel çizimlerinin
yükleyicisidir. Asla hata fırlatmaz: geçerli JSON olmayan ya da düzgün bir `frames` listesi içermeyen metin `null`
verir.

## Ne zaman kullanılır

- Çizim metin olarak geliyor (dosya, `fetch` yanıtı, kullanıcı girdisi, localStorage): **parseLedJson**; sonra sonucu
  `<PixelSprite sprite={…}>`'e ver ya da `defineSprite` ile kaydet.
- Kodunda yazılmış bir çizim: ayrıştırma gerekmez, nesneyi doğrudan yaz.

## Nasıl çalışır

`.led.json` biçimi şudur: `{ "w": 8, "h": 8, "fps": 4, "loop": true, "palette": { "r": "#ff3355" }, "frames":
[["..rr..", ".rrrr."], …] }`. Yalnız `frames` zorunludur: öğeleri dize dizileri (satır başına bir dize) olan bir dizi
olmalıdır. Yapılan tek kontrol budur: diğer alanlar tür kontrolü yapılmadan olduğu gibi geçer ve boş bir `frames`
dizisi de kabul edilir. Döndürülen nesne ayrıştırılmış JSON'un kendisidir.

## Parametreler

- `text` — JSON metni.

## Dönüş değeri

Çizim nesnesi; metin JSON değilse ya da `frames` yoksa veya dize satırlarından oluşan bir liste değilse `null`.

## Örnek

```tsx
import { query } from "march/data";
import { appUrl } from "march/base";
import { PixelSprite, parseLedJson } from "march/led";

// load a sprite file from the app's public folder
function Mascot() {
  const sprite = query(async ({ signal }) => {
    const res = await fetch(appUrl("sprites/mascot.led.json"), { signal });
    const s = parseLedJson(await res.text());
    if (!s || !s.frames.length) throw new Error("Not a valid .led.json file");
    return s;
  });
  // until it loads (or if it fails) the screen shows the built-in heart
  return <PixelSprite sprite={sprite() ?? "heart"} pitch={8} label="Our mascot" />;
}
```

## Sık yapılan hatalar

- Sonuca tamamen güvenmek: `fps`, `palette` ve `w` / `h` doğrulanmaz; `{"frames":[]}` geçer ama çizilemez. Güvenilmeyen
  girdide `frames.length`'i (ve dayandığın alanları) kontrol et.
- `JSON.parse` sonucunu kendin verip kontrolü atlamak: bozuk dosyaların sonradan hata yerine `null` vermesi için
  `parseLedJson` kullan.
