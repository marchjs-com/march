`useContext(ctx)`, yukarıdaki en yakın bileşenin bir bağlama (context) verdiği değeri, kimse vermediyse bağlamın
varsayılanını okur. Derin iç içe bir bileşen, her ebeveynin prop olarak taşımasına gerek kalmadan temayı, güncel
kullanıcıyı ya da bir API istemcisini böyle alır.

## Ne zaman kullanılır

- Bir bileşenin uzaktaki bir atanın sağladığı şeye ihtiyacı varsa (`<ThemeCtx.Provider value=…>` ya da
  `provide(ThemeCtx, …)`).
- Bir kitaplık parçası (Tabs içindeki Tab) ebeveyninin durumuna bakıyorsa.
- Çağıranın bildiği ve çağrıya göre değişen değer için sıradan prop daha basittir.
- Uygulama genelindeki durum için modül düzeyinde bir sinyal ya da store yeter; farklı alt ağaçlar farklı değer
  istemedikçe bağlama gerek yoktur.

## Nasıl çalışır

`useContext`, **güncel sahipten** (çalışmakta olan bileşen ya da effect) başlar ve `ctx.id` için değeri olan bir sahibe
kadar ebeveyn sahiplerde yukarı çıkar; o değeri verir. Hiçbiri yoksa `ctx.defaultValue` döner (`context(varsayılan)`
argümanı; vermediysen `undefined`). Abonelik yoktur: arama bir kez, şimdi yapılır ve sonuç sağlanan şeydir. Değişen değerler
için sağlayıcı bir sinyal sağlamalı, sen de onu çağırmalısın: `const theme = useContext(ThemeCtx); … {theme()}`.

Çalışırken bir sahip bulunmalıdır: bileşenin en üstünde, effect içinde ya da `runWithOwner` içinde. Sonradan tetiklenen
bir olay işleyicisinde ya da derlenmemiş bir fonksiyonda `await`'ten sonra sahip gitmiştir ve yalnızca varsayılanı
alırsın; bağlamı en üstte oku, sonucu işleyicide kullan.

## Parametreler

- `ctx` (`{ id: symbol; defaultValue: T }`): `context()` ile yaratılmış bağlam.

## Dönüş değeri

`T`: sağlanan en yakın değer, yoksa varsayılan.

## Örnek

```tsx
import { context, useContext } from "march";

type User = { name: string; admin: boolean } | null;
// the value is a getter so consumers stay live when the user changes
export const UserCtx = context<() => User>(() => null);

function Avatar() {
  const user = useContext(UserCtx);          // read at setup, once
  return <span class="avatar">{user()?.name ?? "Guest"}</span>;
}

function App(props: { $user: () => User }) {
  return <UserCtx.Provider value={props.$user}>
    <header><Avatar /></header>
  </UserCtx.Provider>;
}
```

## Sık yapılan hatalar

- Tıklama işleyicisinin içinde okuyup varsayılanı almak: bileşen gövdesinde oku, sonucu sakla.
- Sağlayıcının değeri değişince `useContext`'in yeniden çalışmasını beklemek: sinyal ya da sinyal nesnesi sağla.
- Varsayılanı unutmak: `context<T>()` `undefined` verir; kontrol et ya da varsayılan değer ver.
- Kardeşte ya da çocukta sağlayıcı aramak: yalnızca yukarıya bakar.
