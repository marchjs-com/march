`ICONS`, March'ın yerleşik tüm ikonlarını dışa aktarma adlarıyla (`ICONS.chevronDown`, `ICONS.users`) tutan bir nesnedir.
İkon galerisi, ikon seçici ya da arama kutusu için gereken veridir: her birini tek tek içe aktarmadan bütün ikonları
listeleyip süzebilir ve çizebilirsin. `tools/gen-icon-catalog.js` ile ikon setinden üretilir; yani her zaman
`march/icons`'un dışa aktardıklarıyla aynıdır.

## Ne zaman kullanılır

- Tüm seti gösteren ya da ikonları adla arayan galeri/seçici: **ICONS**.
- March setinden, adı yalnızca çalışma zamanında bilinen bir ikonu bulmak: yine **ICONS**; ya da diğer paketleri de kapsayan
  `march/icons/packs`'ten `icon("name")`.
- Uygulamada bilinen birkaç ikonu göstermek: tek tek içe aktar (`import { users } from "march/icons"`).

## Nasıl çalışır

`ICONS` düz bir `Readonly<Record<string, IconDef>>`'tir. Anahtar camelCase dışa aktarma adıdır (`chevronDown`); içindeki
ikonun kendi `name`'i kebab-case biçimidir (`"chevron-down"`): `data-icon`'un gösterdiği ve `icon="…"` prop'unun ile
`MarchIconName`'in kullandığı budur. Her değer, `<Icon of={…}>`'un ve her `icon` prop'unun çizebildiği bir `IconDef`'tir.

Bedeli boyuttur: `ICONS`'u içe aktarmak her ikonu getirir ve paketleyici hiçbirini atamaz. Bu yüzden kendi alt yolunda
(`march/icons/catalog`) durur; normal `march/icons` içe aktarması küçük ve ağaç sallanabilir kalır. `march/icons/packs`
içindeki March seti de aynı nedenle bu dosyayı ilk kullanımda tembel yükler.

## Örnek

```tsx
import { ICONS } from "march/icons/catalog";
import { Icon } from "march/icons";
import { SearchBox } from "march/ui";
import { For } from "march";

// a searchable icon gallery
function IconGallery() {
  let $query = "";
  const matches = () => Object.entries(ICONS).filter(([key, def]) => def.name.includes($query.trim().toLowerCase()));
  return (
    <div>
      <SearchBox bind:value={$query} placeholder="İkon ara" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(5rem, 1fr))", gap: "1rem" }}>
        <For each={matches()}>
          {(entry) => (
            <figure>
              <Icon of={entry()[1]} size="xl" label={entry()[1].name} />
              <figcaption>{entry()[0]}</figcaption>
            </figure>
          )}
        </For>
      </div>
    </div>
  );
}
```

## Sık yapılan hatalar

- Ana kodda yalnızca iki ikonu okumak için `ICONS`'u içe aktarmak: hepsini gönderirsin. Tek tek içe aktar.
- Anahtarla adı karıştırmak: `ICONS.chevronDown.name` değeri `"chevron-down"`'dır.
- Onu ya da ikonlarını değiştirmeye çalışmak: tüm uygulamanın paylaştığı donmuş verilerdir.
- Burada başka paketlerin ikonlarını beklemek: yalnızca March setini içerir.
