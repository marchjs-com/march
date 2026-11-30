`windowed(rows, n)`, bir dizinin en yeni `n` öğesini tutar ve yeni bir dizi döndürür. Canlı veri sinyalinin sonsuza dek
büyümesini önleyen küçük yardımcıdır: yeni bir okuma geldiğinde onu ekler ve baştan kırpmayı tek ifadede yaparsın.

## Ne zaman kullanılır

- Bir sinyale itilen ve grafikle çizilen canlı akış (sensör, fiyat tikleri, log satırları): bellek ve çizim maliyeti sabit
  kalsın diye kırp.
- Grafiğin yalnızca son kısma bakmasını ama tüm veriyi korumak istiyorsan: veriye dokunma, grafiğe `window` prop'unu ver
  (bkz. **windowRange**).

## Nasıl çalışır

Saftır ve diziyi değiştirmez. `rows.length`, `n`'den büyükse `rows.slice(rows.length - n)` döndürür: sıra korunarak son
`n` öğe. Değilse tüm dizinin kopyasını (`rows.slice()`) döndürür. İki durumda da sonuç yeni bir dizidir; March'ta bu
önemlidir: sinyal yalnızca farklı bir değer atadığında haber verir, taze bir dizi atamak grafiği günceller.

## Parametreler

- `rows` — dizi, en eski önce.
- `n` — tutulacak en yeni öğe sayısı. Doğrulanmaz: pozitif sayı kullan (`0` boş dizi döndürür, negatif değer sınır gibi
  davranmaz).

## Dönüş değeri

En çok `n` öğeli, en yeni öğelerden oluşan, sırası değişmemiş yeni bir dizi.

## Örnek

```tsx
import { LineChart } from "march/ui";
import { windowed } from "march/charts";

type Reading = { t: number; c: number };

function LiveTemperature(props: { feed: { subscribe(fn: (p: Reading) => void): () => void } }) {
  let $rows: Reading[] = [];
  // each reading is appended, then the array is cut to the newest 200 rows
  props.feed.subscribe((p) => { $rows = windowed([...$rows, p], 200); });
  return <LineChart data={$rows} x="t" y="c" animate={false} />;
}
```

## Sık yapılan hatalar

- `$rows.push(p)` yapıp sonucu atamadan `windowed($rows, 200)` çağırmak: `windowed` verdiğin diziyi değiştirmez.
- Hâlâ ihtiyaç duyduğun veriyi kırpmak (uzak görünüm ya da dışa aktarma için): eski satırlar gerçekten gerekmiyorsa kırp.
- `n`'nin süre olmasını beklemek: öğe sayar. "Son 30 saniye" için grafiğin `window={{ ms: 30000 }}` ayarını kullan.
