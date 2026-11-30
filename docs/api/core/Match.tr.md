`Match`, bir `<Switch>`'in tek bir **dalıdır**: bir koşul ve o koşul ilk doğru olan olduğunda gösterilecek içerik. Yalnız
`Switch` içinde anlamlıdır; tek başına hiçbir şey çizmez.

## Ne zaman kullanılır

- `<Switch>` içinde, her seçenek için bir kez: yükleniyor / hata / veri / boş; geçerli sekme; sihirbazın adımı.
- Yalnız iki seçenek varsa: `<Else>` ile `If` daha kısadır.
- Tek koşul, seçenek yok: `If`.

## Nasıl çalışır

`Match(props)` çizim yapmaz. `{ __match: true, when, children }` biçiminde küçük bir **betimleyici** nesne döndürür;
`when` ve `children`, prop'lar üzerinde tembel getter'lardır. `Switch` bu betimleyicileri çocuklarından toplar, her
`when`'i sırayla değerlendirir ve **doğru olan ilkini** çizer; biri doğru olunca sonrakiler değerlendirilmez bile.
Çocukları yalnız kazanan Match için oluşturulur ve başka bir Match kazandığında yok edilir.

`when` değer, sinyal ya da fonksiyon olabilir. `children` bir `(value) => content` fonksiyonuysa `If`'teki gibi
doğru `when` değerini alır.

`Switch` içinde `Match` olmayan her şey yok sayılır.

## Prop'lar

- `when` — koşul (değer, sinyal ya da fonksiyon). Zorunlu. `Switch` içindeki ilk doğru `Match` gösterilir.
- `children` — içerik ya da doğru değeri alan `(value) => content`.

## Örnek

```tsx
import { Switch, Match } from "march";

function Status(props: { state: "loading" | "error" | "ready"; items: string[] }) {
  return <Switch fallback={<p>Unknown state</p>}>
    <Match when={props.state === "loading"}><p>Loading…</p></Match>
    <Match when={props.state === "error"}><p class="error">Something went wrong.</p></Match>
    {/* the function form receives the truthy value: the array itself, only when non-empty */}
    <Match when={props.items.length > 0 && props.items}>
      {(items) => <ul>{items.map((i) => <li>{i}</li>)}</ul>}
    </Match>
  </Switch>;
}
```

## Sık yapılan hatalar

- `Match`'i `Switch` dışında kullanmak: içerik değil bir betimleyici nesne elde edersin ve hiçbir şey çizilmez.
- Match'leri `Switch` içinde bir `<div>` ya da başka bir bileşenle sarmak: `Switch` doğrudan çocuklarına bakar.
- Geniş bir koşulu başa koymak (`when={true}`): hep kazanır ve sonraki Match'lere hiç gelinmez; en özelini başa koy ya da
  "geri kalan her şey" için `fallback` kullan.
