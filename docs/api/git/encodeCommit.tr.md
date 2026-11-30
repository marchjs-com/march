`encodeCommit`, bir commit kaydını git'in sakladığı bayt biçimine yazar: fotoğrafını çektiği tree, üst (parent)
commit'ler, yazan ve commit'leyen kişi, zaman ve mesaj. Commit'leri index'e uğramadan doğrudan üreten araçlar için
(içe aktarıcılar, test verisi, "commit olarak kaydet" özelliği) bir yapı taşıdır. Günlük işte `repo.commit()` kullan.

## Ne zaman kullanılır

- Commit nesnesini elle üretmek; örneğin `encodeTree` ile kurduğun bir tree'nin üstüne: **encodeCommit**, ardından
  `repo.writeObject("commit", bytes)` ve bir dalı yeni kimliğe yönlendirmek.
- Kullanıcının hazırladığını commit'lemek: `repo.commit({ message })`; tree'yi kurar, üstleri ayarlar ve dalı ilerletir.
- Commit okumak: **decodeCommit**.

## Nasıl çalışır

Çıktı git'in düzeninde metindir: `tree <oid>`, her üst için bir `parent <oid>` satırı (ilk commit'te hiç, birleştirmede
iki), `author` ve `committer` satırları (`Ad <e-posta> <unix saniye> <+ssdd>`), isteğe bağlı bir `gpgsig` bloğu, boş bir
satır ve verdiğin haliyle mesaj. Fonksiyon mesajın sonuna satır sonu eklemez; olağan düzen için `"\n"`'i kendin ekle
(`repo.commit` ekler). Baytlar commit kimliğine özetlenen şeydir; bu yüzden herhangi bir alanı, saat dilimini bile
değiştirmek farklı bir kimlik verir.

## Parametreler

`c: Commit`:

- `tree: string`: kök tree'nin kimliği.
- `parents: string[]`: üst commit kimlikleri.
- `author`, `committer: Person`: `{ name, email, timestamp, timezoneOffset }`. `timestamp` Unix saniyesidir.
  `timezoneOffset` dakikadır ve JavaScript'in `Date.getTimezoneOffset()` işaretini taşır: UTC+3 için `-180`.
- `message: string`: mesajın tamamı.
- `gpgsig?: string`: var olan bir imza bloğu, olduğu gibi yazılır (bu modül imza üretemez).

## Dönüş değeri

`Uint8Array`: commit nesnesinin içeriği. `repo.writeObject("commit", bytes)` ile sakla.

## Örnek

```ts
import { encodeCommit } from "march/git";

const who = { name: "Ada", email: "ada@example.com", timestamp: Math.floor(Date.now() / 1000), timezoneOffset: 0 };

const bytes = encodeCommit({
  tree: treeOid,
  parents: parentOid ? [parentOid] : [],
  author: who,
  committer: who,
  message: "Import project\n",
});
const oid = await repo.writeObject("commit", bytes);
// Move the branch to it (see repo.refs) and call repo.refresh()
```

## Sık yapılan hatalar

- `timestamp` alanına milisaniye vermek. Saniyedir.
- Saat dilimi işaretini ters yazmak. Burada UTC'nin doğusu negatiftir.
- Sonunda satır sonu olmayan mesajın olduğu gibi saklandığını unutmak; masaüstü git araçları gösterir ama `git log`
  çıktısı tuhaf görünür.
