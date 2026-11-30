`applyHunks`, bir metnin eski sürümünü, yeni sürümünü ve her değişiklik bloğu için bir evet/hayır sorusunu alır; yalnızca
seçilen blokların uygulandığı eski metni döndürür. Kullanıcının bir dosyanın yalnızca bir kısmını hazırlayabilmesini
(stage) sağlayan budur: index seçilen hunk'ları alır, kalanı çalışma klasöründe hazırlanmamış değişiklik olarak kalır.
Hazırlığı geri almak aynı çağrının öbür taraftan yapılmış halidir.

## Ne zaman kullanılır

- Kendi arayüzünde kısmi hazırlama (hunk'ların yanında onay kutuları): **applyHunks**; bir depoyla çalışıyorsan
  bunu senin yerine çağıran `repo.stageHunks(path, pick)` ve `repo.unstageHunks(path, pick)`.
- Önerilen bir yeniden yazımın (yapay zekâ düzenlemesi, birleştirme önizlemesi) değişikliklerinden bir kısmını kabul
  etmek: aynı fonksiyon.
- Hepsini uygulamak için gerek yok; cevap zaten `newText`.

## Nasıl çalışır

Hunk'lar `hunks(oldText, newText, context)` ile gelir ve dosya sırasında 0'dan numaralanır. Fonksiyon eski satırları
gezer ve her hunk için `pick(i)` sorar. Seçilen hunk, eski satırlarını yenileriyle değiştirir; seçilmeyen hunk eski
satırlara dokunmaz. Hunk'lar arasındaki her şey olduğu gibi kopyalanır. Hunk numaraları `context`'e bağlı olduğu için,
kullanıcıya gösterdiğin listeyi çizerken `hunks`'ı burada verdiğin `context` ile çağır. Fonksiyon eşzamanlı ve saftır.

## Parametreler

- `oldText: string`: temel metin (hazırlama için: index'in elindeki).
- `newText: string`: hedef metin (hazırlama için: klasördeki).
- `pick: (i: number) => boolean`: `i` numaralı hunk uygulanacaksa true.
- `context = 3`: hunk'ları göstermekte kullanılan `context` ile aynı olmalı.

## Dönüş değeri

`string`: seçilen hunk'ların uygulandığı `oldText`. Hepsi seçilirse `newText`, hiçbiri seçilmezse `oldText` gelir.

## Örnek

```ts
import { hunks, applyHunks } from "march/git";

const indexText = "a\n1\nb\nc\nd\ne\nf\ng\n2\nh\n";
const workText = "a\nONE\nb\nc\nd\ne\nf\ng\nTWO\nh\n";

const list = hunks(indexText, workText, 1);   // two separate hunks: the 1 line and the 2 line
const chosen = new Set([0]);                  // the user ticked only the first one

const staged = applyHunks(indexText, workText, (i) => chosen.has(i), 1);
// "a\nONE\nb\nc\nd\ne\nf\ng\n2\nh\n": only the first change is in
```

## Sık yapılan hatalar

- Liste için ve `applyHunks` için farklı `context` kullanmak. İndeksler o zaman farklı bloklara işaret eder.
- Kullanıcı kutuları işaretledikten sonra metinler değişmişken çağırmak. Hunk'ları yeniden hesapla ve tekrar sor.
- Üç yönlü birleştirme yerine kullanmak. Tek bir karşılaştırmanın hunk'larını uygular; birbirinden ayrılan iki düzenleme
  için `merge3` kullan.
