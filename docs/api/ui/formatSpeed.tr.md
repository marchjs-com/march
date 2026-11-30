`formatSpeed(kbps)`, saniyedeki kilobit cinsinden bir bant genişliğini NetworkThrottle panelinin gösterge ve kaydırıcıların
yanında gösterdiği kısa metne çevirir: `"400 kb/s"`, `"1.4 Mb/s"`, `"30 Mb/s"` ya da "sınır yok" için `"∞"`. Bir
`NetProfile`'ın `down` ya da `up` değerini kendin gösterirken aynı biçimi istediğinde kullan.

## Parametreler

- `kbps` — kbit/s cinsinden bir sayı (`NetProfile.down` ve `.up` birimi) ya da `null` / `undefined`.

## Dönüş değeri

Bir dize:

| Girdi | Sonuç |
|---|---|
| `null`, `undefined`, `0` ya da negatif | `"∞"` (sınır yok) |
| 1000'in altı | yuvarlanmış, `kb/s`: `450` → `"450 kb/s"` |
| 1000 – 9999 | bir ondalıklı megabit: `1440` → `"1.4 Mb/s"` |
| 10 000 ve üstü | ondalıksız megabit: `30000` → `"30 Mb/s"` |

Birimlerin bayt değil bit olduğuna dikkat et (`kb/s`, `Mb/s`); ağ hızları böyle söylenir. Metin çevrilmez.

## Örnek

```tsx
import { getThrottle, formatSpeed } from "march/ui";

function Speeds() {
  const net = getThrottle();
  // "↓ 400 kb/s  ↑ 400 kb/s" on Slow 3G, "↓ ∞  ↑ ∞" with no limit
  return <small>↓ {formatSpeed(net.down)} ↑ {formatSpeed(net.up)}</small>;
}
```

## Sık yapılan hatalar

- Saniyedeki bayt ya da megabit vermek: işlev saniyedeki kilobit bekler.
- Binlik ayracı ya da yerel biçim beklemek: çıktı sadedir ve ondalık için her zaman nokta kullanır.
