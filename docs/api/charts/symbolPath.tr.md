`symbolPath(shape, r)`, bir nokta simgesinin (daire, kare, karo ya da üçgen) SVG yolunu (`d` özniteliğini) döndürür;
simge `0,0` merkezlidir. Boyut, her şeklin `r` yarıçaplı bir daireyle aynı alana sahip olacağı biçimde seçilir; yani aynı
`r`'li bir karo ve bir daire eşit büyüklükte görünür. `ScatterChart` her noktayı (ve odaktaki noktanın çevresindeki
halkayı) bununla çizer. Kendi işaretlerini ya da grafiğin simgeleriyle eşleşmesi gereken bir gösterge çizerken kullan.

## Parametreler

- `shape` — `"circle"`, `"square"`, `"diamond"` ya da `"triangle"` (`PointShape` tipi). Başka her değer daire çizer.
- `r` — aynı alana sahip dairenin yarıçapı, SVG'ni birimlerinde. 0'dan büyük olmayan bir değer (0, negatif, `NaN`) boş
  yazı döndürür; hiçbir şey çizilmez.

## Dönüş değeri

Koordinatları iki ondalığa yuvarlanmış bir yol yazısı. Bir `<path d=...>`'e koy ve simgeyi `transform` ile
(`translate(x, y)`) taşı: yol orijin merkezlidir, bu yüzden öteleme merkezini yerleştirir.

- daire: `r` yarıçaplı daire.
- kare: kenarı yaklaşık `1,77 × r`.
- karo: 45° döndürülmüş kare, yarı köşegeni yaklaşık `1,25 × r`.
- üçgen: ağırlık merkezi orijinde olan dik duran eşkenar üçgen.

## Örnek

```tsx
import { For } from "march";
import { symbolPath, type PointShape } from "march/charts";

// A hand-made legend that matches a ScatterChart with shape="auto"
const shapes: PointShape[] = ["circle", "square", "diamond", "triangle"];
const labels = ["Cats", "Dogs", "Birds", "Fish"];

function Legend() {
  return (
    <ul>
      <For each={shapes}>
        {(shape, i) => (
          <li>
            <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">
              <path d={symbolPath(shape(), 5)} fill="currentColor" />
            </svg>
            {labels[i()]}
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Ötelemeyi unutmak: tüm simgeler `0,0` çevresinde çizilir; `transform="translate(x, y)"` ya da orijin merkezli bir
  `viewBox` olmadan yalnızca dörtte biri görünür.
- Eşit kenar uzunluğu beklemek: şekiller genişliğe değil alana göre eşlenir.
- Gizli nokta için `r = 0` vermek: `""` döner; "hiçbir şey çizme" için istediğin de budur.
