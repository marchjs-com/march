`openOutlet(name, to)` bir sayfayı adlandırılmış outlet'te (yan panel, ayrıntı bölmesi) gösterir; `null` ile kapatır. Seçim
adrese `?~name=/path` olarak yazılır; böylece yenilemeye dayanır, Geri ile çalışır ve paylaşılabilir.

## Ne zaman kullanılır

- Adlandırılmış bir `<Outlet name="aside" />`'ı koddan açmak ya da kapatmak: **openOutlet**. İşaretlemede
  `<Link outlet="aside" href="/users/7">` tıklanınca aynı işi yapar.
- Sayfanın kendisi değişecekse: `navigate()`.
- Geçerli sayfanın üstünde bir sayfa: adlandırılmış outlet değil, modal rota (`navigate(to, { modal: true })`).

Outlet `createRouter({ outlets: { aside: { "/users/:id": loader } } })` içinde tanımlı olmalı; o tabloda hiçbir rotayla
eşleşmeyen yol hiçbir şey göstermez.

## Nasıl çalışır

`setQuery({ ["~" + name]: to }, { replace })` ile aynıdır: diğer sorgu anahtarları kalır, `null` anahtarı siler,
yönlendirici `?~aside=`'ı geri okuyup eşleşen sayfayı outlet'e yükler. `replace` (varsayılan `false`) değişikliğin
geçmişe kayıt ekleyip eklemeyeceğini (Geri paneli yine kapatır) ya da geçerli kaydı değiştireceğini belirler. Söz,
gezinme bitince tamamlanır.

## Örnek

```tsx
import { openOutlet, Outlet } from "march/router";
import { Button } from "march/ui";

function Users(props: { users: { id: number; name: string }[] }) {
  return <div class="split">
    <ul>
      <For each={props.users}>{(u) =>
        <li><Button variant="link" on:click={() => openOutlet("aside", `/users/${u().id}`)}>{u().name}</Button></li>}
      </For>
    </ul>
    {/* shows the page for ?~aside=/users/7; empty when closed */}
    <Outlet name="aside" empty={<p>Select a user</p>} />
    <Button on:click={() => openOutlet("aside", null)}>Close panel</Button>
  </div>;
}
```

## Sık yapılan hatalar

- `outlets` seçeneğinde olmayan bir outlet'i açmak: adres değişir ama hiçbir şey görünmez.
- `replace`'in `setQuery`'deki gibi varsayılan `true` olmasını beklemek: burada varsayılan `false`'tur.
