`windowRange(input)`, aynı yükseklikteki satırlardan oluşan uzun bir liste için tek bir soruyu yanıtlar: kaydırma
konumu ve kapsayıcının yüksekliği verildiğinde hangi satırlar DOM'da bulunmalı ve kaydırma çubuğu doğru görünsün diye üstteki
ve alttaki boş aralıklar ne kadar yüksek olmalı? Sanal kaydırmanın arkasındaki saf matematiktir: on bin satırın yalnızca
birkaç düzinesini çizersiniz ve sayfa hızlı kalır.

## Ne zaman kullanılır

- Sabit yükseklikli satırlardan kendi sanal listenizi kuruyor ve kaydırma konumunu kendiniz tutuyorsanız: **windowRange**.
- Bir kaydırma kapsayıcısına bağlı, sinyalle yürüyen pencere istiyorsanız: `createVirtual()` bu fonksiyonu sarar.
- Farklı yükseklikli satırlar: burada desteklenmez; tablonun sanal kipi sabit `rowHeight` ister.
- Normal `<Table>`: ona `virtual` verin; bunu hiç çağırmazsınız.

## Parametreler

Tek bir nesne:

- `count` - toplam satır sayısı.
- `scrollTop` - kapsayıcının ne kadar kaydırıldığı, px (varsayılan 0; negatif değerler 0 sayılır).
- `height` - kapsayıcının görünen yüksekliği, px.
- `rowHeight` - her satırın yüksekliği, px.
- `overscan` - hızlı kaydırmada boşluk görünmesin diye görünen satırların üstünde ve altında çizilen ek satırlar (varsayılan 6).

## Dönüş değeri

`{ start, end, top, bottom }`. `start`'tan `end`'e kadar (`end` dahil değil) olan indisli satırları çizin. `top`, bunların
üstüne konacak aralığın yüksekliği, px (`start * rowHeight`); `bottom` alttaki aralıktır (`(count - end) * rowHeight`, hiç
negatif olmaz). 400 px'lik kutuda 40 px'lik 1 000 satır, 2 000 px kaydırılmışken: 44 ile 66 arası satırlar (görünen 10 satır 50-59, iki yanda 6'şar
fazladan), 1 760 px üst aralık ve 37 320 px alt aralık elde edersiniz.

## Örnek

```ts
import { windowRange } from "march/table";

const rows = Array.from({ length: 1000 }, (_, i) => `Row ${i}`);
const box = document.querySelector<HTMLElement>("#list")!;

function draw() {
  const { start, end, top, bottom } = windowRange({
    count: rows.length,
    scrollTop: box.scrollTop,
    height: box.clientHeight,
    rowHeight: 40,
  });
  // spacers keep the scrollbar the size of all 1000 rows
  box.innerHTML = `<div style="height:${top}px"></div>${rows.slice(start, end).map((r) => `<div style="height:40px">${r}</div>`).join("")}<div style="height:${bottom}px"></div>`;
}
box.addEventListener("scroll", draw, { passive: true });
draw();
```

## Sık yapılan hatalar

- Tam olarak `rowHeight` yüksekliğinde olmayan satırlar (kaydıran metin, satırın dışında dolgu): aralıklar kayar ve liste
  kaydırırken zıplar. Yüksekliği sabit tutun.
- `end`'in dahil olmadığını unutmak: `slice(start, end)` kullanın.
- `height` olarak kapsayıcının toplam kaydırma yüksekliğini vermek: görünen yüksekliği (`clientHeight`) verin.
