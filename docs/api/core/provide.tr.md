`provide(ctx, value)`, `value`'yu o anki bileşenin **altında** yaratılan her bileşenin kullanımına açar; prop'larla taşımak
gerekmez. March bağlamının (context) yazma yarısıdır: `context(varsayılan)` ile bağlam yaratırsın, içine `provide` ile
değer koyarsın, çocuklar `useContext(ctx)` ile okur. Tipik içerik: güncel tema, oturum açmış kullanıcı, yönlendirici,
veri istemcisi.

## Ne zaman kullanılır

- Çok sayıda iç içe bileşenin ihtiyaç duyduğu değer (tema, dil, kullanıcı, API istemcisi); prop'u her seviyeden
  geçirmek gürültü olurdu.
- Bileşen gövdesinde ya da kurulum kodunda, çocuklar yaratılmadan önce.
- JSX'te çoğunlukla `<MyCtx.Provider value={…}>…</MyCtx.Provider>` yazarsın; `provide`'ı o senin yerine çağırır.
- Yalnızca bir iki seviye ötedeki değerler için sıradan prop daha açıktır.

## Nasıl çalışır

`provide`, **güncel sahibe** (yaratılmakta olan bileşen, effect, kök) yazar. `useContext(ctx)` sahip zincirinde yukarı
çıkar ve bulduğu ilk değeri verir; yani en yakın sağlayıcı kazanır ve içteki `provide` kendi alt ağacı için dıştakini
gölgeler. Kardeşler ve ebeveynler görmez. Sıra önemlidir: yalnızca `provide`'dan *sonra* yaratılan bileşenler okur, çünkü
değeri yaratıldıkları anda ararlar. Değer verildiği gibi saklanır: tüketiciler değişiklikleri görsün istiyorsan bir
sinyal (ya da sinyal tutan bir nesne) ver; düz değer verirsen o tek değeri alırlar. Sahip atılınca sağlanan değer de
gider. Sahip yoksa geliştirme sürümü "provide() needs a component or root" hatası fırlatır.

## Parametreler

- `ctx` (`{ id: symbol }`): `context()` ile yaratılan bağlam.
- `value` (`T`): sağlanacak değer.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { context, provide, useContext } from "march";

// default is used when nobody provided anything above
const ThemeCtx = context<"light" | "dark">("light");

function App() {
  // everything created below App sees "dark"; this is a snapshot of the value
  provide(ThemeCtx, "dark");
  return <Panel />;
}

function Panel() {
  const theme = useContext(ThemeCtx);
  return <div class={`panel panel-${theme}`}>Theme: {theme}</div>;
}
```

## Sık yapılan hatalar

- `provide`'ı çocuklar yaratıldıktan sonra çağırmak: çocuklar değeri çoktan aradı ve varsayılanı aldı.
- Düz değer verip tüketicilerin sonradan güncellenmesini beklemek: sinyal ver (`provide(ThemeCtx, $theme)`) ve `()` ile oku.
- Olay işleyicisinden ya da sahipsiz bir `await` sonrasından çağırmak: `runWithOwner` kullan ya da daha önce sağla.
- Bir kardeşte sağlayıp başka kardeşte okumak: bağlam yalnızca ağaçta aşağı akar.
