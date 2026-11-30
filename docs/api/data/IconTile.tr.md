`IconTile`, bir ikonu küçük, renkli, köşeleri yuvarlak bir karenin (ya da dairenin) içine koyar. Bir özellik kartının,
ayar satırının, boş durum ekranının ya da akış şemasındaki bir düğümün başında gördüğün renkli öğedir: ikon şeyin ne
olduğunu söyler, renk onu kendi türündekilerle gruplar. Renk dokuz adlandırılmış tondan biri ya da `m:color` ile
herhangi bir tema renk belirteci olabilir; soft, outline ya da solid biçiminde çizilir.

## Ne zaman kullanılır

- Renkli bir zemine ihtiyaç duyan süs amaçlı ya da adlandırılmış ikon: **IconTile**.
- Metinle aynı satırda tek başına bir ikon: **Icon** (`march/icons`'tan).
- Bir kişi ya da kuruluş: **Avatar** (baş harfler ya da resim).
- Basılabilen bir ikon: **IconButton**. İkonsuz bir durum rengi: **StatusDot** ya da **Badge**.

## Nasıl çalışır

`IconTile` bir kez çalışır ve bir `<span class="m-icon-tile">` döndürür. İçine `icon`'u (ikon nesnesi, ikon adı ya da
düğüm) çizer; `icon` verilmemişse onun yerine alt öğeleri çizer; böylece oraya bir harf, bir emoji ya da kendi SVG'ni
koyabilirsin. `icon` dışındaki her prop sinyal olabilir: ton, boyut, görünüm ve biçim sınıfları yerinde güncellenir.

`label` yoksa karo süs amaçlıdır: `aria-hidden="true"`; çünkü yanındaki metin şeyi zaten adlandırır. `label` ile o
adı taşıyan bir `role="img"` olur.

## Prop'lar

- `icon` — çizilecek ikon: `march/icons`'tan bir ikon, ikon adı (`"lucide:bell"`) ya da bir düğüm.
- `tone` — renk: `"primary"` (varsayılan), `"neutral"`, `"success"`, `"warn"`, `"danger"`, `"info"`, `"violet"`,
  `"pink"` ya da `"teal"`. Başka bir tema renk belirteci için ortak prop `m:color="brand-orange"`'ı kullan.
- `variant` — `"soft"` (varsayılan, renkli zemin ve tonda ikon), `"outline"` (yüzey renginde zemin, ince nötr çerçeve,
  tonda ikon) ya da `"solid"` (tonla dolu, karşıt renkte ikon).
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`.
- `shape` — `"square"` (varsayılan, yuvarlatılmış köşeler) ya da `"round"`.
- `label` — erişilebilir ad; yoksa karo ekran okuyuculardan gizlenir.
- `children` — `icon` verilmediğinde kullanılan kendi içeriğin.
- `class` — eklenen sınıflar.

## Örnek

```tsx
import { IconTile } from "march/data";
import { For } from "march";
import { shield, bell, creditCard } from "march/icons";

const sections = [
  { id: "security", title: "Security", text: "Password, two-step sign-in", icon: shield, tone: "success" },
  { id: "alerts", title: "Notifications", text: "Email and push", icon: bell, tone: "warn" },
  { id: "billing", title: "Billing", text: "Plan and invoices", icon: creditCard, tone: "violet" },
] as const;

function SettingsIndex() {
  return <ul class="settings">
    <For each={sections} key="id">{(s) => <li>
      {/* decorative: the title next to it names the section */}
      <IconTile icon={s().icon} tone={s().tone} />
      <div><strong>{s().title}</strong><p>{s().text}</p></div>
    </li>}</For>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Varsayılan olarak süs amaçlıdır (`aria-hidden`); görünen bir metin aynı şeyi adlandırıyorsa doğrusu budur. Karo tek
başına durup anlam taşıyorsa ("Doğrulandı") `label` ver. Karo odak almaz, klavye etkileşimi yoktur; bir iş yapması
gerekiyorsa onu bir Button ya da bağlantı içine al. Renkler tema belirteçlerinden gelir; karşıtlık temayı izler.

## Sık yapılan hatalar

- Hem `icon` hem alt öğe vermek: `icon` verildiği sürece alt öğeler yok sayılır.
- Zaten başlıkları olan bir listedeki her karoya `label` vermek: ekran okuyucu her öğeyi iki kez okur.
- `tone`'a renk belirteci vermek (`tone="brand-orange"`): `tone` dokuz adı alır; belirteçler için `m:color` kullan.
- Karoya `onClick` vermek: IconTile tanımadığı prop'ları öğesine geçirmez, hiçbir şey olmaz (zaten bir `<span>`'e
  klavyeyle ulaşılamaz). IconButton kullan.
