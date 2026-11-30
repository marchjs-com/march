`onManager(pattern, fn, opts?)`, yönetici olaylarını konuya göre dinler. Konu `"<manager>:<type>"` biçimindedir:
`"idle:idle"`, `"session:expire"`, `"permission:change"`. Bir yöneticiye referans tutmadan onun yaptıklarına tepki vermenin
olağan yoludur: oturum bitmek üzereyken bildirim göstermek ya da engellenen hız sınırı çağrılarını saymak gibi.

## Ne zaman kullanılır

- Birkaç olay lazım, belki birden çok yöneticiden: `onManager("session:*", fn)`.
- Her şey lazım: `onManager("*", fn)` (geliştirici araçları, denetim). `managerChannel.on(fn)` süzgeçsiz aynı şeydir.
- Tek yönetici, desen gerekmiyor: `managerChannelOf("session").on(fn)`.

## Parametreler

- `pattern`: tam konu (`"session:warn"`), `*` ile biten önek (`"session:*"`, ya da `p` ile başlayan her konu için `"p*"`),
  ya da hepsi için `"*"`. Başka joker sözdizimi yoktur.
- `fn(m)`: bir `ManagerMessage` alır (`manager`, `type`, `detail`, `topic`, `at`).
- `opts.replay`: `true` ise abone olmadan önce üretilmiş, eşleşen son 50 mesaj da iletilir. Varsayılan `false`: tekrar
  oynatılan mesajlar atlanır.

## Dönüş değeri

Dinleyiciyi kaldıran `off()`. `onManager`'ı bir bileşen ya da etki içinde çağırırsan dinleyici sahibi kapanınca da
kaldırılır; bu yüzden `off`'u kendin çağırman nadiren gerekir.

## Örnek

```tsx
import { onManager } from "march/managers";
import { toast } from "march/ui";

export function SessionWatcher() {
  // Warn the user when the session will end soon; removed with this component.
  onManager("session:warn", (m) => {
    const { remaining } = m.detail as { remaining: number };
    toast(`You will be signed out in ${Math.round(remaining / 1000)} s`);
  });
  return null;
}
```

## Sık yapılan hatalar

- `"session*"` yazıp yalnızca `session:` beklemek: `sessionX` adlı bir yöneticiyi de eşler. `"session:*"` kullan.
- Geç açılan bir panelde `replay: true` vermeyip başlangıç olaylarının neden eksik olduğunu merak etmek.
- `detail`'i dönüştürmeden okumak: tipi `unknown`'dır; her yönetici kendi yükünü belgeler.
