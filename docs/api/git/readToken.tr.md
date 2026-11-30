`readToken`, `saveToken`'ın bir sunucu için sakladığı oturumu arar ve döndürür; yoksa `undefined` verir. Kullanıcıya
durumu göstermek ("github.com'a ada olarak giriş yapıldı") ve hiç belirteç (token) isteyip istememeye karar vermek için
kullanılır.

## Ne zaman kullanılır

- Giriş formu göstermekle doğrudan devam etmek arasında karar vermek: **readToken**.
- `clone` / `push`'un belirteci kendilerinin almasını istemek: çağırma; `auth: vaultAuth(vault)` ver, o belirteci
  senin için okur.
- Kayıtlı oturumu silmek: `forgetToken`.

## Nasıl çalışır

Kasadan `git:<host>` adlı girdiyi ister ve saklananı döndürür: `{ token, username?, login? }`. O sunucu için bir şey
kayıtlı değilse sonuç `undefined`dır. Okuma başarısız olduğunda da, örneğin kasa kilitliyse, `undefined` döner; yani
kilitli kasa "giriş yapılmamış" ile aynı görünür: ikisini ayırman gerekiyorsa önce kasanın `state()` değerine bak ve
kilidi açmayı öner. Ağa hiç çıkmaz ve belirtecin hâlâ çalıştığını denetlemez: bunun için `githubUser({ token })` çağır.

## Parametreler

- `vault: TokenStore`: okunacak kasa.
- `host: string`: anahtar; genellikle `hostOf(url)`.

## Dönüş değeri

`Promise<SavedToken | undefined>`.

## Örnek

```ts
import { readToken, hostOf } from "march/git";

async function signedInAs(vault: TokenStore, repoUrl: string) {
  const saved = await readToken(vault, hostOf(repoUrl));
  // The label is for display only; the secret stays in `saved.token`
  return saved ? (saved.login ?? saved.username ?? "a saved token") : undefined;
}
```

## Sık yapılan hatalar

- Dönen nesneyi yazdırmak ya da loglamak: belirteci içerir. Yalnızca `login`'i göster.
- Kasa kilitliyken "undefined"ı "hiç giriş yapılmamış" diye okumak.
- Kayıtlı belirtecin geçerli olduğunu varsaymak. Belirteçler süresi dolar ya da iptal edilir; kullanırken `GitError`
  kodu `"auth"`'u ele al.
