`Else`, bir `<If>`'in koşulu **yanlış** olduğunda gösterdiği içeriği işaretler. `<If>`'in çocuğu olarak, "doğru" içeriğin
yanına yazarsın.

## Ne zaman kullanılır

- Bir `<If>` içinde "aksi halde" dalı için: `<If when={$ready}>…<Else>Yükleniyor…</Else></If>`.
- Birkaç seçenek için `Switch` ile `Match`; liste boşken gösterilecek ileti için `For`'un `fallback`'i.
- `<Else>` olmadan aynı etki: `If`'in `else` (ya da `fallback`) prop'u. `h(If, { else: … })` ile elle yazarken ya da else
  dalını bir değişkene koymak istediğinde onu kullan.

## Nasıl çalışır

`<Else>` bir **derleme zamanı işaretidir**. March derleyicisi bir `<If>`'in çocukları arasında `<Else>` bulur, çocuklarını
alıp `If`'e `else` prop'u olarak verir; kalan çocuklar "doğru" dalı olarak kalır. Çalışma zamanında `If` hiçbir `Else`
bileşeni görmez. Else dalı her dal gibi tembeldir: yalnız koşul yanlış olduğunda oluşturulur ve koşul tekrar doğru
olunca yok edilir.

`Else` gerçek bir fonksiyon olarak çağrılırsa (kendin `h(Else, null, …)` yazarsan ya da `<Else>`'i doğrudan bir `<If>`'in
dışında kullanırsan) yalnızca **çocuklarını döndürür**, bir fragment gibi. "En yakın If'in else'i" olmaz ve bir koşula
bağlanmaz. Onu `If`'in doğrudan çocuğu olarak tut.

## Prop'lar

- `children` — `<If>` koşulu yanlış (falsy) olduğunda gösterilen içerik.

## Örnek

```tsx
import { If, Else } from "march";

function SaveStatus(props: { error: string | null }) {
  let $saved = false;
  return <div>
    <If when={$saved}>
      <p>All changes saved.</p>
      <Else>
        <p>You have unsaved changes.</p>
        <button on:click={() => { $saved = true; }}>Save now</button>
      </Else>
    </If>
  </div>;
}
```

## Sık yapılan hatalar

- `<Else>`'i `If`'in içindeki bir `<div>` ya da `<Fragment>`'in içine koymak: yalnız **doğrudan** çocuk tanınır.
- Bir `<If>` içinde iki `<Else>` yazmak: derleyici hata verir (`If`'in tek bir else dalı vardır); ikisini birleştir.
- `<Else>`'i tek başına ya da `Switch` içinde kullanmak: hiçbir şey yapmaz (çocuklarını çizer). `Switch`'in `fallback`'ini kullan.
