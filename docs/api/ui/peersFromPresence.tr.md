`peersFromPresence(manager)`, bir PresenceManager'ın eşlerini `PresenceStack`'in çizdiği kişilere dönüştürür. Bir
presence eşinin bir `id`'si, bir `state`'i (`"active"`, `"idle"`, `"away"` ya da `"offline"`) ve serbest bir `meta`
nesnesi vardır; bu yardımcı ondan `meta.name`, `meta.src`, `meta.typing`, `meta.activity` ve `meta.color`'ı okur ve
düz `{ id, name, state, src, typing, activity, color }` nesneleri döndürür.

## Ne zaman kullanılır

- PresenceManager kullanıyorsun ve eşlerini `PresenceStack`'e `peers` olarak vermeden önce kendin göstermek ya da
  süzmek istiyorsun (yalnız düzenleyenler, yalnız bu sayfadakiler).
- Yöneticinin tanıdığı herkesi göstermek istiyorsan: yöneticinin kendisini `presence` olarak ver; yığın bu yardımcıyı
  senin yerine çağırır.

## Nasıl çalışır

`manager.peers()`'i bir kez çağırır ve her eşi eşler. Eksik bir `meta.name` id'ye döner, eksik bir `activity`
`null` olur, `typing` bir boolean'a çevrilir. `peers()`'i okuduğu için bir computed ya da effect içinde çağırmak, o
hesabın yöneticiyi izlemesini sağlar.

## Parametreler

- `manager` — `{ id, state, meta? }[]` döndüren bir `peers()` yöntemi olan herhangi bir şey (bir PresenceManager).

## Dönüş değeri

Yöneticinin sırasında bir `PresencePeer` nesneleri dizisi.

## Örnek

```tsx
import { PresenceStack, peersFromPresence } from "march/ui";
import { presence } from "march/managers/presence";

const editors = () => peersFromPresence(presence()).filter((p) => p.activity === "editing");
<PresenceStack peers={editors} max={3} />;
```

## Sık yapılan hatalar

- Adı `meta.name` dışında bir yere koymak: yığın o zaman id'leri gösterir. Kendi meta'nda `{ name, src }` yayımla.
- Onu bir hesabın dışında bir kez çağırmak: bir anlık görüntü alırsın; yığın değişiklikleri izlesin diye bir işleve
  sar.
