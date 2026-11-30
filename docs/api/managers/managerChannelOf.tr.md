`managerChannelOf(name)`, tek bir yöneticinin yayın yaptığı kanalı döndürür: `"managers.<name>"`. Buradaki mesaj yalnızca
`{ type, detail }`'dir (yönetici adı ve konu yok, çünkü kanal zaten hangi yönetici olduğunu söyler). Kanal ilk
istendiğinde oluşturulur, sonraki çağrılarda aynı nesne döner; yani her yerden çağırabilirsin.

## Ne zaman kullanılır

- Tek bir yöneticiyi izliyor ve konu süzgeci olmadan olaylarını istiyorsan: `managerChannelOf("session")`.
- Tek bir yönetici için kanalın tipli API'sine (`on`, `once`, `last`) ihtiyacın varsa.
- Bütün yöneticileri görmek için `managerChannel`, desenle eşleştirmek (`"session:*"`) için `onManager` kullan.

## Nasıl çalışır

Her `emit(manager, type, detail)` aynı zamanda `managerChannelOf(manager)` kanalına `{ type }` gönderir (detay varsa
`{ type, detail }`). `managerChannel`'ın aksine bu yönetici başına kanal tekrar oynatma tamponu tutmaz; dinleyici yalnızca
abone olduktan sonra gönderilenleri görür. Henüz hiçbir yöneticinin kullanmadığı bir ad istemek zararsızdır: boş bir kanal
alırsın, böyle bir yönetici bir gün başlarsa olaylar oraya düşer.

## Parametreler ve dönüş değeri

- `name`: yöneticinin `manager.name` alanındaki adı (`"session"`, `"undo"`, `"rate"`, `"shortcut-hint"`, ...).
- `Channel<ManagerChannelMessage>` döndürür; `on(fn)` `off` döndürür.

## Örnek

```ts
import { managerChannelOf } from "march/managers";

// React to the signed-in session ending, in this tab or another one.
managerChannelOf("session").on((m) => {
  if (m.type === "expire" || m.type === "end") location.assign("/login");
});
```

## Sık yapılan hatalar

- Konu biçimini (`"session:expire"`) kullanmak: bu kanalda mesajda yalnızca `type` vardır.
- Abone olmadan önceki olayları beklemek: yalnızca `managerChannel` tekrar oynatır.
