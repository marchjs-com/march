`_tpl(spec)` bir derleyici çıktı hedefidir: yerel öğe ağacı için şablon üretir. `<li class="row"><b>{name}</b>
<span>{n}</span></li>` gibi bir JSX ağacı yazdığınızda derleyici hiç değişmeyen her şeyi bir `spec` içine çıkarır, onu bir kez
kurar ve her kullanımda kopyalar. `_tpl`'yi çağırmazsınız.

## Neden şablon

Her yeni satır için `createElement` ve `setAttribute` ile düğüm düğüm DOM kurmak yavaştır. Var olan bir düğümü kopyalamak
(`cloneNode(true)`) çok daha hızlıdır. Bu yüzden derlenen her öğe ağacı bir spec dizisine ve kopyalanabilir tek bir düğüme
dönüşür. Sonradan yalnızca dinamik parçalar (`{name}`, bağlı bir `class`) bağlanır.

## Nasıl çalışır

`_tpl(spec)` bir `make(wire?)` fonksiyonu döndürür.

- `spec`, `[etiket, [[öznitelik, değer]…], ...altöğeler]` biçimindedir; alt öğe bir metin ya da iç içe bir spec'tir:
  `["li", [["class","row"]], ["b", []], " ", ["span", []]]`. Yalnızca statik parçaları içerir: etiketler, statik öznitelikler
  ve statik metin.
- `make()`'in ilk çağrısı düğümü DOM çağrılarıyla kurar (HTML metni yok; ayrıştırma ve CSP sorunu da yok) ve saklar. Her çağrı
  o düğümün yeni bir `cloneNode(true)` kopyasını döndürür.
- `wire(root)` verilmişse kopyayla çağrılır. Derleyicinin wire fonksiyonu dinamik parçaları `firstChild` / `nextSibling` ile
  yürüyerek bulur ve etkileri, olayları ve prop'ları bağlar.
- Şablon belge başına hatırlanır: kod başka bir belgede (iframe, test) çalışırsa o belge için yeniden kurulur.

## Parametreler

- `spec` — ağacın statik tarifi.

## Dönüş değeri

`(wire?: (root: Element) => void) => Element` fonksiyonu: dinamik parçaları bağlanmış yeni bir kopya döndürür.

## Örnek

```tsx
export function Row(props: { name: string; n: number }) {
  // _tpl(["li",[["class","row"]],["b",[]]," ",["span",[]]]) is built once; each Row call clones it, then wires
  // {props.name} and {props.n} into the clone.
  return <li class="row"><b>{props.name}</b> <span>{props.n}</span></li>;
}
```

## Sık yapılan hatalar

- Bir `spec`'e elle kullanıcı girdisi koymak: spec güvenilen yapıdır; kullanıcı verisi DOM'a `{ifade}` metin parçalarıyla
  ulaşmalıdır; onlar metin düğümü yazar, bu yüzden işaretleme enjekte edemez.
- Özgün düğümü değiştirmek: o `_tpl`'ye özeldir; siz yalnızca kopyaları görürsünüz.
