`hasRole(role)`, oturum açmış kişinin `"admin"` ya da `"editor"` gibi belirli bir **role** sahip olup olmadığını söyler. Roller,
`setAccess({ roles })` ile verdiğin geniş etiketlerdir. Reaktiftir: JSX, `computed` ya da etki içinde `setAccess()`'i izler.

## Ne zaman kullanılır

- Gerçekten kullanıcının türüne bağlı karar ("yöneticiler ayarlar bağlantısını görür").
- İnce taneli işlem ("bu yazıyı düzenleyebilir mi"): izin tercih et, `can("posts.edit")`; yeni rol ekleyince kural bozulmaz.
- Erişimin neden başarısız olduğunun açıklaması ya da birden çok koşul: `denied({ role, perm })`.
- Bir bloğu göstermek: `<Can role="admin">`.

## Nasıl çalışır

Erişim durumunun `roles` listesini okur ve kişi role sahipse `true` döndürür. Birkaç rolden **herhangi biri** için **dizi**
ver (`hasRole(["admin", "owner"])`). "Hepsi" biçimi yoktur: çağrıları `&&` ile birleştir. Oturum açmış kullanıcı yoksa
(`setAccess` öncesi ya da `setAccess(null)` sonrası) liste boştur ve yanıt `false` olur. Roller seçtiğin düz string'lerdir;
`AccessRegister` bildirerek daraltılabilir.

Birincil (ilk) rolü okumak istiyorsan `role()` kullan.

## Parametreler

- `r` — bir rol adı ya da rol adları dizisi (herhangi biri).

## Dönüş değeri

`boolean`.

## Örnek

```tsx
import { setAccess, hasRole } from "march/data";

setAccess({ user: { id: 3, name: "Bo" }, roles: ["editor"] });

export function Menu() {
  return (
    <nav>
      <a href="/posts">Posts</a>
      {/* the link appears only for admins or owners, and follows setAccess() */}
      {() => (hasRole(["admin", "owner"]) ? <a href="/settings">Settings</a> : null)}
    </nav>
  );
}
```

## Sık yapılan hatalar

- Dizinin "hepsi" demek olduğunu sanmak: herhangi biri demektir.
- Uygulama boyunca çok sayıda rol adını sabit yazmak: bunun yerine izin denetle.
- Tek koruma olarak kullanmak: sunucu da denetlemeli.
