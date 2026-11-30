`signal(değer)` bir **sinyal** üretir: tek bir değeri tutan ve onu kimin okuduğunu bilen bir kutu. March'ta tepkisel
olan her şey bunun üzerine kurulur. Kutuya yazdığında yalnızca onu okuyan yerler yeniden çalışır: bir metin düğümü,
bir öznitelik, bir `computed`, bir `effect`. Başka hiçbir şey yeniden çalışmaz, bir bileşen fonksiyonu ikinci kez
çağrılmaz. `.jsx` dosyalarında `signal(` yazmak nadiren gerekir: `let $count = 0` derlenince `const $count = signal(0)`
olur, `const $double = $count * 2` ise bir `computed` olur. Düz `.ts` / `.js` dosyalarında ya da aşağıdaki seçenekler
gerektiğinde `signal`'i doğrudan çağırırsın.

## Ne zaman kullanılır

- Zamanla değişen ve ekranda gösterilen ya da bir şeyi tetikleyen durum: sayaç, bir girdinin metni, "menü açık mı",
  seçili satır. JSX dosyalarında `let $x = …` yaz; aynı şeydir, daha kısadır.
- Başka sinyalleri izleyen türetilmiş değer: elle senkron tuttuğun ikinci bir sinyal yerine `computed(() => a() * 2)`.
- Bir sinyali izlemesi gereken yan etki (depoya kaydet, API çağır): `effect(() => …)`.
- Alanları tek tek değişen büyük nesne (form, sepet): **store** (`store({ … })`) her alanı ayrı izler; sinyal ise
  değerin tamamını izler.
- Yalnızca taşıdığın, hiç izlemediğin değer: sıradan bir değişken.

## Nasıl çalışır

Sinyal, üç yardımcısı olan bir fonksiyondur. Onu `count()` diye çağırarak **okursun**. Çağrı, March bir bağlamayı,
`computed`'ı ya da `effect`'i çalıştırırken olursa o kod sinyalin *abonesi* olarak kaydedilir. `count.set(yeni)` ya da
`count.update((v) => v + 1)` ile **yazarsın**; bütün aboneler sıraya girer ve `set` dönmeden önce birer kez çalışır
(yazmaları `batch` içine aldıysan çalışma toplu işin sonuna ertelenir). `count.peek()` değeri abone **olmadan** okur.

- **Eşitlik.** Yeni değer mevcut değere eşitse yazma yok sayılır: hiçbir şey çalışmaz. Varsayılan eşitlik
  `Object.is`'tir; yani `0`, `"a"` ve aynı nesne referansı "değişmedi" sayılır. Bunu `equals` ile değiştirebilirsin.
- **Nesne ve diziler referansla karşılaştırılır.** `list.update((l) => (l.push(x), l))` aynı diziyi geri verir, hiçbir
  şey olmaz. Yeni bir dizi üret: `list.set([...list(), x])`. Kılavuzdaki "değiştirme, yenisini koy" kuralı bundandır.
- **Temizlik gerekmez.** Sinyal sıradan bellektir. Aboneler onları yaratan sahibe (bileşen, `<If>` dalı, `<For>`
  satırı) aittir ve onunla birlikte atılır; sinyalin kendisini hiçbir şey göstermediğinde çöp toplayıcı alır.
- **Bir `computed` içinde yazmak** hatadır: computed yalnızca hesaplamalıdır. Geliştirme modunda March uyarı yazar;
  yazmayı bir `effect`'e ya da olay işleyicisine taşı.

## Parametreler

- `value` (`T`): başlangıç değeri. Olduğu gibi saklanır; March onu kopyalamaz.
- `opts.equals` (`false | (a, b) => boolean`): yazmanın hiçbir şeyi değiştirmediğine karar veren ölçüt. Fonksiyon,
  "aynı, atla" için `true` döndürür. `false`, aynı değer olsa bile her yazmanın haber vermesi demektir; bir nesneyi
  yerinde değiştirip ardından `set` çağırdığında kullan.
- `opts.name` (`string`): geliştirme uyarısında ve araçlarda görünen etiket (`displayName`).

## Dönüş değeri

Bir `Signal<T>`: okuyup izleyen çağrılabilir `()`, ayrıca `.set(v)` (`v` döndürür), `.update(fn)` (yeni değeri
döndürür), `.peek()` ve `.signal === true` bayrağı. `set` bir closure'dır, bağlanmadan taşınabilir
(`onChange={count.set}`).

## Örnek

```tsx
import { signal, computed, effect, batch } from "march";

// plain-TS form; in a .jsx file this is just `let $count = 0`
const count = signal(0);
const label = computed(() => (count() === 1 ? "1 click" : `${count()} clicks`));

// runs now and again after every change of count
const stop = effect(() => { document.title = label(); });

count.set(1);
count.update((n) => n + 1);   // 2
batch(() => { count.set(10); count.set(11); });   // subscribers run once, with 11

// a signal that always notifies, e.g. after mutating an object in place
const model = signal({ items: [] as string[] }, { equals: false, name: "model" });
model().items.push("a");
model.set(model());   // without equals:false this would be ignored

stop();   // detach the effect
```

## Sık yapılan hatalar

- Yerine koymak yerine değiştirmek: `let $items = []` sinyalinde `$items.push(x)` gözle görülür bir şey yapmaz.
  `$items = [...$items, x]` yaz.
- Canlı değer istediğin yerde `peek()` kullanmak: `title={$name.peek()}` bir kez okunur ve bir daha güncellenmez.
- Sinyalin değerini bileşenin başında parçalamak (`const { name } = user()`) o çalışma için değeri dondurur;
  `user().name`'i gösterildiği yerde oku.
- Bir sinyali, onu okuyan `computed` içinde yazmak: bağımlılık grafiği dengeye gelemez; `effect` kullan ya da tek
  sinyali kaynak yapıp diğerini ondan türet.
