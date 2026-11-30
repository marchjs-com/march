`_txt(parent, before)` bir derleyici çıktı hedefidir: belirtilen yere boş bir metin düğümü ekler ve onu döndürür. Derleyici,
dinamik bir metin parçasının (`{$count}`, `{props.label}`) konumunu ayırmak için bunu üretir; böylece parçanın metin
düğümü, ortak etki onu doldurmadan önce kardeşleri arasındaki doğru sırayı korur. Onu çağırmazsınız.

## Derleyici ne zaman kullanır

Dinamik bir metin statik kardeşlerin arasında durur, örneğin `<p>Hello {name}, you have {n} messages</p>`. `_txt` yer tutucu düğümü hemen, doğru yerde oluşturur; böylece
ortak etki ilk çalışıp onu doldurmadan önce de düğüm yerindedir:

```js
// {x} bir sinyal olarak biliniyor (bkz. _acc): metin düğümünü baştan ayır
const a = _acc(x);
let t = a ? _txt(parent, before) : (insert(parent, x, before, 1), null);
```

Sonra `_st(t, parent, before, value)` bu düğümü `t` olarak alır ve içine yazar; konum hiç değişmez.

## Nasıl çalışır

Tek DOM çağrısıdır: `parent.insertBefore(document.createTextNode(""), before)`. Yeni `Text` düğümünü döndürür. `before`
önüne eklenecek düğümdür; `null` sona ekler.

## Parametreler

- `parent` — metni taşıyacak düğüm.
- `before` — önüne eklenecek kardeş ya da `null`.

## Dönüş değeri

Yeni boş metin düğümü.

## Örnek

```ts
import { _txt } from "march";

const p = document.createElement("p");
const end = document.createComment("end");
p.append("Total: ", end);

const t = _txt(p, end);   // an empty text node between "Total: " and the comment
t.data = "42";            // p now reads "Total: 42"
```

## Sık yapılan hatalar

- Uygulama kodunda metin göstermek için `_txt` kullanmak: `textContent` atayın ya da JSX'te `{value}` yazın; o güncel kalır.
