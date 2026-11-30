`closeModal()` modal rotayı kapatır: `navigate(to, { modal: true })` ya da `<Link modal>` ile açılan ve geçerli sayfanın
üstünde `<Outlet name="modal" />` içinde gösterilen sayfa.

## Ne zaman kullanılır

Modal sayfanın (ya da etrafındaki diyalog sarmalayıcısının) içinde Kapat / Bitti düğmesi için, ya da bir iş bitince
(fotoğraf silindi) katmanın kaybolması gerektiğinde. Modal outlet'in sayfaya ve `<Outlet name="modal">`'ın `children`
sarmalayıcısına verdiği `close` fonksiyonu aynı işi yapar; elindeyse onu kullan. Adlandırılmış bir outlet'i (modal
olmayan) kapatmak için `openOutlet(name, null)`.

## Nasıl çalışır

Modal rota, hangi sayfanın üstünde açıldığını hatırlayan (geçmiş durumunda `mModal` ve `mBg`) normal bir geçmiş
kaydıdır. `closeModal()` bu durumu okur:

- modal itilmişse (olağan durum): `back()` çağırır; adres arkadaki sayfaya, kaydırmasıyla birlikte döner;
- modal adresine doğrudan girilmiş ya da yenilenmişse: uygulamada geri gidilecek bir şey yoktur; kaydı değiştirerek
  arkasındaki sayfaya gider;
- geçerli kayıt modal değilse: hiçbir şey olmaz.

## Örnek

```tsx
import { closeModal } from "march/router";
import { Button } from "march/ui";

// a page shown as a modal when opened with <Link modal> or navigate(path, { modal: true })
export default function Photo(props: { params: { id: string } }) {
  return <section>
    <img src={`/photos/${props.params.id}.jpg`} alt="" />
    <Button on:click={closeModal}>Done</Button>
  </section>;
}
```

## Sık yapılan hatalar

- Modal olmayan sayfada çağırmak: hiçbir şey yapmaz.
- Modalı kapatmak için `navigate("/")` kullanmak: geçmişe kayıt ekler, Geri modalı yeniden açar. `closeModal()` kullan.
