`sorter`, NavMenu'nun `sort` seçeneğini `Array.prototype.sort`'a verebileceğin bir karşılaştırma fonksiyonuna
çevirir. NavMenu bir grubun içindeki öğeleri ve grup başlıklarını bununla sıralar; aynı sayfaları başka bir yerde
gösteren bir bileşen (kendi sayfa listen, özel bir kenar çubuğu) onları tam aynı sırayla dizebilsin diye dışa
aktarılmıştır.

## Parametreler

- `sort` — bir `NavSort`: `"alpha"` (ya da `undefined`) başlığa göre dile duyarlı sıralar; `"none"` ya da `false`
  "verilen sırayı koru" demektir; `(a, b) => number` biçiminde bir fonksiyon olduğu gibi geri döner.
- `loc` — isteğe bağlı dil kodu (`"tr"`, `"de"`). Verilmezse çalışma ortamının varsayılan dili kullanılır. NavMenu
  uygulamanın etkin `locale()`'ını verir.

## Dönüş değeri

`title`'ı (metin ya da metin döndüren erişimci) olan nesneler için bir karşılaştırma fonksiyonu `(a, b) => number`;
`"none"` / `false` için `null`. Alfabetik karşılaştırıcı her başlığı okur (fonksiyonsa çağırır), sonra temel
duyarlılıkta ve sayısal sıralamalı, önbelleğe alınmış bir `Intl.Collator` ile karşılaştırır: büyük/küçük harf ve
aksan sözcükleri ayırmaz, `"Page 10"` de `"Page 9"`'dan sonra gelir.

## Örnek

```ts
import { sorter } from "march/ui";
import { locale } from "march";

const pages = [{ title: "Ödemeler" }, { title: "Ayarlar" }, { title: "Page 10" }, { title: "Page 9" }];
const cmp = sorter("alpha", locale());
// null means "keep the order as given"
const ordered = cmp ? [...pages].sort(cmp) : pages;
```

## Sık yapılan hatalar

- `.sort(sorter("none"))` çağırmak: sonuç `null`'dır ve `sort(null)` hata fırlatır. Önce `null` olup olmadığına bak.
- Bir sinyalin değeri olan diziyi yerinde sıralamak: kopyala (`[...list]`) ve kopyayı ata.
- `"alpha"`'nın `id` ya da `href`'e göre sıraladığını sanmak: yalnız `title`'ı okur.
