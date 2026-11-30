`closeAll()` açık bütün pencereleri ve çekmeceleri en üsttekinden başlayarak bir kerede kapatır. Pencerelerin ait
olduğu bağlam ortadan kalktığında kullanılır: kullanıcı çıkış yapar, oturum süresi dolar, yönlendirici uygulamanın
başka bir bölümüne geçer ya da bir test, durumlar arasında temiz bir sayfa ister.

## Nasıl çalışır

Her pencere çerçevesi (`<Dialog>`, `<Drawer>`, `openDialog()`, `openDrawer()`, `confirm()`, `prompt()`, `askReason()`)
açık kaldığı sürece kendini ortak tek bir yığına kaydeder. `closeAll()` bu yığının bir kopyasını üstten aşağı gezer ve
her kayda, kullanıcı vazgeçmiş gibi kapanmasını söyler:

- Komutla açılan bir pencere sözünü vazgeçme değeriyle çözer: `confirm()` → `false`, `prompt()` ve `askReason()` →
  `null`, `openDialog()` → `dismissValue` (varsayılan `undefined`).
- Bildirimsel bir `<Dialog>` ya da `<Drawer>` için `onClose` çağrılır. Yalnızca senin `onClose`'un `open` sinyalini
  `false` yaparsa kapanır; `onClose`'u olmayan açık kalır.

`dismissable: false`'u dikkate almaz: kullanıcının kapatamadığı bir pencereden de kapanması istenir. Açılır
pencereler, menüler ve bildirimler bu yığında değildir, dokunulmaz (bildirimler için `toast.clear()`).

## Dönüş değeri

Yok (`void`). Komutla açılan pencerelerin sözleri pencereler kapandıkça çözülür; onları açıldıkları yerde `await` et.

## Örnek

```tsx
import { closeAll, toast, Button } from "march/ui";

function SignOutButton(props: { signOut: () => Promise<void> }) {
  const onSignOut = async () => {
    // pending confirm() / prompt() calls resolve false / null, so their callers stop
    closeAll();
    toast.clear();
    await props.signOut();
  };
  return <Button variant="ghost" on:click={onSignOut}>Sign out</Button>;
}
```

## Sık yapılan hatalar

- `onClose`'u olmayan bir `<Dialog>`'u kapatmasını beklemek: bileşen senin `open` sinyalini kendisi değiştiremez.
- Yalnızca şimdiki pencereyi kapatmak için çağırmak: hepsini kapatır. Onun yerine o pencerenin kendi `close`'unu çağır
  (ya da `open` sinyalini değiştir).
