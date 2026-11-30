`isReactive(v)` tek bir soruyu yanıtlar: **`v`, March'ın bir fonksiyon çağrısı ile okuması gereken canlı bir değer mi?**
Sinyaller, computed'lar, derleyicinin JSX ifadeleri için ürettiği thunk'lar ve `reactive()` ile sarılan her şey için
`true` döner. Düz değerler ve sıradan fonksiyonlar (olay işleyicisi gibi) için `false` döner.

## Ne zaman kullanılır

- "Bir değer ya da sinyal" kabul eden ve onu doğru okuması gereken bir bileşen ya da yardımcı yazarken:
  `isReactive(v) ? v() : v`. (`march`'taki `read(v)` tam olarak bunu yapar; onu tercih et.)
- *Canlı değer* ile *geri çağrıyı* ayırt etmek gerektiğinde. İkisi de fonksiyondur ama yalnız birincisi değer almak için
  çağrılmalıdır.
- Kütüphane kodunda: abone olup olmamaya (bir etki içinde) ya da değeri bir kez kullanmaya karar vermek.
- Sıradan uygulama kodunda nadiren gerekir: JSX prop'ları getter olarak gelir, yani `props.size` zaten güncel değerdir.

## Nasıl çalışır

March reaktif fonksiyonları gizli bir bayrakla (bir sembol, `Symbol.for("m.reactive")`; bu yüzden March'ın birden çok
kopyasında da çalışır) işaretler. `signal()`, `computed()`, liste hücreleri ve `reactive(fn)` bayrağı koyar; `isReactive`
yalnız onu denetler. Fonksiyonu **çağırmaz** ve neyi okuduğuna **bakmaz**.

Yani elle yazdığın `() => $count * 2` oku `isReactive` için reaktif **değildir**: düz bir fonksiyondur. Derleyici, bağlamaya
çevirdiği ifadeler için `reactive()` kullanır; JSX'teki `{$count * 2}`'nin canlı olması, elle yazılıp prop olarak verilen
okun ise geri çağrı sayılması bu yüzdendir. Bir fonksiyonu canlı değer olarak vermek istersen sar:
`reactive(() => $count * 2)` ya da `computed` kullan.

Bir tür korumasıdır (type guard): `true` döndüğünde TypeScript değeri `() => unknown` olarak daraltır.

## Parametreler

- `v` — herhangi bir değer.

## Dönüş değeri

`boolean`.

## Örnek

```tsx
import { isReactive, reactive, signal } from "march";

// accepts a number, a signal or a live expression
function Badge(props: { count: number | (() => number) }) {
  // read live each time the binding runs, so a signal keeps the text updated
  const text = () => (isReactive(props.count) ? props.count() : props.count);
  return <span class="badge">{text()}</span>;
}

const total = signal(3);
<Badge count={5} />;                           // plain value
<Badge count={total} />;                       // signal
<Badge count={reactive(() => total() * 2)} />; // live expression (March hands the component its value)
```

## Sık yapılan hatalar

- `isReactive(() => $x)`'in `true` olmasını beklemek: yalnız March'ın (ya da `reactive()`'in) işaretlediği fonksiyonlar öyledir.
- Fonksiyon diye bir geri çağrıyı çağırmak: `isReactive` kullan (`typeof v === "function"` yalnız olay işleyicileri için).
- `isReactive(v)`'yi "değer değişecek" diye okumak: sabitler üzerindeki bir computed reaktiftir ve hiç değişmez.
