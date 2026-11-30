`draftFromColor(seed, name?)` bir temaya tek bir vurgu renginden başlar. Vurguyla tonlanmış nötr yüzeyler, standart
başarı / uyarı / tehlike / bilgi renkleri, bir kategori paleti ve `deriveDark` ile yapılmış koyu modu olan eksiksiz
bir `ThemeDraft` döndürür. `ThemeEditor base="scratch"` ve "From scratch" düğmesi işe böyle başlar.

## Ne zaman kullanılır

- Markanın yalnız bir rengi var, başka bir şeyi yok: **draftFromColor**.
- Yerleşik bir görünümden başlamak: **presetCopy** (düzenlenebilir kopya) ya da **presetDraft**.
- Var olan bir `ThemeDef`'i taslağa çevirmek: **draftFromTheme**.

## Nasıl çalışır

`seed` olarak her CSS rengi olur (`#rrggbb`'ye normalleştirilir, alfa atılır). `primary`, `solid` (ana düğmelerin
dolgusu) ve sekiz `cat` renginin ilki olur; `onSolid` üzerinde okunaklı metin için seçilir. Yüzeyler beyazdır, sayfa
zemini vurgudan bir iz taşıyan beyaza yakın bir renktir; metin vurguyla tonlanmış siyaha yakındır; `muted`
4.5:1'i geçene kadar kaydırılır. Durum renkleri beyaz üzerinde 3:1'e ulaşacak şekilde ayarlanır. `name`, `slug`
ile `id` olur ("My Theme" `my-theme` verir). `base` `null`'dır; yazı tipi gövdede ve başlıkta Inter, yarıçap 10, biçim,
stil ve hareket varsayılandır.

## Parametreler

- `seed` — vurgu rengi: `"#0e7490"`, `"rgb(14 116 144)"` gibi.
- `name` — temanın görünen adı; varsayılan `"My theme"`. Harfle başlamayan ad `theme-` öneki alır (boşsa `theme-custom`).

## Dönüş değeri

Yeni bir `ThemeDraft`.

## Örnek

```tsx
import { ThemeEditor, draftFromColor, applyDraft } from "march/components/composite/theme-editor";

const ocean = draftFromColor("#0e7490", "Ocean");
applyDraft(ocean); // the app now wears it

export const Editor = () => {
  let $draft = ocean;
  return <ThemeEditor bind:value={$draft} storageKey={false} />;
};
```

## Sık yapılan hatalar

- Adın benzersiz olacağını sanmak: id ondan türer, aynı adlı iki tema kaydedilince çakışır.
- Inter'in yükleneceğini beklemek: taslak yalnız yazı tipinin adını verir; onu uygulamanda yükle ya da başka bir yığın seç.
