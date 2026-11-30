`OverlayScopeContext`, bir **OverlayScope**'un içindeki bileşenlere nerede olduğunu bildirdiği March bağlamıdır
(context). Değeri kapsamın kutu elementi, hiçbir kapsamın içinde değilken `null`'dır. Her OverlayScope onu sağlar; bu
yüzden bir önizlemenin, cihaz çerçevesinin ya da demonun içinde çizilen bir bileşen, içinde yaşadığı kutuyu
`useContext(OverlayScopeContext)` ile okuyabilir.

## Ne zaman kullanılır

- Genelde hiçbir zaman doğrudan: `openDialog`, `openDrawer`, `<Portal layer>` ve **overlayScopeFor()** onu zaten okur;
  katmanlar doğru kutuya kendiliğinden düşer.
- Kapsama bileşen çalıştıktan sonra (bir zamanlayıcıda, bir istekten sonra) ihtiyaç duyuyorsan, onu bir katmanın
  `target`'ı olarak vermek ya da kendi çizdiğin bir şeyi yerleştirmek için kutuyu ölçmek (`getBoundingClientRect()`)
  istiyorsan kendi bileşeninde oku.
- Sahte bir kapsam için kendin `provide` etme: kutunun sabit katmanları içinde tutmasını sağlayan CSS OverlayScope
  bileşeninden gelir. Bunun yerine bir OverlayScope çiz.

## Nasıl çalışır

`context<HTMLElement | null>(null)` ile oluşturulmuştur. March'ta bağlamlar sahiplik ağacını izler: `useContext` bir
bileşen kurulurken (ya da o sahiple çalıştırılan kodda) çalışmalıdır ve yukarıdaki en yakın OverlayScope'un sağladığı
değeri döndürür. İç içe kapsamlar çalışır: en içteki kazanır. Değer belli bir bileşen için hiç değişmez; bu yüzden
sinyal değil, düz bir okumadır.

## Örnek

```tsx
import { OverlayScopeContext, openDialog, Button } from "march/ui";
import { useContext } from "march";

function SaveLater(props: { save: () => Promise<void> }) {
  // read while the component is set up; the callback below runs much later, outside any component
  const scope = useContext(OverlayScopeContext);
  const run = async () => {
    await props.save();
    void openDialog(() => <p>Saved.</p>, { title: "Done", target: scope ?? "page" });
  };
  return <Button on:click={run}>Save</Button>;
}
```

## Sık yapılan hatalar

- `useContext(OverlayScopeContext)`'i bir olay işleyicisinde ya da bir `await`'ten sonra çağırmak: o zaman sahip
  gitmiştir ve `null` alırsın. Bileşenin başında oku ve değeri sakla.
- `null`'ı hata saymak: yalnızca "sayfa" demektir; hedef olarak `"page"` ver ya da hiçbir şey verme.
