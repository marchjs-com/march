`_gen(it, opts)` bir derleyici çıktı hedefidir: çalışan bir generator'ı bileşenin çıktısına çevirir. Büyük harfle başlayan
bir generator fonksiyonu yazdığınızda (`function* List()` ya da `async function* Clock()`) derleyici onu `_gen(gövde(props),
List)` çağıran normal bir bileşene dönüştürür. Generator'ı siz yazarsınız, `_gen`'i çağırmazsınız. (Derleyicisiz bir
generator bileşeni için `generator(fn, opts)` kullanın.)

## Ne zaman kullanılır

Çıktı parça parça geldiğinde generator bileşenleri kullanın:

- `function* List()`: her `yield` öncekinin arkasına bir parça ekler. Uzun liste kare kare çizilir, sayfa donmaz.
- `async function* Clock()`: her `yield` öncekinin yerine geçer. Canlı değerler, ilerleme ve akışlar için uygundur.

Tek bir async değer için async bileşen ya da `<Await>`, sıradan listeler için `<For>` kullanın.

## Nasıl çalışır

`_gen`, iki yorum işaretçisiyle sınırlanmış bir belge parçası (fragment) döndürür ve aradaki alanı doldurur.

- **Senkron generator** (varsayılan `append`): `chunk` kadar parça (`Comp.chunk = n`) ya da yaklaşık 8 ms dolana kadar
  parça çizer, sonra bir sonraki animasyon karesinde (`requestAnimationFrame`, yoksa 16 ms'lik zamanlayıcı) devam eder. İlk kare
  senkron çalışır; ilk adımdaki hata çağırana fırlar, sonrakiler en yakın `<Try>`'a gider.
- **Async generator** (varsayılan `replace`): ilk `yield`'e kadar en yakın `<Try loading={…}>` içeriği (yoksa yerleşik
  döner gösterge) görünür; sonraki her `yield` öncekinin çıktısını değiştirir ve önceki adımın oluşturduğu şeyler (etkiler,
  temizlikler) atılır; böylece tik tak eden bir saat iş biriktirmez.
- `Comp.yields = "append" | "replace"` iki varsayılanı da tersine çevirir.
- Bileşen kaldırılınca generator'ın `return()`'ü çalışır (`finally` blokları işler), sonradan gelen değerler atılır ve
  yarım çizilmiş liste durur.

## Parametreler

- `it` — generator nesnesi (`fn(props)`), senkron ya da async.
- `opts` — `{ chunk?: number; yields?: "append" | "replace" }`. Derleyici bileşen fonksiyonunun kendisini verir; bu yüzden
  `List.chunk = 20` çalışır.

## Dönüş değeri

Bileşenin döndürdüğü bir `Node` (fragment).

## Örnek

```tsx
// Draws 5,000 rows without blocking: each frame adds as many as fit in ~8 ms.
export function* Rows(props: { items: string[] }) {
  for (const name of props.items) yield <li>{name}</li>;
}

// Each yield replaces the previous one.
export async function* Clock() {
  while (true) {
    yield <time>{new Date().toLocaleTimeString()}</time>;
    await new Promise((r) => setTimeout(r, 1000));
  }
}
Rows.chunk = 50; // draw 50 rows per frame
```

## Sık yapılan hatalar

- Senkron generator'ın reaktif olmasını beklemek: sinyal değişince yeniden çalışmaz, bir kez çalışır. Değişen listeler için
  `<For>` kullanın.
- Sonsuz generator'da kaynaklar için `try/finally` unutmak: temizlik `finally`'ye dayanır.
