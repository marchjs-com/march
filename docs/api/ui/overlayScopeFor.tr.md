`overlayScopeFor(from?)` bir katman açmak üzere olan kod için tek bir soruyu yanıtlar: "Bu bir **OverlayScope**'un içine
mi ait, hangisine?" Kapsamın kutu elementini ya da sayfa için `null` döndürür. `openDialog`, `openDrawer`, `prompt`,
`confirm` ve `<Portal layer>` onu senin yerine çağırır; aynı kurala uyması gereken kendi katmanlarını (özel bir menü,
yüzen bir panel, bir düğmeden yelpaze gibi açılan bir oluştur menüsü) yazanlar için dışa açılmıştır.

## Ne zaman kullanılır

- Bileşenin `openLayer` ile bir şey açıyor ya da yüzen bir elementi kendisi yerleştiriyorsa ve bir önizlemede ya da
  cihaz çerçevesinde kullanıldığında orada kalmalıysa.
- Sıradan pencereler ve çekmeceler için gerekmez: zaten sorarlar.
- Kapsamı zaten biliyorsan (kurulum sırasında **OverlayScopeContext**'i okuduysan) o elementi doğrudan ver.

## Parametreler

- `from` — isteğe bağlı. Katmanın ait olduğu element; genelde onu açan düğme. Çağrının çevresinde bileşen olmayan bir
  olay işleyicisinden ya da geri çağrıdan çağırıyorsan ver.

## Dönüş değeri

Kapsam elementi ya da `null`; şu sırayla bulunur:

1. bir bileşenin kurulumu sırasında çağrıldıysa, çağıran bileşenin çevresindeki OverlayScope
   (**OverlayScopeContext**'ten);
2. değilse ve `from` verildiyse: `from`'un çevresindeki en yakın `.m-overlay-scope` (yoksa `null`);
3. değilse, şu an işlenen olayın hedefinin (`window.event`) çevresindeki kapsam; böylece odak almamış olsa da basılan
   düğme sayılır;
4. değilse, odaktaki elementin çevresindeki kapsam;
5. değilse `null`: sayfa.

## Örnek

```tsx
import { overlayScopeFor, Button } from "march/ui";

function FanMenuButton(props: { open: (host: HTMLElement | null, at: DOMRect) => void }) {
  return <Button on:click={(e: MouseEvent) => {
    const button = e.currentTarget as HTMLElement;
    // inside a DevicePreview this is the phone's screen; on a normal page it is null
    const host = overlayScopeFor(button);
    props.open(host, button.getBoundingClientRect());
  }}>Create</Button>;
}
```

## Sık yapılan hatalar

- Bir zamanlayıcıdan ya da bir `await`'ten sonra `from` olmadan çağırmak: o anda ne olay ne çağıran bileşen vardır,
  odak da başka yerde olabilir; sayfayı alırsın. Elementi ver.
- Bir kapsam bulunduğu halde pencereye göre ölçmek: kapsamın içinde sabit konumlar kutuya göredir. Koordinatlarından
  `host.getBoundingClientRect()`'i çıkar.
