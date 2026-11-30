`role()`, oturum açmış kişinin **birincil rolünü** döndürür: `setAccess()`'e verdiğin `roles` listesinin ilk girdisi; hiç yoksa
(kimse oturum açmamış ya da liste boş) `null`. Reaktiftir. Bir ada yan "Admin" rozeti gibi tek bir etiketi göstermek ya da
ona göre dallanmak istediğinde kullan.

## Ne zaman kullanılır

- Rolü göstermek ya da ona göre pano seçmek: `role() === "admin"`.
- Kişinin birkaç rol **arasında** bir role sahip olup olmadığını sormak: `hasRole("editor")`. Rolleri `["editor", "admin"]` olan
  kişide `role()` `"editor"` olur, ama `hasRole("admin")` true döner.
- İnce taneli kararlar: `can()` ile izinler.

## Nasıl çalışır

Erişim sinyalinden `state().roles[0] ?? null` okur. Bu yüzden sıra önemlidir: `setAccess({ roles: ["admin", "billing"] })`
çağırırken ana rolü başa koy. Sinyali okuduğu için JSX ya da `computed` içinde `role()` kullanmak bir sonraki
`setAccess()` ile güncellenir.

## Dönüş değeri

`string | null`.

## Örnek

```tsx
import { setAccess, role } from "march/data";

setAccess({ user: { id: 1, name: "Ada" }, roles: ["admin", "billing"] });

export function UserBadge() {
  // "admin" now; null after setAccess(null)
  return <span class="m-badge">{() => role() ?? "guest"}</span>;
}
```

## Sık yapılan hatalar

- Birden çok role sahip olabilecek kullanıcının yönetici olup olmadığını `role() === "admin"` ile anlamaya çalışmak:
  `hasRole("admin")` kullan.
- Sunucudan gelen rollerin sırasına, önce sıralamadan güvenmek.
- Sonucu güvenlik sanmak: kararı sunucu verir.
