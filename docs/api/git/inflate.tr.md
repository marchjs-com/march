`inflate`, bir zlib akışını açar ve akışın girdiden kaç bayt kullandığını söyler. Git nesneleri zlib ile sıkıştırılmış
saklar; pack dosyası böyle birçok akışı, önlerinde uzunluk olmadan art arda dizer. Okuyucu her akışın nerede bittiğini
çözerek öğrenmek zorundadır. `march/git`'in tarayıcının `DecompressionStream`'i yerine kendi küçük, eşzamanlı açıcısı
olmasının nedeni budur.

## Ne zaman kullanılır

Git dosyalarını doğrudan okuyan araçlar (özel bir pack okuyucu, gevşek nesne denetleyicisi) için dışa açılmış, içsel bir
yapı taşıdır. Uygulama kodunda gerekmez: `repo.objects.read(oid)` her nesnenin açılmış içeriğini döndürür. Sıradan veriyi
açmak için platformun `DecompressionStream("deflate")` sınıfını kullan; `inflate`'e yalnızca akışın nerede bittiğini
bilmen gerekiyorsa başvur.

## Nasıl çalışır

İki baytlık zlib başlığını atlar (git hiçbir zaman hazır sözlük kullanmaz), DEFLATE bloklarını (saklı, sabit ve dinamik
Huffman) büyüyen bir tampona açar, sonra sondaki 4 baytlık Adler-32 sağlamasını hesaba katar. Sağlamayı doğrulamaz.
Çağıran iş parçacığında eşzamanlı çalışır; çok büyük nesneler için bir worker düşün. `sizeHint` beklenen çıktı boyutudur:
gerçek boyutu vermek (pack girdi başlığı bunu söyler) tamponun büyümesini önler.

## Parametreler

- `src: Uint8Array`: akışı içeren baytlar (akışın bitişinden sonra devam edebilir).
- `start = 0`: akışın `src` içinde başladığı yer.
- `sizeHint = 0`: beklenen açılmış boyut; yalnızca bir iyileştirmedir.

## Dönüş değeri

`{ data: Uint8Array, used: number }`: açılmış baytlar ve akışın, başlık ve sağlama dahil, kapladığı girdi bayt sayısı.
Varsa sonraki akış `start + used` konumunda başlar.

Veri kesikse (`git: truncated zlib stream`) ya da geçersiz blok varsa (`git: bad zlib block`) `GitError` değil düz `Error`
fırlatır.

## Örnek

```ts
import { inflate, deflate } from "march/git";

const packed = await deflate(new TextEncoder().encode("hello hello hello"));

// Two streams back to back, as in a pack file
const both = new Uint8Array([...packed, ...packed]);
const first = inflate(both, 0);
const second = inflate(both, first.used);
console.log(new TextDecoder().decode(second.data), second.used === packed.length);
```

## Sık yapılan hatalar

- gzip verisi (başlık `1f 8b`) vermek. Yalnızca zlib okur.
- `GitError` fırlatacağını varsaymak: çevresinde ya da bütün işlemin çevresinde `Error` yakala.
- `used`'ı pack başlığından gelen sıkıştırılmış uzunluk gibi kullanmak: çözerek ölçülür, gerçek baytlara ihtiyaç duyar.
