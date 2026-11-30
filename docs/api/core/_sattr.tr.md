`_sattr(el, tag, attr, value)` bir derleyici çıktı hedefidir: şablonun ortak etkisinin içinden tek bir düz öznitelik yazar.
`_attr`'ın "ortak etki" ikizidir: aynı sonuç, kendine ait etki yok. Onu siz yazmazsınız.

## Derleyici ne zaman kullanır

Derlenmiş bir öğe ağacı dinamik class, öznitelik ve metin parçalarını tek bir `effect`'te toplar; böylece bir liste satırı
parça başına değil, tek hesaplamaya mal olur. `<a href={url} title={tip}>` için üretilen etki, diğer parçaların yanında
`_sattr(a, "a", "href", url)` ve `_sattr(a, "a", "title", tip)` içerir. `_attr` ise değeri fonksiyon olduğunda kendi etkisini
oluşturur.

Şablonunuzu normal yazın:

```tsx
export function Link(props: { url: string; tip: string }) {
  // title and href are two parts of one shared effect (_sattr); no extra effect per attribute
  return <a href={props.url} title={props.tip}>Open</a>;
}
```

## Nasıl çalışır

`_sattr`, bir değeri uygularken `_attr`'ın yaptığının aynısını `bindValue` adımı olmadan yapar: ortak `setAttr`'ı çağırır.

- `null`, `undefined` ve `false` özniteliği kaldırır.
- `true` boş öznitelik yazar.
- Diğer her şey metin olarak yazılır.
- URL öznitelikleri (`href`, `src`, `action`, `formaction`, `xlink:href`, `poster`, `cite`, `background`) `safeUrl` ile
  denetlenir; `javascript:` gibi güvensiz şemalar `about:blank` olur (geliştirmede uyarıyla).

İzlemeyi çevreleyen etki yapar: etki çalışırken `value` ifadesinin okuduğu her sinyal o etkinin bağımlılığı olur. Biri
değişince etki yeniden çalışır; ancak derleyici `_rd()` ve parça başına bir maske sayesinde hiç sinyal okumayan parçaları
atlar.

## Parametreler

- `el` — öğe.
- `tag` — küçük harfli etiket adı (URL denetimi için).
- `attr` — öznitelik adı.
- `value` — şimdiki değer, zaten okunmuş (fonksiyon değil).

## Sık yapılan hatalar

- `_sattr`'ı derlenmiş şablonun etkisi dışında çağırmak: hiçbir şeye abone olmaz ve fonksiyon değeri sarmaz. JSX
  öznitelikleri kullanın; elle yazılan kodda `_attr` / `effect` kullanın.
