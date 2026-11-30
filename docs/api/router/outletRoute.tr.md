`outletRoute(name)` adlandırılmış bir outlet'in şu anda ne gösterdiğini söyler: hedefi (yolu, paramları, sorgusu ve
meta'sı) ya da outlet boşsa `null`. Reaktiftir; bu yüzden ekranın başka parçalarını sürebilir.

## Ne zaman kullanılır

- Ayrıntısı yan panelde açık olan satırı vurgulamak ya da "Kapat" düğmesini yalnızca panelde içerik varken göstermek:
  **outletRoute**.
- Outlet'i açıp kapatmak: `openOutlet()`. Sayfasını göstermek: `<Outlet name="…">`.
- Ana sayfanın rotası: `route()`, `path()` ya da `params()`.

## Nasıl çalışır

Her adlandırılmış outlet'in (ve `"modal"`'ın) gösterdiğini tutan bir sinyali vardır. `outletRoute("aside")` onu okur;
JSX'te ya da bir etkide panel açılınca, kapanınca ya da başka bir yola geçince yeniden değerlenir. Değer, outlet'in
kendi rota tablosundan bir hedef nesnesidir `{ path, params, query, meta, route }` ya da `null`. Hiç açılmamış bir
outlet'i sormak `null` döndürür ve onun yuvasını oluşturur.

## Örnek

```tsx
import { outletRoute, openOutlet } from "march/router";
import { Button } from "march/ui";

function UserRow(props: { id: number; name: string }) {
  // the row is marked while its detail is open in the aside outlet
  const open = () => outletRoute("aside")?.params.id === String(props.id);
  return <li class:active={open()}>
    <Button variant="link" on:click={() => openOutlet("aside", `/users/${props.id}`)}>{props.name}</Button>
  </li>;
}
```

## Sık yapılan hatalar

- `params.id`'yi sayıyla karşılaştırmak: paramlar metindir.
- İzlenen kapsamın dışında bir kez okumak: güncellenmez. JSX, `computed` ya da etki içinde oku.
