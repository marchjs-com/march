`score(query, title, keywords?)`, yazılan bir sorgunun tek bir öğeyle ne kadar eşleştiğini sayı olarak verir: `0` "eşleşme
yok", yüksek sayı "daha iyi eşleşme" demektir. Komut paletinin, `NavMenu` süzgecinin ve arama kutularının arkasındaki
sıralama fonksiyonudur; insanların gerçekte yazdığına hoşgörülüdür: yanlış büyük-küçük harf, eksik aksan, baş harfler,
kısaltmalar ve küçük yazım hataları.

## Ne zaman kullanılır

- Kendi listenizi kullanıcı yazdıkça süzüp sıralıyorsunuz (özel bir seçici, komut listesi): her öğe için `score` çağırın,
  0'dan büyükleri en iyiden başlayarak tutun.
- Tüm liste elinizde ve sıralı sonucu istiyorsanız aynı modüldeki `rank(query, items, get?)`'i kullanın; her öğe için
  `score` çağırıp `[{ item, score }]`'u sıralı döndürür. Sıralamayı kendiniz yazmak yerine onu tercih edin.
- "Şunu içeriyor mu" süzmesi yetiyorsa `String.includes` daha basittir. `score` hoşgörülü hissettirmesi gereken aramalar
  içindir.

## Nasıl çalışır

Sorgu ve metinler önce "katlanır": küçük harfe çevrilir, aksanlar kaldırılır, Türkçe noktalı / noktasız i birleştirilir
(`İstanbul` ve `istanbul` eşleşir). Sorgu sözcüklere ayrılır; **her sorgu sözcüğü** başlıkta ya da anahtar sözcüklerde
eşleşmelidir, yoksa toplam puan `0` olur. Bir sözcüğün puanı, başlığa karşı şu denemelerin en iyisidir (anahtar sözcükler %70
sayılır):

| Deneme | Puan |
|---|---|
| başlık sözcükle başlıyor | 100 |
| sözcük başlığın tam bir sözcüğüne eşit | 95 |
| başlığın bir sözcüğü sözcükle başlıyor | 85 |
| başlık onu herhangi bir yerde içeriyor | 60 |
| sözcük başlıktaki sözcüklerin baş harfleri (`ul` → "user list") | 55 |
| harfleri bir sözcüğün içinde sırayla geçiyor, ilk harf aynı, 3+ harf (`usr` → "users") | 35 |
| yazım hatası: 4–6 harfte 1, 7+ harfte en çok 2 düzenleme | 45 eksi düzenleme başına 10 |

Son değer sözcük puanlarının ortalamasıdır; başlık tüm sorguyla başlıyorsa 20 eklenir, uzun başlıklar için küçük bir ceza
düşülür (eşit iki eşleşmeden kısa başlık kazanır). Boş sorgu her öğe için `1` döndürür; yani "hepsini göster" de aynı
çağrıdır.

## Parametreler

- `query` — kullanıcının yazdığı. Baştaki ve sondaki boşluklar yok sayılır.
- `title` — öğenin gösterilen metni.
- `keywords` — gösterilmeden eşleşebilen ek sözcükler: bir metin ya da metin listesi. Varsayılan `""`.

## Dönüş değeri

Bir sayı: eşleşme yoksa `0`, varsa pozitif ve yüksek olan daha iyi (100 ile sınırlı değildir; önek bonusu aşabilir).

## Örnek

```tsx
import { score } from "march/ui";

const commands = [
  { title: "Open settings", keywords: "preferences config" },
  { title: "Open dashboard", keywords: "home overview" },
  { title: "Sign out", keywords: "logout" },
];

function CommandList() {
  let $query = "";
  const results = () => commands
    .map((c) => ({ c, s: score($query, c.title, c.keywords) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((r) => r.c);
  return <div>
    <input placeholder="Type a command" bind:value={$query} />
    <ul><For each={results}>{(c) => <li>{c().title}</li>}</For></ul>
  </div>;
}
```

`score("sett", "Open settings")` sözcük başını bulur, `score("logot", "Sign out", "logout")` anahtar sözcüğü yazım
hatasıyla bulur, `score("xyz", "Open settings")` `0`'dır.

## Sık yapılan hatalar

- Sayıyı yüzde sanmak ya da farklı sorgular arasında karşılaştırmak: yalnızca tek bir sorgu için öğeleri sıralar.
- `> 0` ile süzmeden sıralamak: eşleşmeyenler de listelenir.
- On binlerce öğe için listeyi sınırlamadan her tuşta çağırmak: hızlıdır ama bir taramadır.
