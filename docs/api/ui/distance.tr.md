`distance(a, b, max?)`, bir metni diğerine çevirmek için kaç tek karakterlik düzenleme gerektiğini sayar: ekleme, silme,
değiştirme ya da yan yana iki karakteri çaprazlama, her biri 1 puandır. `"kitten"` ile `"sitting"` arası 3, `"form"` ile
`"from"` arası 1'dir. Bulanık aramanın ("bunu mu demek istediniz…", yazım hatasına toleranslı süzgeçler) motorudur: sayı
küçüldükçe iki metin birbirine benzer.

## Ne zaman kullanılır

- Arama kutusunda ya da komut paletinde yazım hatasına toleranslı eşleştirme: sorguya uzaklığı küçük olan sonuçları tutun.
- Önerileri yakınlığa göre sıralamak.
- Düz "içerir" ya da "ile başlar" eşleştirmesi için: `fold()` ve metin yöntemlerini kullanın; `distance` yakın eşleşmeler
  içindir. Puanlamalı hazır sıralı arama için `rank()` / `score()` kullanın.

## Parametreler

- `a`, `b`: karşılaştırılan iki metin, **yazıldığı gibi**: büyük ve küçük harf farklıdır, aksanlar farklıdır. Hoşgörülü bir
  karşılaştırma istiyorsanız önce ikisini de `fold()`'dan geçirin.
- `max`: isteğe bağlı üst sınır (varsayılan `Infinity`). Gerçek uzaklık bunu aşacaksa fonksiyon erken durur ve tam sayı
  yerine `max + 1` döndürür. Yalnız "yeterince yakın mı" ile ilgileniyorsanız her zaman verin: uzun metinlerde denetimi çok hızlandırır.

## Dönüş değeri

Tam sayı: düzenleme uzaklığı (eşitse 0). Yan yana karakterlerin yer değiştirmesi tek düzenleme sayılır (Damerau-Levenshtein'ın
"optimal string alignment" çeşidi). `max` verildiğinde, onu aşan her sonuç `max + 1` olarak bildirilir.

## Örnek

```ts
import { distance, fold } from "march/ui";

distance("kitten", "sitting");        // 3
distance("from", "form");             // 1 (swapped neighbours)
distance("abc", "abc");               // 0
distance("hello", "helicopter", 2);   // 3 (= max + 1): "too far, no need to know exactly"

// Suggest commands that are within 2 typos of what was typed (case and accents ignored)
const typed = fold("Ayarlar");
const suggestions = commands.filter((c) => distance(fold(c.name), typed, 2) <= 2);
```

## Sık yapılan hatalar

- `fold()` olmadan karşılaştırmak: `"Ada"` ile `"ada"` arası 1'dir.
- `max` verilip aşıldığında dönen sayıyı kesin sanmak: bu yalnızca `max + 1`'dir.
- Çok uzun metinlerde `max` olmadan kullanmak: iş, iki uzunluğun çarpımıyla büyür.
