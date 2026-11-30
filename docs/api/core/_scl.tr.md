`_scl(el, value, prev)` bir derleyici çıktı hedefidir: şablonun ortak etkisi içinde bir `class` yazmanın en hızlı yolu.
Derleyici bunu, class'a başka hiçbir şeyin dokunmadığı (`sx` yok, `class:name` yok) bir öğedeki `class={…}` için üretir.
Onu çağırmazsınız; JSX'te `class` yazarsınız.

## Nasıl çalışır

Metin olan class açık ara en yaygın durumdur; örneğin bir satırın `class={$selected ? "row on" : "row"}` ifadesi. Bu durum
için `_scl` DOM okumalarından tümüyle kaçınır: derleyici yazdığı son metni bir değişkende (`prev`) tutar ve `_scl` yeni
metni onunla JavaScript'te karşılaştırır. Eşitse hiçbir şey yapmaz. Farklıysa `setAttribute("class", value)` çağırır. Metni
döndürür; derleyici onu yeni `prev` olarak saklar.

Metin olmayan değerlerde (dizi, nesne, `null`) `_scl`, doğru (truthy) dizi öğelerinden ya da nesne anahtarlarından class
metnini kuran `setClass`'a düşer. Sonra `undefined` döndürür; bu yüzden bir sonraki çalışmada karşılaştırılacak hatırlanan
metin olmadığından hep yazılır.

```js
// üretilen kod, sadeleştirilmiş: ortak etki `k`'yı çalışmalar arasında tutar
_k1 = _scl(el, "a " + (props.on ? "x" : ""), _k1);
```

Diğer biçimler: `_scls` (aynı iş, hafızasız; öğenin başka class kaynakları olabildiğinde) ve `_cls` (fonksiyon değer için
kendi etkisi).

## Parametreler

- `el` — öğe.
- `value` — class: metin, dizi, nesne ya da null.
- `prev` — önceki çağrının döndürdüğü (`unknown`; üretilen kodda ilk seferde `""`).

## Dönüş değeri

Yazılan metin (bir sonraki seferde `prev` olarak verilir); değer metin değilse `undefined`.

## Örnek

```tsx
export function Row(props: { id: number; selected: number }) {
  // compiled with _scl: while the string stays "row on" or "row", no DOM read or write happens
  return <li class={props.id === props.selected ? "row on" : "row"}>{props.id}</li>;
}
```

## Sık yapılan hatalar

- Aynı öğede `class` ile `sx`'i birleştirmesini `_scl`'den beklemek: bu durumda derleyici `sx` sınıflarını koruyan `_scls`'yi
  seçer; siz iki prop'u da yazmanız yeterli.
