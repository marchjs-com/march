`_attr(el, tag, attr, value)` bir derleyici çıktı hedefidir: üretilen kod, derlenmiş bir şablonun öğesine `title`, `href`,
`aria-label` ya da `data-id` gibi tek bir düz HTML özniteliği yazmak için bunu çağırır. Kaynak sözdizimi: yerel bir
öğede ifadeli öznitelik, örneğin `<a href={url} title={props.hint}>`; şablon bu özniteliği ortak etkisine katmadığında
bu yol kullanılır (ortak etkideki karşılığı `_sattr`'dır). `h()` de aynı yolu kullanır. Uygulama kodunda onu siz
çağırmazsınız.

## Ne zaman kullanılır

Çağırmazsınız. Kendi kodunuzda öznitelik yazmak için `el.setAttribute` kullanın ya da özniteliği JSX'te yazın. Değişen
bir değeri bağlamak için JSX'te sinyal ya da ifade verin (`title={$hint}`); derleyici gerisini bağlar.

## Nasıl çalışır

`_attr`, değeri `bindValue`'dan geçirir: `value` bir fonksiyonsa (sinyal, computed, derleyici thunk'ı) fonksiyonun
okuduğu sinyaller değiştikçe özniteliği yeniden uygulayan bir `effect` oluşturur; değilse değeri bir kez uygular.
Uygulamak şu demektir:

- `null`, `undefined` veya `false` özniteliği kaldırır.
- `true` boş bir öznitelik yazar (`disabled=""`).
- Diğer her şey metin olarak yazılır.
- URL öznitelikleri (`href`, `src`, `action`, `formaction`, `xlink:href`, `poster`, `cite`, `background`) `safeUrl`'den
  geçer: göreli URL'ler, `http(s)`, `mailto`, `tel` ve `sms` geçer; `javascript:` ve diğer şemalar `about:blank` ile
  değiştirilir (geliştirmede uyarıyla). `data:image/...` ve `blob:` adresleri yalnızca `img`, `image`, `a`, `audio`,
  `video` ve `source` üzerinde geçer.

Etki geçerli bileşene aittir, bileşenle birlikte temizlenir.

## Parametreler

- `el` — öğe.
- `tag` — küçük harfli etiket adı (URL denetimi için).
- `attr` — öznitelik adı.
- `value` — bir değer ya da değer döndüren fonksiyon.

## Örnek

```tsx
export function Profile(props: { url: string }) {
  let $open = false;
  // compiled: _attr is called for href, and for title with a live thunk
  return <a href={props.url} title={$open ? "Close" : "Open"} on:click={() => ($open = !$open)}>Profile</a>;
}
```

## Sık yapılan hatalar

- `false` değerinin `"false"` yazacağını sanmak. `aria-expanded` gibi öznitelikler için metin verin: `aria-expanded={String($open)}`.
- `href="javascript:…"` vermek: bilerek engellenir.
