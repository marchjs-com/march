`rank(query, items)`, bir listeyi kullanıcının yazdığına göre süzer ve eşleşenleri en iyiden başlayarak sıralar; yazım
hatalarına ve kısaltmalara hoşgörülüdür. `NavMenu` süzgeci, arama kutuları ve komut paletinin kullandığı aramadır:
`usr` yazınca "Users", `ul` yazınca "User list", `kullanici` yazınca "Kullanıcı" bulunur. Kendi aranabilir listeni
yaparken sen de çağırırsın.

## Ne zaman kullanılır

- Başlıkları olan öğelerin listesi üstünde bir süzgeç kutusu: `rank(query, items)`.
- Tek bir öğe için evet/hayır eşleşmesi ya da sayı: `rank`'in kullandığı, aynı modüldeki `score(query, title,
  keywords)`.
- Yalnızca aksan ve büyük/küçük harf farkı olmadan metin karşılaştırmak: `fold(text)`.
- Sunucu tarafında arama ya da çok büyük koleksiyonlar: sunucuda sırala ya da çağırmadan önce listeyi daralt.

## Nasıl çalışır

Her öğe için başlıktan (ve isteğe bağlı anahtar sözcüklerden, %70 ağırlıkla) bir puan hesaplar; puanı 0'dan büyük olanları
en iyiden başlayarak tutar. Puanı eşit olanlar özgün sırasını korur. Boş sorgu her şeyle eşleşir.

Sorgudaki her sözcük bir yerde eşleşmelidir. Her sözcük için şunların en iyisi geçerlidir:

1. metin onunla başlar (100) ya da bir sözcük ona eşittir (95);
2. bir sözcük onunla başlar (85);
3. herhangi bir yerde geçer (60);
4. baş harfler: "user list" için `ul` (55);
5. kısaltma: aynı ilk harfle tek sözcükte sırayla harfler, "users" için `usr` (35);
6. küçük bir yazım hatası, 4+ harfli sözcüklerde: bir hataya izin, 7+ harfte iki.

Sözcük puanlarının ortalaması alınır. Sorgu **başlığın başı** ise bonus alır; eşitlikte kısa başlık kazanır. Eşleştirme
büyük/küçük harfi yok sayar, aksanları ve özel harfleri (Türkçe `İ` / `ı` dahil) katlar.

## Parametreler

- `query` — yazılan metin.
- `items` — aranacak liste.
- `get` — isteğe bağlı `(item) => ({ title, keywords })`. Öğelerde zaten `title` (ve `keywords`) varsa gerekmez.

## Dönüş değeri

`{ item, score }` dizisi; yalnızca eşleşen öğeler, en iyi başta. `score` bir sayıdır: yüksek olan iyidir; 0 hiç çıkmaz.

## Örnek

```tsx
import { rank, TextInput } from "march/ui";

const pages = [
  { id: "users", name: "Users", tags: "people accounts" },
  { id: "billing", name: "Billing", tags: "invoices payments" },
  { id: "settings", name: "Settings", tags: "preferences" },
];

function PageSearch() {
  let $q = "";
  // items keep their own shape: tell rank where the title and keywords are
  const results = () => rank($q, pages, (p) => ({ title: p.name, keywords: p.tags }));
  return <div>
    <TextInput bind:value={$q} placeholder="Search pages" />
    <ul><For each={results()}>{(r) => <li>{r().item.name}</li>}</For></ul>
  </div>;
}
```

## Sık yapılan hatalar

- `title`'ı olmayan öğeler için `get`'i unutmak: her öğe 0 alır ve liste boş kalır.
- Özgün dizinin yeniden sıralanmasını beklemek: sarmalayıcılardan oluşan yeni bir dizi döner; `.item`'ı oku.
- Boş sorguda sonuç çıkmamasını beklemek: tüm öğeleri özgün sırayla döndürür.
