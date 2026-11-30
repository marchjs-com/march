`Fragment`, birkaç kardeş düğümü sayfaya **sarmalayıcı öğe eklemeden** gruplar. Bir bileşen tek bir şey döndürmelidir;
bir başlığı, bir paragrafı ve bir düğmeyi yan yana döndürmek istediğinde düzenini bozacak bir `<div>` yerine `Fragment`
kullanırsın.

## Ne zaman kullanılır

- Bir bileşen birden çok kök düğüm döndürüyor ve fazladan bir `<div>` düzeni bozacaksa (tablo satırları, flex ya da grid
  çocukları, liste öğeleri).
- Tek değer bekleyen bir yere (`<If>` çocukları, koşullu dal) birkaç şeyi tek değer olarak vermek gerektiğinde.
- JSX'te `<>…</>` kısa biçimini yazabilirsin; derleyici onu `Fragment`'e çevirir.
- Tek öğe için fragment gerekmez. Yalnız bir `key` ya da sınıf eklemek için `Fragment` kullanma: onları tutacak öğesi yoktur.

## Nasıl çalışır

`Fragment(props)` yalnızca `props.children`'ı döndürür. Hiçbir şey oluşturulmaz: öğe yok, yorum düğümü yok, sahip yok.
Çocuklar, Fragment'i içeren yere orada yazılmış gibi eklenir. Prop'lar tembel getter olduğundan çocuklar Fragment
okunduğunda oluşturulur; bu da üst öğe onu çizdiğinde olur.

Normal bir fonksiyon olduğundan `Fragment`, `h()` ile de çalışır: `h(Fragment, null, a, b)`. Eklenti sistemi de onu tesisat
sayar: `partOf(Button, Spinner)` Fragment'in (ve `If`, `For`, `Switch`, `Dynamic`'in) içinden bakar; çünkü Fragment görünür
bir parça değildir.

## Prop'lar

- `children` — sarmalayıcı olmadan çizilecek düğümler. Çizilebilen her değer: öğeler, metin, diziler, canlı bölgeler.

## Örnek

```tsx
import { Fragment } from "march";

// returns three siblings: they land directly inside the <tbody> that renders <Row />
function Row(props: { name: string; email: string }) {
  return <>
    <td>{props.name}</td>
    <td>{props.email}</td>
    <td><button on:click={() => alert(props.name)}>Contact</button></td>
  </>;
}

// the same without the short form, e.g. from hand-written code
const same = (props: { name: string }) => <Fragment><td>{props.name}</td></Fragment>;
```

## Sık yapılan hatalar

- Fragment'e `key`, `class` ya da olay prop'u vermek: öğesi yoktur, gidecekleri yer yoktur.
- Tek bir öğeyi Fragment'e sarmak: gereksizdir; öğeyi döndür.
- DOM'da "fragment"i bulmayı beklemek: iz bırakmaz ve çocukları ayrı kardeşlerdir; yani tüm grup için bir üst öğeye
  `ref` tarzı erişim yoktur.
