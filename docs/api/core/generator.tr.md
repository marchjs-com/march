`generator`, bir **generator fonksiyonunu**, çıktısı tek seferde değil **parça parça** gelen bir March bileşenine çevirir.
`function*` bileşeni her `yield`'i öncekinin ardına, kare kare ekler; böylece çok uzun bir liste tarayıcıyı hiç
bloklamaz. `async function*` bileşeni her `yield`'de çıktısını değiştirir; saat ya da canlı akış bir döngü olur.

Büyük harfle başlayan `function*` / `async function*` **bildirimlerini** derleyici senin yerine bu hale getirir.
`generator(fn)` elle yazılan biçimdir: ifade olarak yazılmış generator'lar ya da derleyicisiz kod için.

## Ne zaman kullanılır

- Çok uzun ya da pahalı bir listeyi aşamalı çizmek (ilk satırlar hemen görünür): `function* List() { for (…) yield <Row/> }`.
- Bir akış: bir soketten gelen ve tek tek eklenen mesajlar (`yields: "append"` ile `async function*`).
- Zamanla ya da olaylarla yenilenen ve kendi yerini alan değer: geri sayım, yoklama (polling) sonuçları (`async function*`, replace).
- Kendiliğinden değişen tek bir değer için sinyal daha iyidir; `generator` akan ya da aşamalı içerik içindir.
- Elinde olan ve değişebilen veri listesi: `For`.

## Nasıl çalışır

`generator(fn, opts)` bir bileşen `C` döndürür. `C(props)` her çağrıldığında `fn(props)` generator'ını başlatır ve
yield ettiklerini iki yorum düğümüyle işaretlenmiş bir bölgeye çizer.

- **Eşzamanlı generator (`function*`)**: her `yield` **eklenir**. Gövde dilimler halinde ilerletilir: yaklaşık 8 ms'ye
  sığan kadar yield (`chunk` verilmişse `chunk` kadar), kalanı sonraki animasyon karesinde devam eder. İlk dilim hemen
  çalışır; yani ilk yield'den önceki hata normal şekilde fırlatılır, sonrakiler en yakın `<Try>`'a gider.
- **Async generator (`async function*`)**: her `yield` önceki çıktının **yerine geçer**. İlk yield'e kadar en yakın
  `<Try loading>` içeriği (ya da varsayılan döndürücü) görünür.
- **`yields`**: `"append"` ya da `"replace"` iki türün varsayılanını tersine çevirir. `chunk` yalnız eşzamanlı generator'larda önemlidir.
- **Sahiplik.** Generator gövdesi kendi sahibi altında çalışır. Replace kipinde bir adımın oluşturduğu şeyler (etkiler, alt
  bileşenler) sonraki yield onu değiştirdiğinde yok edilir; tik tak eden bir saat etki biriktirmez.
- **Kaldırma.** Bileşen kaldırıldığında generator'ın `return()`'ü çalışır (yani `finally` blokları çalışır), sonradan gelen
  değer atılır ve yarım çizilmiş liste durur.

## Parametreler

- `fn` — çizilebilir değerler yield eden `(props) => Generator | AsyncGenerator` generator fonksiyonu.
- `opts` — `{ chunk?: number; yields?: "append" | "replace" }`. Aynı alanlar bileşen üzerinde statik özellik olarak da
  verilebilir (`List.chunk = 20`).

## Dönüş değeri

Bir bileşen (`chunk` ve `yields` özellikleriyle).

## Örnek

```tsx
import { generator } from "march";

// a long list drawn 50 rows per frame: the page stays responsive
const BigList = generator(function* BigList(props: { rows: string[] }) {
  for (const row of props.rows) yield <li>{row}</li>;
}, { chunk: 50 });

// a clock: each yield replaces the previous one
const Clock = generator(async function* Clock() {
  while (true) {
    yield <time>{new Date().toLocaleTimeString()}</time>;
    await new Promise((r) => setTimeout(r, 1000));
  }
});

<ul><BigList rows={names} /></ul>;
```

## Sık yapılan hatalar

- Basitçe değişen bir değer (sayaç) için kullanmak: sinyal daha basit ve daha ucuzdur.
- `await`'siz sonsuz bir `async function*`: sonsuza dek döner ve iş parçacığını hiç bırakmaz.
- `props`'un sonraki okumalarının güncellenmesini beklemek: generator prop'ları çalışırken okur; değişimi izlemek için
  bir etki içinde oku ya da sinyal kullan.
- Temizlik için `finally` unutmak: kaldırıldığında çalışır; zamanlayıcıları ve soketleri `try … finally` içine koy.
