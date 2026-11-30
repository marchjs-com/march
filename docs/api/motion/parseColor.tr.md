`parseColor(input, out, i?)`, bir CSS renk metnini hareket motorunun renkleri karıştırdığı biçimdeki dört sayıya çevirir:
OKLab parlaklığı ve iki renk ekseni (her biri alfa ile çarpılmış) ile alfanın kendisi. Doldurması için bir dizi
verirsin; rengi anladıysa `true`, anlamadıysa `false` döner. Motorun renk işlemesinin giriş kapısıdır: `mixColor`,
`animate`'in renk izleri ve WebGL uniform'ları buradan başlar.

Bir yapı taşıdır. Uygulama kodunda sayılara nadiren ihtiyaç duyarsın; karıştırmak için `mixColor`, bir rengi canlandırmak
için `animate` kullan.

## Ne zaman kullanılır

- "Bu metin motorun canlandırabileceği bir renk mi?" diye sormak ve kanallarını almak: **parseColor**.
- İki rengi bir metne karıştırmak: **mixColor**.
- Bir rengi canvas ya da WebGL'e vermek: ayrıştır, sonra motorun (iç) `oklabToRgba` yardımcısıyla çevir.

## Nasıl çalışır

Girdi kırpılır ve küçük harfe çevrilir. Şu biçimler tanınır: 3, 4, 6 ya da 8 haneli onaltılık, `rgb()` / `rgba()` (0..255
sayıları ya da yüzdeler; alfa `/` sonrasında ya da dördüncü değer olarak), `oklab(L a b / alfa)`,
`oklch(L C h / alfa)` (renk açısı derece) ve `transparent`, `black`, `white` sözcükleri. Yüzdeler kanalın aralığına göre
ölçeklenir, `none` 0 sayılır. Renk OKLab'a çevrilir ve her kanal alfa ile çarpılır; yani yarı saydam bir kırmızı,
kırmızının değerlerinin yarısı ve `alfa = 0.5` olarak saklanır. Alfa ile çarpmak, saydam bir renkle karıştırmanın griden
geçmeden temiz solmasını sağlar.

## Parametreler

- `input` - renk metni.
- `out` - `[L·α, a·α, b·α, α]` değerlerini alan bir `number[]` ya da `Float64Array`. `i`'den itibaren dört sayılık yeri
  olmalı.
- `i` - `out` içinde yazmaya başlanacak yer (varsayılan `0`); tek dizide birkaç renk tutmanı sağlar (`i = 0, 4, 8, ...`).

## Dönüş değeri

`true` ve `out` dolu; ya da `false` ve `out` dokunulmamış. Başka her şey `false` döner: `hsl()`, `hwb()`, `color()`,
`var(--x)`, `currentColor` ve yukarıdaki üçü dışındaki renk adları (`"red"`, `"tomato"`).

## Örnek

```ts
import { parseColor, mixColor } from "march/motion";

const c = [0, 0, 0, 0];
if (parseColor("#ff000080", c)) {
  // c is [L*α, a*α, b*α, α]; the alpha is 0x80 / 255, about 0.5
  console.log(c[3]); // 0.502
}

// two colours in one array: the second starts at index 4
const two = new Float64Array(8);
parseColor("oklch(0.7 0.15 200)", two, 0);
parseColor("transparent", two, 4);

// before animating, check the colour is one the engine can blend
const ok = parseColor(userColor, [0, 0, 0, 0]);
const shown = ok ? mixColor(userColor, "#ffffff", 0.2) : userColor;
```

## Sık yapılan hatalar

- `out[0..2]`'yi düz Lab değeri sanmak: alfa ile çarpılmışlardır. Önce `out[3]`'e böl (0'dan büyükse).
- Dönüş değerini yok saymak: `"red"` ya da `hsl(...)` için `false`'tur ve `out`'a yazılmamıştır.
- Çok kısa bir `out` vermek: tipli dizinin sonunun ötesini okumak `undefined` verir ve yazmalar atılır.
