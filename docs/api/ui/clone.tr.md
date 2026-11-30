`clone(value)`, düz bir değerin bağımsız kopyasını çıkarır; böylece kopyayı, aslına dokunmadan değiştirebilirsiniz. Düz
nesneleri ve dizileri en alta kadar kopyalar. Form motoru "başlangıç" değerlerini düzenlenen değerlerden ayrı tutmak için
bu kopyayı kullanır; bir kaydı değiştirecek bir şeye verirken siz de kullanabilirsiniz.

## Ne zaman kullanılır

- Kayıtlı veriyi bir forma, editöre ya da taslak duruma verip sonra karşılaştırmanız ya da sıfırlamanız gerekiyorsa: önce kopyalayın.
- Bir sinyal bir nesne tutuyor ve düzenlenebilir bir taslak istiyorsanız: `let $draft = clone(saved)`.
- Taslağı sonradan aslıyla karşılaştırmak için: `deepEqual(draft, saved)`.
- Sınıf örnekleri, Date, File ya da Map içeren veri: `clone` bunları referansla korur (aşağıya bakın); gerçekten çoğaltmanız
  gerekiyorsa `structuredClone` kullanın.

## Parametreler

- `v`: herhangi bir değer. Tepkisel depolar ve proxy'ler önce ham verilerine açılır; yani proxy değil, düz veri alırsınız.

## Dönüş değeri

`v` düz bir nesne (`{}` gibi ya da prototipsiz) ya da dizi ise derin bir kopya; aynı kural her özelliğe ve öğeye uygulanır.
Başka her şey (sayılar, metinler, `null`, fonksiyonlar, `Date`, `File`, `Map`, sınıf örnekleri) **olduğu gibi**
döndürülür, kopyalanmaz: kopya ile asıl o nesneyi paylaşır.

## Nasıl çalışır

Dizi ve düz nesnelerin içinde dolaşıp yenilerini kurar ve düz olarak tanımadığı yerde durur. Döngüsel başvurular ele
alınmaz (kendine başvuran bir nesne sonsuza kadar özyinelenir); form verisi için sorun değildir ama grafik yapıları vermeyin.

## Örnek

```ts
import { clone, deepEqual } from "march/ui";

const saved = { name: "Ada", tags: ["admin"], joined: new Date("2024-01-01") };

const draft = clone(saved);
draft.tags.push("editor");          // the original's tags are untouched
saved.tags;                         // ["admin"]
draft.joined === saved.joined;      // true: Dates are shared, not copied

deepEqual(draft, saved);            // false: the tags differ
```

## Sık yapılan hatalar

- Verinin içindeki bir `Date` ya da `File`'ın çoğaltıldığını sanmak; iki kopyada da aynı nesnedir. Yerinde değiştirmek yerine
  değeri değiştirin (`draft.joined = new Date(...)`).
- Döngüsel veride kullanmak.
- Her çizimde çağırmak: kayıt yüklendiğinde bir kez kopyalayın, yeniden çalışan bir erişimci içinde değil.
