`computed(fn)` başka sinyallerden hesaplanan ve March'ın güncel tuttuğu bir değer üretir. Formüllü bir elektronik tablo
hücresi gibi düşünün: `C1 = A1 + B1`. Formülü bir kez yazarsınız; `A1` ya da `B1` değiştikçe `C1` yeniden doğru olur ve
biri onu okuyana kadar hiçbir şey yeniden hesaplanmaz. Bir bileşende `computed`'ı çoğu zaman kendiniz çağırmazsınız: bir
`$` sinyalini okuyan `const` (`const $double = $count * 2`) computed'a derlenir.

## Zihinsel model

March'ta üç tür reaktif şey vardır:

- **sinyal** (signal) sizin yazdığınız değeri tutar (`signal(0)`, bileşende `let $count = 0`);
- **computed** (türetilmiş değer) sinyallerden türetilen, salt okunur değeri tutar;
- **effect** (etki) sinyaller değişince kod çalıştırır (bkz. `effect`).

Computed iki iş yapar. *Önbelleğe alır*: iki kez okumak formülü bir kez çalıştırır. Ve *izler*: formül çalışırken okuduğu her
sinyal ya da computed bağımlılık olarak kaydedilir. Bir bağımlılık değişince computed bayat işaretlenir; formül, ondan önce
değil, biri onu bir sonraki okuduğunda yeniden çalışır. Kimsenin okumadığı computed hiç çalışmaz.

## Ne zaman kullanılır

- Sinyallere bağlı ve birkaç yerde kullanılan değer (toplam, süzülmüş liste, "gönderilebilir" bayrağı): **computed**; iş bir
  kez yapılır.
- JSX'te tek seferlik ifade (`{$count * 2}`): computed gerekmez; şablon o parçayı zaten kendisi günceller.
- Yan etki (DOM'a yazmak, istek göndermek, log): computed değil **effect** kullanın. Computed saf bir hesap olmalıdır;
  içinde sinyal yazmak geliştirmede uyarı basar.
- Elle atadığınız değer: **sinyal**.

## Parametreler

- `fn(prev)` — formül. Önceki sonucu alır (ilk seferde `undefined`); bu, bir öncekine bağlı değerler kurmanızı sağlar.
  İçinde sinyal okuyun; `await`'ten sonraki okumalar izlenmez.
- `opts.equals` — "değişmedi" kararı. Varsayılan: `Object.is`. İki değeri eşit saymak için `(a, b) => boolean` fonksiyonu
  (örneğin aynı öğelere sahip iki dizi) ya da her sonucu değişiklik saymak için `false` verin.

## Dönüş değeri

Salt okunur bir accessor `() => T`. Okumak için çağırın: `total()`. Ayrıca çağıranı abone etmeden güncel değeri okuyan
`.peek()` vardır.

## Nasıl çalışır

- **Tembel ve önbellekli.** `computed` oluşturulurken hiçbir şey çalıştırmaz. İlk okuma `fn`'i çalıştırır; sonraki okumalar
  bir bağımlılık değişene kadar önbellekteki değeri döndürür.
- **Tutarlı.** Bir `batch` içinde birkaç sinyal değişirse her computed en fazla bir kez yeniden hesaplanır ve ona bağlı etki
  yalnızca tutarlı değerler görür.
- **Erken durur.** Bağımlılık değişse de yeni sonuç (`equals`'a göre) eşitse computed'a bağlı hiçbir şey yeniden çalışmaz.
- **Sahipli.** Bileşen, etki ya da `createRoot` içinde oluşturulan computed onlarla birlikte atılır; sahipsiz oluşturulan
  sayfa ömrü boyunca yaşar.
- **Dinamik bağımlılık.** Bağımlılıklar her çalışmada yeniden toplanır; yani `$flag() ? a() : b()` yalnızca izlediği dala
  bağlıdır.

## Örnek

```tsx
import { signal, computed, effect } from "march";

const items = signal([{ name: "Tea", price: 3 }, { name: "Cake", price: 5 }]);
const total = computed(() => items().reduce((sum, i) => sum + i.price, 0));

effect(() => console.log("Total:", total())); // Total: 8
items.update((list) => [...list, { name: "Jam", price: 4 }]); // Total: 12
```

Bileşende aynı fikir şöyle görünür:

```tsx
export function Cart() {
  let $items = [{ name: "Tea", price: 3 }];
  const $total = $items.reduce((s, i) => s + i.price, 0); // compiled into a computed
  return <p>Total: {$total}</p>;
}
```

## Sık yapılan hatalar

- Computed içinde sinyal yazmak (`other.set(...)`): geliştirmede uyarıdır. Bunun yerine formülle türetin ya da effect
  kullanın.
- Diziyi ya da nesneyi yerinde değiştirip değişim beklemek: sinyaller `Object.is` ile karşılaştırır. Yeni dizi yazın
  (`items.set([...items(), x])`) ya da `equals: false` kullanın.
- `fn` içinde `await`'ten sonra sinyal okumak: bu okumalar izlenmez. İlk `await`'ten önce okuyun.
- Computed'ı yan etki için kullanmak (fetch, DOM yazımı): hiç çalışmayabilir ya da beklediğinizden az ya da çok çalışabilir.
