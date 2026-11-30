`prefetchLinks(max = 6)` ekranda şu an görünen bağlantılara bakar ve gittikleri sayfaları en düşük öncelikle indirmeye
başlar; böylece sonraki tıklama hızlı olur. Yönlendirici ilk sayfadan sonra bunu kendisi çağırır; nadiren sen
çağırman gerekir.

## Ne zaman kullanılır

Uzun bir bağlantı listesini sonradan çizdiysen (tembel yüklenen menü, arama sonuçları sayfası) ve bu hedefleri
ısıtmak istiyorsan kendin çağır. Bağlantı başına aynısını `<Link prefetch="visible">` kendi yapar. Bilinen tek bir
rotayı ısıtmak için `prefetch(to)`; ayrıca bellekte çalıştırmak için `preload(to)`.

## Nasıl çalışır

Yönlendirici ya da DOM yoksa, ya da kullanıcıda Save-Data açıksa ya da bağlantı yavaşsa hiçbir şey yapmaz. Aksi halde
`<a href>` öğelerini dolaşır; görünüm alanı dışındakileri ya da boyutu olmayanları atlar. Her biri için rotayı bulur:
hash kipinde `#/x`, ya da uygulama tabanının altındaki bir yol (başka sitelerin adresleri hiçbir şeyle eşleşmez).
Yinelenenler bir sayılır ve `max` farklı rotada durur. Tembel bir sayfayla eşleşen her rota için (doğrudan `component`
olarak verilmemişse) sayfa ve düzenleri için yapı manifestosundan `<link rel="prefetch">` ipuçları ekler. Hiçbir şey
çalıştırılmaz, yalnızca indirilir. İlk sayfadan sonra, `createRouter`'da `prefetch: "none"` verilmedikçe tarayıcı
boştayken çalışır.

## Örnek

```tsx
import { prefetchLinks } from "march/router";

// after a search result list has been drawn, warm up the first few visible result pages
async function showResults(q: string) {
  await renderResults(q);
  prefetchLinks(4);
}
```

## Sık yapılan hatalar

- Ekran altındaki bağlantıların da indirilmesini beklemek: yalnızca görünüm alanındakiler sayılır.
- Bağlantılar DOM'a girmeden çağırmak: hiçbir şey görmez.
