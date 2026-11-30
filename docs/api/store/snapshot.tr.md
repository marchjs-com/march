`snapshot(node)` bir store düğümünün şu anki halinin düz ve derinlemesine dondurulmuş bir kopyasını döndürür. Store'dan
ayrıdır: sonraki değişiklikler ona etki etmez, ona da hiçbir şey değişiklik yapamaz. Durumu belirli bir anda saklamak,
karşılaştırmak, göndermek ya da kaydetmek gerektiğinde kullanın.

## Ne zaman kullanılır

- Durumu sunucuya göndermek, dosyaya yazmak ya da loglamak: `JSON.stringify(snapshot(app.form))`.
- "Düzenlemeden önceki değeri" geçerli durumla karşılaştırmak ya da geri yüklemek için tutmak.
- Store proxy'si değil sıradan nesne bekleyen koda (grafik kütüphanesi, `postMessage`) veri vermek.
- **Canlı** salt okunur görünüm: `readonly`. Geri al ve yinele: `history` (kendi kopyalarını tutar).

## Nasıl çalışır

`snapshot` düğümü izleme olmadan okur (bir bileşenin ya da `derive`'ın içinde çağırmak o kodu tüm düğüme bağımlı
yapmaz), store'un proxy'lerini düz veriye açar, `structuredClone` ile kopyalar ve kopyayı ve içindeki her şeyi
`Object.freeze` ile dondurur. Derin kopya olduğu için büyük bir düğümün anlık görüntüsü boyutuyla orantılı süre ve bellek
harcar: her değişiklikte değil, gerektiğinde alın.

- Sonuç düz veridir: proxy, izleme, olay yok. Okumak reaktif değildir.
- Dondurulduğu için (modüllerdeki) katı kipte yazma hata fırlatır.
- `structuredClone` kuralları geçerlidir: tarihler, map'ler, set'ler, tipli diziler ve iç içe düz nesneler doğru
  kopyalanır; **fonksiyonlar ve metotlu sınıf örnekleri klonlanamaz** ve `snapshot`'a `DataCloneError` fırlattırır.
  Store'ları veriyle sınırlı tutun.

## Parametreler ve dönüş değeri

- `node`: bir store, onun iç içe nesnesi ya da dizisi (düz bir değer de çalışır).
- `Readonly<T>` döndürür: dondurulmuş kopya, salt okunur olarak türlenmiş.

## Örnek

```tsx
import { store, snapshot } from "march/store";
import { Button } from "march/ui";

const app = store({ form: { name: "Ada", tags: ["math"] } });

// The state when the page opened, to know whether anything changed
const original = snapshot(app.form);

function Footer() {
  const dirty = () => JSON.stringify(app.form) !== JSON.stringify(original);
  const save = async () => {
    // A plain copy for the network: not a proxy, and it cannot change while the request is being built
    await fetch("/api/profile", { method: "PUT", body: JSON.stringify(snapshot(app.form)) });
  };
  return <Button variant="primary" disabled={!dirty()} on:click={save}>Kaydet</Button>;
}
```

## Sık yapılan hatalar

- Anlık görüntünün güncellenmesini beklemek: asla güncellenmez; yenisini alın.
- Store'a fonksiyon, DOM düğümü ya da sınıf örneği koyup sonra snapshot almak: klonlanamazlar.
- Büyük bir store'da sıcak yolda (her tuş vuruşunda) snapshot almak.
- Sonucu değiştirmeye çalışmak: dondurulmuştur; düzenlenebilir taslak için `structuredClone` ile kopyalayın.
