`hash()` geçerli adresin `#` kısmını `#` dahil döndürür (`"#pricing"`); yoksa boş metin. Reaktiftir. Rotanın kendisi için
değil, sayfa içi çıpalar içindir.

## Ne zaman kullanılır

- Adresteki bölüme karşılık gelen içindekiler girdisini vurgulamak, URL'de adı geçen akordeon panelini açmak ya da bir
  öğeye kaydırmak: **hash()**.
- Rota yolu: `path()`. Paramlar: `params()`. Sorgu değerleri: `query()`.

## Nasıl çalışır

Bir gezinme başladığında `path()` ve `query()` ile aynı toplu işlemde güncellenen bir sinyali okur. **History kipinde**
adresin gerçek parçasıdır. **Hash kipinde** (ve `memoryHistory` ile ya da file:// yedeğinde) parça rotanın kendisini
tutar (`#/users/42`); yönlendirici onu yönlendirmek için kullanır ve `hash()` `""` kalır: bu kiplerde aynı adreste
ikinci bir sayfa içi çıpa olamaz. `<Link href="/docs#install">` ya da `navigate("/docs#install")` onu ayarlar;
yönlendirici öğeye kendisi kaydırmaz, gerekiyorsa okuyup `scrollIntoView`'u kendin çağır.

## Örnek

```tsx
import { hash } from "march/router";

function Toc(props: { sections: { id: string; title: string }[] }) {
  return <ul>
    <For each={props.sections}>{(s) =>
      // aria-current follows the address: /docs#install marks "install"
      <li><a href={`#${s().id}`} aria-current={() => (hash() === `#${s().id}` ? "location" : null)}>{s().title}</a></li>}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- `"install"` ile karşılaştırmak: değer `#` ile başlar.
- Hash kipinde çıpa okumak için kullanmak: orada boştur, çünkü rota parçanın içinde yaşar.
