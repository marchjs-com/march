`MOTION_DEFAULTS`, animasyon motorunun fabrika ayarlarını tutan nesnedir: kullanıcı ya da kodun hiçbir şeyi değiştirmeden
önce `motion.config()`'in başladığı değerler ve `motion.reset()`'in döndüğü değerler. "Burada normal olan nedir" için salt
okunur bir başvurudur; varsayılanı gösteren ayar ekranları, testler ve tek bir alanı geri yüklemek için kullanışlıdır.

## Ne zaman kullanılır

- Ayar arayüzünde bir varsayılanı göstermek ya da geri yüklemek (`value={MOTION_DEFAULTS.duration}`): **MOTION_DEFAULTS**.
- Şu an geçerli ayarları okumak: bu değil, `motion.config()` (geçerli).
- Bir ayarı değiştirmek: `motion.config({ ... })`; bu nesneyi düzenleyerek asla.
- Her şeyi geri yüklemek: `motion.reset()`.

## Nasıl çalışır

`MotionSettings` tipinde, `motion.config()`'in döndürdüğü biçimde bir nesnedir:

| Anahtar | Varsayılan | Anlamı |
|---|---|---|
| `speed` | `1` | genel hız çarpanı (1 = normal, 0.5 = yarı) |
| `reduce` | `"system"` | işletim sisteminin `prefers-reduced-motion` tercihini izle; `"reduce"` ya da `"full"` geçersiz kılar |
| `duration` | `240` | süre vermeyen animasyonlar için ms cinsinden varsayılan süre |
| `easing` | `"out"` | varsayılan yumuşatma |
| `slowMo` | `1` | hata ayıklama yavaşlatma çarpanı (0.1 = on kat yavaş) |
| `character` | `"default"` | hareket karakteri: `"default"`, `"calm"`, `"lively"` ya da kendinki |

Başlangıçta motor, varsa kayıtlı bir kaydı (`localStorage`, `m-motion` anahtarı) okur ve bu varsayılanlara göre temizler; eksik
ya da geçersiz her alan buradaki değere döner ve `motion.reset()` bunlara geri döner. Geçerli ayarlar ayrı bir kopyadır;
yani geçerli ayarları değiştirmek bu nesneye dokunmaz. Dondurulmuştur
(`Object.freeze`): bir alana yazmak katı kodda (her modül) hata fırlatır, başka yerde hiçbir şey yapmaz; böylece bir
sıfırlama ya da geçersiz kayıtlı bir değer her zaman bu değerlere döner.

## Dönüş değeri

Bir `MotionSettings` nesnesi.

## Örnek

```ts
import { MOTION_DEFAULTS, motion } from "march/motion";

// reset only the speed, keep everything else the user chose
motion.config({ speed: MOTION_DEFAULTS.speed });

// show "(default 240 ms)" next to a duration control
const hint = `default ${MOTION_DEFAULTS.duration} ms`;

// has the user changed anything from the factory feel?
const changed = Object.entries(MOTION_DEFAULTS).some(([k, v]) => (motion.config() as Record<string, unknown>)[k] !== v);
```

## Sık yapılan hatalar

- "Varsayılanları değiştirmek" için alanlarına atama yapmak: nesne dondurulmuştur, `TypeError` fırlatır. `motion.config`
  kullan.
- Geçerli süreyi öğrenmek için okumak: fabrika değeridir; kullanıcının kayıtlı seçimi `motion.config()`'te yaşar.
