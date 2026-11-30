`initials(name)`, bir kişinin adını avatarın gösterdiği bir ya da iki harfe çevirir: ilk kelimenin ilk harfi ile son
kelimenin ilk harfi, etkin dile göre büyük harfe çevrilmiş olarak. `Avatar`'ın yedek içerik için kullandığı fonksiyonun
ta kendisidir; aynı harfleri başka bir yerde (bir ipucunda, canvas çiziminde, üretilen bir dosya adında) gösterip
sayfadaki avatarlarla tutarlı kalabilmen için dışa açılmıştır.

## Parametreler

- `name` — herhangi bir değer; metne çevrilir (`null` / `undefined` boş metin olur), baştaki ve sondaki boşluklar
  atılır ve boşluklardan bölünür.

## Dönüş değeri

Bir metin:

- iki ya da daha çok kelime: ilk kelimenin ilk harfi + son kelimenin ilk harfi (`"Ada King Lovelace"` → `"AL"`);
- tek kelime: ilk iki karakteri (`"Linus"` → `"LI"`, `"X"` → `"X"`);
- boş ya da yalnız boşluk: `"?"`.

Büyük harfe çevirme, etkin March diliyle `toLocaleUpperCase` kullanır (dil izlenmeden okunur); bu yüzden Türkçede
`"ilker"` `"IL"` değil `"İL"` olur.

## Örnek

```ts
import { initials } from "march/ui";

initials("Ada Lovelace");   // "AL"
initials("  grace  ");      // "GR"
initials(null);             // "?"

// the same letters as the avatars, in a plain text badge
const badge = (name: string) => `${initials(name)} · ${name}`;
```

## Sık yapılan hatalar

- Dil değişince kendiliğinden güncellenmesini beklemek: çağrıldığı anda dili okuyan düz bir fonksiyondur. Ad değişince
  yeniden çalışsın diye onu bir JSX ifadesinin ya da türetilmiş değerin içinde çağır (`{initials($user.name)}`).
- Her kelimenin ilk harfini beklemek (`"Ada King Lovelace"` → `"AKL"`): yalnızca ilk ve son kelimeyi alır; böylece
  harfler her zaman avatara sığar.
- Erişilebilir ad üretmek için kullanmak: ekran okuyucular harfleri değil, tam adı ister.
