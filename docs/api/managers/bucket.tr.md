`bucket(id, salt)`, bir kullanıcı kimliğini ve bir bayrak adını 0 ile 99 arasında kararlı bir sayıya çevirir. Kademeli
yayınların ve A/B testlerinin arkasındaki küçük yapı taşıdır: "yeni ödeme akışını kullanıcıların %25'ine göster", "o bayrak
için kovası 25'ten küçük olanlara göster" demektir. Aynı kullanıcı ve aynı salt, her cihazda ve her yenilemede aynı sayıyı
verir; böylece kişi eskiyle yeni arasında gidip gelmez.

## Ne zaman kullanılır

- `flags` dışında kendi yayın mantığınızı yazıyorsanız (sunucu tarafı ya da analitik bölmesi) ve istemciyle eşleşmesini
  istiyorsanız.
- Bir kimliğin bölmenin hangi tarafına düştüğünü test etmek için.
- Uygulama kodunda `{ percent }` ya da `{ variants }` kurallarıyla `flags()`'i tercih edin; `bucket`'ı sizin yerinize o
  çağırır.

## Parametreler ve dönüş değeri

`bucket(id: string, salt: string): number`. `id` kararlı kimliktir (kullanıcı kimliği ya da `flags`'in yerel depoda
tuttuğu rastgele kimlik); `salt` deneyleri ayırır: aynı kullanıcı her salt için bağımsız bir kovaya düşer. `flags`
varsayılan olarak bayrağın adını salt yapar; iki bayrağın aynı bölmeyi paylaşması için kurala açık bir `salt` verin.
İşlev `"salt:id"` metnini FNV-1a ile özetler ve `hash % 100` döndürür. Yan etkisi yoktur.

`flags` içinde: `{ percent: 25 }`, `bucket < 25` iken açıktır; `{ variants: { control: 50, annual: 50 } }` varyantları
sırayla gezer ve sığana kadar her ağırlığı kovadan çıkarır.

## Örnek

```ts
import { bucket } from "march/managers";

bucket("user-42", "newCheckout");   // the same number every time, 0..99

// A deterministic 10 % rollout, same on client and server
const inRollout = (userId: string) => bucket(userId, "newCheckout") < 10;
```

## Sık yapılan hatalar

- Değişen bir kimlik kullanmak (oturum kimliği, her seferinde yeni rastgele değer): kişi kovalar arasında taşınır.
  Kararlı bir kimlik kullanın.
- Farklı deneyler için aynı salt'ı kullanmak: aynı kullanıcılar her testte yer alır. Her birine ayrı salt verin.
- Güvenlik sanmak: hızlı, kriptografik olmayan bir özettir; bir şeyi gizlemek için kullanmayın.
