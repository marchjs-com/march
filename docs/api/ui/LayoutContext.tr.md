`LayoutContext`, bir `Layout`'un API'sini (`LayoutApi`) içinde çizilen her şeye ilettiği bağlam (context) nesnesidir.
Varsayılan değeri `null`'dır; hiçbir Layout'un içinde olmayan bir bileşen bunu görür. Her Layout çizilirken kendi
API'sini sağlar; bu yüzden en yakını kazanır: başka bir Layout'un içindeki Layout (gömülü bir demo, önizleme paneli)
alt öğelerine kendi bölgelerini ve köşelerini verir.

## Ne zaman kullanılır

Uygulama kodunda onu **`useLayout()`** ile oku: aynı aramadır, daha kısa adla ve doğru dönüş türüyle.
`LayoutContext`'i doğrudan yalnızca bağlam nesnesinin kendisi gerektiğinde kullan:

- Bir alt ağacı çevredeki düzenden saklamak için; örneğin uygulamanın köşelerine düğme eklememesi gereken bir kum
  havuzu: onu `<LayoutContext.Provider value={null}>` altında çiz.
- Bir testte ya da hikâyede alt ağaca sahte bir düzen vermek için: `LayoutApi`'yi uygulayan bir nesne sağla.

## Nasıl çalışır

Düz bir March `context<LayoutApi | null>(null)`'ıdır. `Layout` kurulurken `provide(LayoutContext, api)` çağırır;
`useContext(LayoutContext)` geçerli bileşenden sahip ağacında yukarı yürür. Bu yürüyüş yalnızca bileşen kurulurken
çalışır (olay işleyicisinde ya da `await`'ten sonra değil); `useLayout()` ile aynı kural.

## Örnek

```tsx
import { LayoutContext, useLayout } from "march/ui";
import { Playground } from "./playground";

// A sandbox: the components inside see no Layout, so Page and useLayout() do not touch the app's frame.
function Sandbox(props: { children?: unknown }) {
  return <LayoutContext.Provider value={null}>{props.children}</LayoutContext.Provider>;
}

function Inside() {
  const layout = useLayout(); // null under the Sandbox
  return <p>{layout ? "in a layout" : "standalone"}</p>;
}

export const Demo = () => <Sandbox><Inside /><Playground /></Sandbox>;
```

## Sık yapılan hatalar

- Bağlamı bir işleyicide okumak: orada geçerli sahip yoktur, `null` alırsın. Kurulum sırasında oku.
- `<LayoutContext.Provider value={null}>` altındaki bir `Page`'in dıştaki düzeni kullanacağını sanmak: düzen yoksa
  kendi varsayılan `Layout`'unu getirir.
