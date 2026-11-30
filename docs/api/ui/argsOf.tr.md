`argsOf(props)`, eylem çalıştıran bir bileşenin `args` prop'unu okur ve her zaman bir dizi döndürür. `ActionButton` ve
`Menu` gibi bileşenler eylemin argümanlarını iki biçimde almana izin verir: düz bir dizi (`args={[row]}`) ya da dizi
döndüren bir fonksiyon (`args={() => [$selected]}`). `argsOf` bu farkı gizler: fonksiyon varsa çağırır, dizi varsa
onu döndürür; `args` yoksa, `null` ya da `undefined` ise `[]` döner.

Bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda onu çağırmazsın: `args`'ı `ActionButton`'a
ya da `Menu`'ye verirsin, `argsOf`'u onlar kendileri çağırır.

## Parametreler

- `props` — isteğe bağlı `args` alanı olan herhangi bir nesne; alanın türü `Args<A>`: `A`, `() => A`, `null` ya da
  `undefined`. `A`, eylemin beklediği argüman demetidir.

## Dönüş değeri

`A` türünde argüman dizisi. `args` bir fonksiyonsa her `argsOf` çağrısında yeniden çağrılır; bu yüzden bir etki ya
da reaktif fonksiyon içinde okunduğunda, fonksiyonun okuduğu sinyaller izlenir.

## Örnek

Argümanları `ActionButton`'daki gibi alan, bir eylemi çalıştıran kendi bileşenin:

```tsx
import { argsOf, type Args, type Action } from "march/ui";

function RunLink<A extends unknown[]>(props: { action: Action<A>; args?: Args<A>; children?: unknown }) {
  // read the arguments at click time, so an accessor gives the current value
  return <a href="#" on:click={(e: MouseEvent) => { e.preventDefault(); void props.action.run(...argsOf(props)); }}>
    {props.children ?? props.action.label()}
  </a>;
}
```

## Sık yapılan hatalar

- Önce parçalamak (`const { args } = props; argsOf({ args })`): JSX'ten gelen prop'lar getter'dır, parçalamak değeri
  dondurur. `props`'un kendisini ver.
- Bileşenin başında bir kez çağırıp diziyi saklamak: erişimci o zaman yalnızca bir kez okunur. Argümanların
  kullanıldığı yerde çağır (tıklamada, reaktif fonksiyonun içinde).
