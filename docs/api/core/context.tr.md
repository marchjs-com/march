`context(defaultValue?)` bir bağlam (context) oluşturur: bir değeri bileşen ağacında her bileşenin prop'larından geçirmeden
aşağıya taşıyan bir kanal. Yukarıdaki bir bileşen değeri *sağlar*; altındaki her bileşen en yakın olanı *okur*. Tema,
oturumdaki kullanıcı, yönlendirici ya da store'u tüm bir alt ağaçla paylaşmak için kullanılır.

## Çözdüğü sorun

Bir değeri prop olarak geçirmek, onu umursamayan beş bileşenden geçirmeniz gerekene kadar işe yarar. Her biri onu kabul
edip iletmek zorundadır ("prop drilling"). Context aradakileri atlar: değer sahibi (onu sağlayan bileşen) üzerinde saklanır
ve okuyan, bulana kadar sahip zincirinde yukarı çıkar.

## Ne zaman kullanılır

- Birçok torunun ihtiyaç duyduğu, az sayıda atanın ürettiği şey: tema, dil, geçerli kullanıcı, store, yönlendirici:
  **context**.
- Bir iki seviye: düz prop daha açıktır.
- Ağaçtaki bir yere bağlı olmayan global durum: modül düzeyinde bir `signal` daha basittir.

## Nasıl çalışır

`context(defaultValue)`, benzersiz bir `id`, `defaultValue` ve bir `Provider` bileşeni içeren `Ctx` nesnesi döndürür.
Sağlamanın iki, okumanın bir yolu vardır:

- **JSX:** `<Ctx.Provider value={x}>children</Ctx.Provider>` içerideki her şey için `x` sağlar. `children` parametresiz bir
  fonksiyonsa orada çağrılır; böylece alt öğeler değer sağlandıktan sonra oluşturulur.
- **Kod:** `provide(Ctx, x)`, `x`'i geçerli sahibe (bileşen gövdesi, `createRoot`, etki) yazar. Yalnızca çağrıdan sonra, o
  sahibin altında oluşturulanları etkiler. Sahip yokken geliştirmede hata fırlatır.
- **Okuma:** `useContext(Ctx)`, geçerli sahipten başlayıp ebeveynlerine doğru yürür ve `Ctx` için sağlanan ilk değeri,
  yoksa `defaultValue`'yu döndürür.

Bileşenin gövdesinde okuyun; sonradan çalışan bir geri çağrıda değil: `useContext` bileşen çalışırken etkin olan sahibe
ihtiyaç duyar. Değere sonra (olay işleyici, zamanlayıcı) ihtiyacınız varsa en üstte okuyup bir değişkende tutun.

Değerin kendisi reaktif değildir. Canlı olması için bir sinyal (ya da sinyal içeren nesne) sağlayın ve gerektiği yerde
okuyun.

## Parametreler

- `defaultValue` — üstte hiçbir şey sağlanmadığında `useContext`'in döndürdüğü değer. Sağlayıcı eksikliği bir hata
  sayılıyorsa vermeyin (o zaman `undefined` alırsınız).

## Dönüş değeri

`Provider`, `id` ve `defaultValue` içeren bir `Context<T>`.

## Örnek

```tsx
import { context, useContext, signal } from "march";

// A theme that is a signal, so consumers update when it changes
const ThemeContext = context(signal<"light" | "dark">("light"));

export function App() {
  const theme = signal<"light" | "dark">("dark");
  return (
    <ThemeContext.Provider value={theme}>
      <Page />
    </ThemeContext.Provider>
  );
}

function Page() {
  const theme = useContext(ThemeContext); // the nearest provider's signal
  return <main class={`page-${theme()}`}>Hello</main>;
}
```

## Sık yapılan hatalar

- `useContext`'i olay işleyicisinde ya da `await`'ten sonra çağırmak: o anda sahip yoktur. Bileşen çalışırken okuyun.
- Düz değer sağlayıp sonradan değiştirdiğinizde okuyanların güncellenmesini beklemek: sinyal sağlayın.
- Context'i bileşenin içinde oluşturmak: modül düzeyinde bir kez oluşturun; böylece sağlayıcılar ve okuyanlar aynı `id`'yi
  paylaşır.
