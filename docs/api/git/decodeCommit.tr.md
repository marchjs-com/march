`decodeCommit`, bir git commit nesnesinin baytlarını okur ve düz bir nesne verir: işaret ettiği tree, üst commit'ler,
yazan ve commit'leyen kişi (ad, e-posta, zaman), mesaj ve varsa imza bloğu. `repo.log()`'un arkasındaki düşük seviyeli
okuyucudur; elinde ham nesne baytları olduğunda (örneğin `repo.objects.read`'den) buna başvurursun.

## Ne zaman kullanılır

- Baytları elindeki tek bir commit'i incelemek: **decodeCommit**.
- Bir arayüzde süslemelerle (dal ve etiket adları) geçmişi listelemek: çözülmüş commit'ler döndüren `repo.log({ limit })`.
- Tek bir commit'i kimlik ya da dal adıyla okumak: `repo.objects.readCommit(oid)` okuma ve çözmeyi tek adımda yapar.
- Commit yazmak: **encodeCommit**.

## Nasıl çalışır

Commit, başlık satırları (`tree`, `parent`, `author`, `committer`, `gpgsig`), ardından boş bir satır ve mesajdan oluşur.
Fonksiyon başlıkları sırayla okur, her `parent` satırını toplar (kök commit'te hiç yoktur, birleştirmede iki ya da daha
fazla), `Ad <e-posta> saniye +ssdd` kişi satırlarını ayrıştırır ve ilk boş satırdan sonrasını, sondaki satır sonu dahil,
mesaj olarak alır. Çok satırlı `gpgsig` açılır (devam satırları boşlukla başlar). Tanımadığı başlıklar yok sayılır; sonucu
yeniden kodlarsan kaybolurlar. Beklenen biçime uymayan kişi satırı `{ name: <satırın tamamı>, email: "", timestamp: 0,
timezoneOffset: 0 }` olur.

## Parametreler

- `b: Uint8Array`: commit nesnesinin içeriği (`commit <boyut>\0` başlığı olmadan).

## Dönüş değeri

`Commit`: `{ tree, parents, author, committer, message, gpgsig? }`. `Person` şudur: `{ name, email, timestamp,
timezoneOffset }`; `timestamp` Unix saniyesi, `timezoneOffset` `Date.getTimezoneOffset()` işaretiyle dakikadır
(UTC+3 için `-180`).

## Örnek

```ts
import { decodeCommit } from "march/git";

const oid = await repo.resolve("HEAD");
const commit = decodeCommit((await repo.objects.read(oid)).data);

console.log(commit.message.split("\n")[0]);                 // the subject line
console.log(commit.author.name, commit.parents.length);     // 0 for the first commit, 2 for a merge
console.log(new Date(commit.author.timestamp * 1000).toLocaleString());
```

## Sık yapılan hatalar

- `timestamp`'i yanlış çarpmak: saniyedir, `new Date` milisaniye ister.
- Mesajın kırpılmış gelmesini beklemek. Sondaki satır sonunu korur.
- `gpgsig`'in varlığını geçerli imza kanıtı saymak. Yalnızca metni taşır; bu modül doğrulamaz.
