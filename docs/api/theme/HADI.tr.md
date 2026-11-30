`HADI`, HADİ Sosyal markasının resmî renklerini taşıyan salt okunur bir nesnedir. `hadi` ve `studio` temalarının kurulduğu tek kaynaktır; kendi parçalarını markayla uyumlu yapmak için de kullanabilirsin.

## Ne zaman kullanılır

- Tam marka değerlerini kullanması gereken HADİ markalı bir tema ya da illüstrasyon yaparken.
- Betikte bir marka rengini okumak (grafik serisi, üretilen görsel). Stillerde tema değişkenlerini (`--m-brand-orange`, `m:color="brand-blue"`) tercih et: etkin temayı ve koyu kipi izlerler; `HADI` değerleri sabit onaltılık metinlerdir.

## Nasıl çalışır

Nesne onaltılık metinler tutar:

- dört marka rengi ve HADİ adları: `orange` `#F2801F` (Heyecan), `blue` `#1D9AD6` (Aktivite), `green` `#78BE3A` (Dostluk), `purple` `#A3338C` (İletişim);
- iki ek vurgu: `pink` `#D33C73` ve `gold` `#D9A93A`; bir de `error` `#D24444`;
- açık nötrler: `ink`, `ink2`, `ink3` (lacivert yazı, güçlüden yumuşağa), `mist` (sayfa) ve `line` (çerçeve);
- gece takımı: `night`, `nightCard`, `nightLine`, `nightText`, `nightMuted`.

`as const` tanımlıdır; her değer bir sabit tiptir. Marka renkleri saftır: yazı olarak beyaz üzerinde genellikle 4,5:1'i tutturmazlar; yazı için kullanmadan önce `ensureContrast` ile koyulaştır.

## Örnek

```ts
import { HADI, defineTheme, ensureContrast } from "march/theme";

// Orange text that is readable on white.
const orangeText = ensureContrast(HADI.orange, "#FFFFFF");

// The four-colour ribbon, in the official order.
const ribbon = `linear-gradient(135deg, ${HADI.orange}, ${HADI.blue}, ${HADI.green}, ${HADI.purple})`;
```

## Sık yapılan hatalar

- Beyaz üzerinde küçük yazı için `HADI.orange` kullanmak: karşıtlık 4,5:1'in altındadır. `ensureContrast` ya da temanın `--m-primary-text`'ini kullan.
- Nesneyi değiştirmek: salt okunurdur (ve yerleşik temalarca paylaşılır).
- Onu `hadi` temasıyla karıştırmak: `HADI` paletidir, `hadi` bitmiş `ThemeDef`'tir.
