`LUFS_FLOOR`, -70 sayısıdır: March'ın bildirdiği en sessiz ses yüksekliği, LUFS cinsinden. ITU-R BS.1770'in "mutlak
geçidi"dir (daha sessiz her şey sessizlik sayılır ve ortalamada yok sayılır) ve duyulacak bir şey olmadığında her
`loudness()` sinyalinin gösterdiği değerdir. -70'i kendin yazmak yerine karşılaştırma ya da sınırlama için bunu kullan.

## Ne zaman kullanılır

- "Sessiz mi?" sınaması: `lu.momentary() <= LUFS_FLOOR`.
- Bir ses yüksekliği ölçeği ya da grafiği çiziyorsan ve alt ucuna ihtiyacın varsa: her okuma en aşağıda -70 değerine iner.
- `lufs()` üzerine kendi geçitlemeni kuruyorsan; bu değerde ve altındaki bloklar sayılmamalı.

## Nasıl çalışır

Düz bir sabittir (`-70`), sinyal değildir. `lufs(power)` bunun altına inmez; `loudness().momentary`, `shortTerm` ve
`integrated` bununla başlar ve sessizlikte buna döner; `integrated()` bunu aşmayan blokları yok sayar. Değerler burada
sınırlandığı için bu işlevlerden hiç `-Infinity` ya da `NaN` görmezsin.

## Örnek

```ts
import { audioSource, loudness, LUFS_FLOOR } from "march/audio";

const lu = loudness(audioSource("demo"));

// map -70..0 LUFS onto a 0..100 % bar
const percent = () => Math.max(0, Math.min(100, (1 - lu.momentary() / LUFS_FLOOR) * 100));
// is anything playing?
const silent = () => lu.momentary() <= LUFS_FLOOR;
```

## Sık yapılan hatalar

- Kendi matematiğinle hesapladığın değer için `=== LUFS_FLOOR` sınamak: yalnızca `lufs()` ve `loudness()` değerleri buna
  sınırlanır; güvenli olmak için `<=` kullan.
- Bunu mikrofonun gerçek gürültü tabanı sanmak: bir ölçüm kuralıdır, gerçek odalar daha gürültülüdür.
