`idle()` boşta yöneticisini döndürür: "kişi bir şey yapmayı bıraktı mı?" sorusunu yanıtlar. Fare ya da parmak hareketi,
tuş basışı, kaydırma ve odak değişimi etkinlik sayılır; bunlardan hiçbiri olmadan belli bir süre geçince (varsayılan bir
dakika) `idle()` `true` olur, sonraki etkinlikte `false`'a döner. Oturum yöneticisi otomatik çıkış uyarıları için bunun
üzerine kurulur; siz de videoyu duraklatmak, yoklamayı durdurmak ya da "hâlâ orada mısınız?" göstermek için
kullanabilirsiniz.

## Ne zaman kullanılır

- Kimse bakmazken pahalı ya da gürültülü işi durdurmak: yoklama, animasyon, canlı güncelleme.
- Kullanıcı dönünce bir şey yapmak: `onActive` içinde eskimiş veriyi tazelemek.
- Hareketsizlikte çıkış için: zaten bunu kullanan oturum yöneticisini (`session()`) kullanın.
- Sekme gizli ya da arka plandaysa: bunu `viewport().visible()` ve `appWindow().visible()` söyler; boşta durumu girdiyle
  ilgilidir.

## Nasıl çalışır

İlk kullanımda `document` üzerine, yapılandırılmış `events` için (varsayılan `pointerdown`, `pointermove`, `keydown`,
`wheel`, `touchstart`, `scroll`, `focusin`) pasif, yakalayan dinleyiciler ekler ve bir zamanlayıcı kurar. İşlenen her
etkinlik zamanı kaydeder (en çok `throttle` başına bir kez, varsayılan 250 ms) ve zamanlayıcıyı yeniden kurar. Zamanlayıcı
dolunca `idle()` `true` olur, `idle:idle` olayı ve `onIdle` geri çağrıları çalışır; sonraki etkinlik onu `false` yapar ve
kişinin ne kadar uzakta kaldığıyla `onActive`'i çalıştırır. Gizli bir sekmenin yeniden görünmesi etkinlik sayılır;
`hiddenIsIdle: true` gizli sekmeyi hemen boşta yapar.

Durum reaktiftir: bağlamalarda ya da etkilerde `idle()` ve `lastActive()` okuyun. `remaining()` reaktif değildir; şu an
boşta olmaya kalan süredir.

## Metotlar

- `idle()` — `timeout` ms etkinliksiz geçince `true`. `lastActive()` — son etkinliğin zamanı.
- `onIdle(fn)`, `onActive(fn(idleForMs))`, `onActivity(fn)` — abone olur; her biri abonelikten çıkış fonksiyonu döndürür.
  Bunları kendiniz kaldırın (bir bileşene bağlı değildirler).
- `reset()` — şimdi etkinlik say. `pause()` / `resume()` — video ya da uzun bir yükleme için zamanlayıcıyı durdurur; bu
  sırada `idle()` `false` kalır. `paused()`, `remaining()`.

Seçenekler (`configureIdle`): `timeout` (60 000), `events`, `throttle` (250), `hiddenIsIdle` (false).

## Örnek

```tsx
import { idle, configureIdle } from "march/managers";
import { Dialog, Button } from "march/ui";

configureIdle({ timeout: 5 * 60_000 }); // five minutes

export function AwayGuard() {
  const away = () => idle().idle(); // reactive

  return (
    <Dialog open={away} title="Still there?">
      <Button on:click={() => idle().reset()}>Yes, I am here</Button>
    </Dialog>
  );
}

// outside components: stop the unsubscribe when you are done
const off = idle().onIdle(() => pauseVideo());
```

## Sık yapılan hatalar

- Bir bileşende `onIdle`'a abone olup dönen fonksiyonu hiç çağırmamak: geri çağrı bileşenden uzun yaşar.
- Video oynarken `idle()`'ın `true` olmasını beklemek: oynatmak etkinlik sayılmaz, önce `pause()` edin.
- Boşta durumunu güvenlik özelliği sanmak. Yalnızca bu sekmenin girdisini gözlemler.
