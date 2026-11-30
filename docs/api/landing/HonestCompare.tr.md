`HonestCompare`, bir ürün sayfası için, ürünün nerede geride kaldığını saklamayan bir karşılaştırma tablosudur. Her hücre
evet, kısmen, hayır ya da kısa bir metindir. Başka bir sütunun sizinkinden yüksek puan aldığı satır "Behind" olarak
işaretlenir ve notunu (neden ve ne planlandığı) her zaman gösterir. Bir özet kaç satırda önde, eşit ve geride
olduğunuzu sayar; bir düğme yalnız kaybettiğiniz satırları gösterir. Ziyaretçiler zayıf noktayı kabul eden bir tabloya,
bütünü yeşil tiklerden oluşan bir tablodan daha çok güvenir.

## Ne zaman kullanılır

- Fiyat ya da ürün sayfasında dürüst hükümlerle "biz ve alternatifler": **HonestCompare**.
- Yan yana fiyat planları: `Pricing`.
- Sıralama, sayfalama ve seçimi olan bir veri tablosu: `Table` modülü.
- Önce / sonra görseli: `BeforeAfter`.

## Nasıl çalışır

`columns` (`{ id, name }`) ve `rows` (`{ label, values, note? }`; `values` her sütun kimliği için bir girdi içerir)
verirsiniz. Kimliği `us` olan (ya da `us` prop'unda verdiğiniz kimlikteki) sütun ürününüzdür; vurgulanır ve diğerlerine
karşı `compareRow` ile puanlanır (kurallar için ona bakın: `true` 2, `"partial"` 1, `false` 0, başka her şey puanlanmaz).

- Geride olduğunuz satır `is-behind` görünümünü, bir "Behind" etiketini alır ve `note` satırı her zaman görünür; önde
  olduğunuz satır "Ahead" etiketi alır. Diğer satırların notları da verildiyse gösterilir. `tags={false}` etiketleri kaldırır.
- Hücreler: `true`, `false` ve `"partial"` bir onay işareti, bir çarpı ve bir "Partly" işareti çizer (her biri ekran
  okuyucu için metinli); `null` / `undefined` bir tire çizer; başka her değer (metin, sayı, düğüm) olduğu gibi gösterilir.
- **Özet** "Ahead in 3, even in 1, behind in 2." der (`summary={false}` kaldırır). En az bir satır geride ve `filter`
  `false` değilse, hap biçimli "Only where we are behind" / "Show all rows" düğmesi diğer satırları ve notları gizler.
- `renderCell(value, { row, column, us, verdict })` bir hücreyi kendiniz çizmenizi sağlar: içerik döndürün ya da
  varsayılan işareti korumak için `undefined`. `verdict` o satırın puanıdır (`1`, `0`, `-1` ya da `null`).
- Başlığı, sütun ve satır başlıkları olan gerçek bir `<table>`'dır. Başlığı ekran okuyucular okur; `showCaption` onu
  ekranda da gösterir. Kapsayıcısından genişse tablo, odaklanabilir bir bölgede yana kayar.
- Satırlar ve sütunlar bileşen oluşturulurken bir kez okunur: yeni veri için bileşeni yeniden oluşturun (örneğin `<If>`
  ya da anahtarlı bir liste içinde).

## Prop'lar

- `columns`, `rows` (zorunlu) — veri. `us` — sütununuzun kimliği (varsayılan `"us"`).
- `caption` — tablonun başlığı (varsayılan "Comparison"). `showCaption` — ekranda göster (varsayılan false).
- `summary` (varsayılan true), `filter` (varsayılan true), `tags` (varsayılan true) — üç isteğe bağlı ek.
- `labels` — tablonun yazdığı her metin: `yes`, `no`, `partly`, `ahead`, `behind`, `region`, `onlyBehind`, `showAll` ve
  `counts({ ahead, even, behind })`; varsayılanlar çevrilmiştir.
- `renderCell` — hücreleri kendiniz çizin. `class` — köke ek sınıf.

## Örnek

```tsx
import { HonestCompare } from "march/landing";

function Why() {
  return <HonestCompare
    caption="March compared with two alternatives"
    columns={[
      { id: "us", name: "March" },
      { id: "a", name: "Library A" },
      { id: "b", name: "Library B" },
    ]}
    rows={[
      { label: "No re-renders", values: { us: true, a: false, b: false } },
      { label: "Bundle size", values: { us: "partial", a: "partial", b: false } },
      {
        label: "Mobile renderer",
        values: { us: false, a: true, b: true },
        note: "Not built yet. The first version is planned for spring.",
      },
      { label: "Starting price", values: { us: "Free", a: "Free", b: "$20" } },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Kayan alan, "Comparison table" adlı (`labels.region`) odaklanabilir bir `region`'dır; klavye kullanıcıları geniş bir
tabloyu ok tuşlarıyla kaydırabilir. İşaretler metin taşır ("Yes", "No", "Partly"). Özet düz metindir; düğme
`aria-pressed` olan bir butondur.

## Sık yapılan hatalar

- Kimliği `us` olan sütun yok: hiçbir şey puanlanmaz ve hiçbir satır etiketlenmez. `us` prop'unu verin ya da sütununuza
  `us` adını verin.
- "Yes"i metin olarak yazmak: puanlanmaz. Sayılmasını istediğiniz hücrelerde `true`, `false` ya da `"partial"` kullanın.
- Geride kalınan satırın notunu boş bırakmak: asıl değer nottadır; nedenini ve sonrasını söyleyin.
