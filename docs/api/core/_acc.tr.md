`_acc(f)` bir derleyici çıktı hedefidir: onu siz yazmazsınız. Derleyici, `{$count}` ya da `{props.label}` gibi bir metin
parçasının bir sinyal (veya computed) mi yoksa düğüm çizebilen bir fonksiyon mu olduğunu derleme anında bilemediğinde
bunu üretir. Çalışma anında `_acc` bu soruyu yanıtlar: `f` reaktif bir erişimci (accessor) ise `f`'in kendisini, değilse
`null` döndürür.

## Ne zaman kullanılır

Uygulama kodunda `_acc` çağırmazsınız. Sinyal olup olmadığı belirsiz bir değeri okumak için `march`'tan `read(v)`,
kontrol etmek için `isReactive(v)` kullanın. `_acc` yalnızca üretilen kodun bir metin parçasını iki yoldan hangisiyle
çizeceğini seçebilmesi için vardır.

## Nasıl çalışır

Bir şablonun dinamik parçaları (class, düz öznitelikler ve metin) her öğe ağacı için tek bir etkiyi (effect) paylaşır;
bu ucuzdur. Bir metin parçası bu ortak etkiye yalnızca okunması DOM düğümü üretmiyorsa katılabilir. Sinyal ya da
computed güvenlidir: çağırmak sadece bir değer döndürür. Rastgele bir fonksiyon güvenli değildir: öğe döndürebilir, bu
yüzden kendi bölgesine ihtiyaç duyar (bkz. `_st`).

`<p>{props.label}</p>` kaynağı için üretilen kod kabaca şöyledir:

```js
const a = _acc(props.label);           // accessor ya da null
let t = a ? _txt(parent, before)       // güvenli: boş bir metin düğümü, ortak etki doldurur
          : (insert(parent, props.label, before), null); // güvenli değil: değer kendini çizer
```

`_acc`, `isReactive` kullanır: yalnızca `signal()`, `computed()`, `reactive()` veya derleyicinin thunk'ları ile
işaretlenmiş fonksiyonlar sayılır. Sıradan bir ok fonksiyonu sayılmaz; çizim fonksiyonu gibi ele alınır.

## Parametreler

- `f` — herhangi bir değer. Genellikle bir metin parçasındaki ilk ifade.

## Dönüş değeri

`f` reaktif bir accessor ise `() => unknown` olarak `f`, değilse `null`.

## Örnek

```ts
import { _acc, signal, computed } from "march";

const $n = signal(1);
_acc($n) === $n;                   // true: a signal is a reactive accessor
_acc(computed(() => $n() * 2));    // the computed itself
_acc(() => "x");                   // null: a plain function may render nodes
_acc("text");                      // null: not a function at all
```

## Sık yapılan hatalar

- Bir bileşende değeri açmak için `_acc` kullanmak: değeri değil accessor'ı döndürür. `read(v)` kullanın.
- Sıradan bir `() => $n()` fonksiyonunun sinyal gibi sayılacağını beklemek. Yalnızca işaretli accessor'lar sayılır; gerekirse
  `reactive(fn)` ile sarın.
