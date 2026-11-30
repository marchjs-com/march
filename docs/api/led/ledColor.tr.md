`ledColor(c)` yazdığın bir rengi (`"#f80"`, `"#ff8800"` ya da `0xff8800` sayısı) bir `LedFrame`'in her LED için
sakladığı sayıya çevirir. Resimler renkleri bir `Uint32Array` içinde `0xRRGGBB + 1` olarak tutar; böylece `0` "kendi
rengi yok: ekranın rengini kullan" anlamına gelebilir. `setLed`, `blit` ya da `layoutText`'e renk verdiğin her yerde
`ledColor` gerekir.

## Ne zaman kullanılır

- Kendi çizdiğin LED'leri boyamak: `setLed(f, x, y, 255, ledColor("#3ddc84"))`.
- Basılan bir resmi yeniden boyamak: `blit(f, logo, 0, 0, 1, ledColor("#ff3b5c"))`.
- Yerleştirilmiş metni boyamak: `layoutText("OK", { rgb: ledColor("#ffd23f") })`.
- `palette` nesneleri (LedMatrix, ledArt, çizimler) ile `ink` / `color` prop'ları için gerekmez: bunlar renk metni alır
  ve senin yerine çevirir.

## Nasıl çalışır

- Metin `#` ve ardından 3 ya da 6 onaltılık basamak olmalıdır (büyük/küçük harf fark etmez, baştaki ve sondaki
  boşluklar atılır). Kısa biçimde her basamak ikilenir: `"#f80"`, `#ff8800` demektir.
- Sayı `0xRRGGBB` olarak okunur (yalnız alttaki 24 bit tutulur); eksi sayılar 0 verir.
- Başka her şey (`"red"`, `"rgb(…)"`, `"var(--x)"`, `null`, `undefined`) 0 verir, yani ekranın rengi. Hata fırlatılmaz:
  bir LED varsayılan renkte kalıyorsa girdini kontrol et.

## Parametreler

- `c` — onaltılık renk metni, `0xRRGGBB` sayısı ya da boş.

## Dönüş değeri

Saklanan renk, `0xRRGGBB + 1`; ya da "ekranın rengi" için `0`. Örnek: `ledColor("#f80") === 0xff8801`.

## Örnek

```tsx
import { LedMatrix, ledArt, blit, ledFrame, ledColor } from "march/led";

// compute the stored colors once, outside the drawing function
const STATUS = { ok: ledColor("#3ddc84"), warn: ledColor("#ffd23f"), down: ledColor("#ff3b5c") };
const DOT = ledArt(["##", "##"]);

function StatusLights(props: { states: ("ok" | "warn" | "down")[] }) {
  const picture = () => {
    const f = ledFrame(props.states.length * 3, 2);
    props.states.forEach((s, i) => blit(f, DOT, i * 3, 0, 1, STATUS[s]));
    return f;
  };
  return <LedMatrix frame={picture} pitch={12} label={props.states.join(", ")} />;
}
```

## Sık yapılan hatalar

- `ledColor(0)`'ın "varsayılan" demek olduğunu sanmak: 0 sayısı siyahtır (`#000000`) ve 1 döndürür. Ekranın rengi
  için `setLed` / `blit`'e bu argümanı hiç verme.
- Ekranda `color="amber"` (ya da `"rgb"` dışında herhangi bir değer) varken renk kullanmak: orada saklanan renkler yok
  sayılır.
