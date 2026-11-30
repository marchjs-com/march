`Chip`, kısa bir etiket taşıyan küçük, yuvarlak bir haptır. Tek bileşen üç yaygın işi karşılar; hangisini alacağın
verdiğin prop'lara bağlıdır:

1. **durağan etiket** (gönderideki bir etiket, kategori, durum sözcüğü): yalnızca alt öğe, belki `icon` ve `tone`;
2. **aç/kapa**, çoğunlukla bir listenin üstünde açıp kapadığın filtre: `selected` ve / veya `onClick` çipi
   `aria-pressed`'li gerçek bir düğme yapar; seçiliyken ikonunun yerini bir tik alır;
3. **kaldırılabilir etiket** (e-posta alanındaki alıcılar, seçilmiş filtreler): `onRemove`, kendi erişilebilir adı olan
   küçük bir × düğmesi ekler.

Aç/kapa bir çip aynı zamanda kaldırılabilir de olabilir: iki düğme tek bir hapın içinde yan yana durur.

## Ne zaman kullanılır

- Liste, araç çubuğu ya da form içinde kısa, göz atılabilir etiketler veya filtreler: **Chip**.
- Başka bir elemente iliştirilmiş sayı ya da durum noktası ("3", "Yeni"): **Badge**.
- Gerçek bir eylem ("Kaydet", "Filtre ekle"): **Button** (yuvarlak görünüm istersen `shape="pill"` ile).
- Birkaç seçenekten tam olarak biri: **Segmented**; çipler birbirinden bağımsız aç/kapa anahtarlarıdır.

## Nasıl çalışır

`Chip` bir kez çalışır. Yapısına, oluşturulurken verdiklerine bakarak karar verir:

- Ne `selected` ne `onClick` varsa: ikon ve etiketle bir `<span class="m-chip2">`. Etkileşimli hiçbir şey yoktur.
- `selected` ya da `onClick` varsa: dıştaki `<span>`, ikonu ve etiketi saran bir `<button type="button"
  class="m-chip2-hit">` içerir. `selected` verildiyse (`false` bile olsa) düğme `aria-pressed="true"` / `"false"`
  taşır ve çip `is-selected` görünümünü alır (vurgu renginde zemin). Tıklama `onClick(olay)`'ı çağırır; çip
  `selected`'ı kendisi **çevirmez**: sinyalini `onClick` içinde sen değiştirirsin.
- Seçiliyken baştaki ikonun yerini bir tik alır (`selectedIcon`).
- `onRemove` ile: etiketten sonra ek bir `IconButton` (`xs` boy, yuvarlak); ona basmak `onRemove()`'u çağırır ve
  tıklamanın çipin kendi düğmesine ulaşmasını durdurur.

Etiket `OverflowText` ile çizilir: alt satıra geçmez; çok uzunsa kesilir, üzerine gelince ve odaklanınca kayarak
görünür. `tone`, `selected` ve `class` reaktiftir; `size` ve durağan / aç-kapa ayrımı bir kez okunur.

## Prop'lar

- `children` — etiket.
- `tone` — renk ailesi: `"neutral"` (varsayılan, çerçeveli yüzey), `"primary"`, `"success"`, `"warn"`, `"danger"`,
  `"info"` (o rengin yumuşak tonu, uyumlu yazı ve kenarlıkla). Reaktif.
- `size` — `"sm"` (1.375rem yükseklik, daha küçük yazı) ya da `"md"` (varsayılan, 1.75rem).
- `icon` — baştaki ikon: `march/icons`'tan bir ikon, ad ya da düğüm.
- `selected` — aç/kapa çipin durumu (boolean ya da sinyal). Verilmesi çipi `aria-pressed`'li bir aç/kapa düğmesi yapar.
- `onClick(e)` — çipe basılınca çağrılır. Verilmesi çipi düğme yapar.
- `selectedIcon` — seçiliyken `icon`'un yerine ne geleceği: `true` / boş (tik), `false` (`icon` kalır) ya da kendi
  ikonun / düğümün.
- `onRemove()` — kaldırma düğmesini ekler; ona basılınca çağrılır.
- `removeLabel` — kaldırma düğmesinin erişilebilir adı. Varsayılan "Remove" (çevrilir). Ekranda birden çok çip varsa
  neyin kaldırıldığını söyle (`removeLabel={`Remove ${tag}`}`).
- `removeIcon` — kaldırma düğmesinin ikonu. Varsayılan: ×.
- `class` — dıştaki span'e eklenen sınıflar. `m:color`, seçili görünümün ve `tone="primary"`'nin kullandığı vurgu
  rengini belirler.

## Örnek

```tsx
import { For } from "march";
import { Chip } from "march/ui";
import { tag } from "march/icons";

function IssueFilters(props: { labels: string[] }) {
  let $active: string[] = [];
  let $tags = ["bug", "ui"];
  const toggle = (name: string) => {
    $active = $active.includes(name) ? $active.filter((x) => x !== name) : [...$active, name];
  };
  return <div class="filters">
    {/* toggle chips: aria-pressed follows the signal */}
    <For each={props.labels}>{(name) =>
      <Chip selected={$active.includes(name())} onClick={() => toggle(name())}>{name()}</Chip>}
    </For>
    {/* removable tags */}
    <For each={$tags}>{(t) =>
      <Chip icon={tag} tone="primary" removeLabel={`Remove ${t()}`}
        onRemove={() => { $tags = $tags.filter((x) => x !== t()); }}>{t()}</Chip>}
    </For>
  </div>;
}
```

## Erişilebilirlik ve klavye

Aç/kapa çip yerel bir düğmedir: Tab ile ulaşılır, Enter ve Space ile basılır, ekran okuyucu `aria-pressed`'den
"basılı" / "basılı değil" diye duyurur. Kaldırma düğmesi kendi adı olan ayrı bir Tab durağıdır. Durağan çip düz
metindir, odaklanmaz. Uzun etiketler alt satıra geçmez; `OverflowText` onları üzerine gelince ve odakta kaydırır
(azaltılmış harekette sonu solar).

## Sık yapılan hatalar

- Çipin kendiliğinden açılıp kapanmasını beklemek: `selected` senin durumundur; `onClick` içinde çevir.
- Aç/kapa filtre için yalnızca `onClick` vermek: `selected` olmadan `aria-pressed` yoktur, durum duyurulmaz.
  `selected`'ı da ver.
- Bir sıra çipte `removeLabel`'ı "Remove" olarak bırakmak: bütün kaldırma düğmeleri aynı adı taşır.
- Chip'e `title` ya da `data-*` vermek: bilinmeyen öznitelikleri aktarmaz; onu sar ya da `class` kullan.
