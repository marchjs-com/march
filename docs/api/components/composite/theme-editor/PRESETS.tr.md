`PRESETS`, yerleşik temaların `ThemeDef` nesneleri olarak listesidir; tema modülündeki `THEMES` ile aynı listedir.
`ThemeEditor` "Start from" düğmelerini bundan çizer; `presetDraft` / `presetCopy` temaları `id` ile burada arar.

## Ne zaman kullanılır

- Yerleşik temaları listelemek (ad ve id'lerle kendi seçicini kurmak): **PRESETS**.
- Bir temayı düzenlenebilir veri olarak almak: **presetDraft(id)** ya da **presetCopy(id)**.
- Uygulamanın temaları için seçici arayüz: `march/ui`'dan `ThemePicker` / `ThemeMenu` (çalışma zamanı temalarını da gösterirler).

## Nasıl çalışır

Salt okunur bir dizidir. Bugün on altı tema taşır: `hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`, `contrast`,
`aurora`, `noir-gold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy` ve `studio`. Her birinin `id`'si,
görünen `name`'i, `description`'ı, açık ve koyu renkleri, yazı tipleri ve yarıçapı vardır. Dizi kendi modülündedir
(`starts.ts`); böylece editör hazır tema tanımlarını yalnız bir şey hazır tema sunduğunda ya da açtığında yükler.

## Tür

`readonly ThemeDef[]`.

## Örnek

```ts
import { PRESETS, presetCopy } from "march/components/composite/theme-editor";

for (const p of PRESETS) console.log(`${p.id}: ${p.name} (${p.description ?? ""})`);

const names = PRESETS.map((p) => p.name); // "HADİ", "Classic Cream", "Night Blue", …
const mine = presetCopy(PRESETS[2]!.id); // an editable copy of the third one
console.log(names.length, mine.id);
```

## Sık yapılan hatalar

- Bir girdiyi değiştirmek: tanımlar paylaşılır ve dondurulmuştur; `presetCopy` ile kopyala.
- Sayıyı ya da sırayı koda gömmek: yeni yerleşik temalar eklenebilir; `id` ile ara.
