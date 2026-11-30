`NET_PRESETS`, `<NetworkThrottle />`'ın çip olarak gösterdiği hazır ağ listesidir: tarayıcıların geliştirici araçlarının
sunduğu kümenin aynısı. Her girdi bir `NetPreset`'tir: `{ id, label, profile }`; `profile` doğrudan `setThrottle()`'a
verebileceğin bir `NetProfile`'dır.

## İçinde ne var

| `id` | Down | Up | Gecikme |
|---|---|---|---|
| `none` | sınır yok | sınır yok | 0 |
| `wifi` | 30 000 kbit/s | 15 000 kbit/s | 2 ms |
| `4g` | 9 000 kbit/s | 1 500 kbit/s | 60 ms |
| `fast3g` | 1 440 kbit/s | 675 kbit/s | 563 ms |
| `slow3g` | 400 kbit/s | 400 kbit/s | 2000 ms |
| `offline` | her istek başarısız | | |

Dizi salt okunur tiptedir ve sırası şöyledir: sınırsız, Wi-Fi, 4G, hızlı 3G, yavaş 3G, çevrimdışı.

## Ne zaman kullanılır

- Aynı seçeneklerle kendi "ağ" menünü kurmak için (`NET_PRESETS.map(...)`, sonra `setThrottle(p.profile)`).
- `<NetworkThrottle presets={…} />`'a kırpılmış ya da genişletilmiş bir liste vermek için:
  `NET_PRESETS.filter((p) => p.id !== "wifi")` ya da
  `[...NET_PRESETS, { id: "edge", label: "EDGE", profile: { down: 240, up: 200, latency: 840 } }]`.
- Testlerde: `setThrottle(NET_PRESETS.find((p) => p.id === "slow3g")!.profile)`.

## Örnek

```tsx
import { NetworkThrottle, NET_PRESETS, setThrottle } from "march/ui";

const mobile = NET_PRESETS.filter((p) => ["4g", "fast3g", "slow3g", "offline"].includes(p.id));

function Tools() {
  return <div>
    {/* The panel with only mobile networks */}
    <NetworkThrottle presets={mobile} />
    {/* Or drive it yourself */}
    <button on:click={() => setThrottle(mobile[0]!.profile)}>Try 4G</button>
  </div>;
}
```

## Sık yapılan hatalar

- `label`'ın kendiliğinden çevrileceğini sanmak: etiketler İngilizce kaynak metindir ("No limit", "Fast 3G", "Slow 3G",
  "Offline"); panel ve `throttleLabel()` bunları çevrilmiş gösterir. Kendi listendeki `label` yazdığın gibi gösterilir; oraya
  çevrilmiş metin ver.
- Bir girdiyi yerinde değiştirmek: liste her panel tarafından paylaşılır. Bunun yerine yeni bir dizi kur.
