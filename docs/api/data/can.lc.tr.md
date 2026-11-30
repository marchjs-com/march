`can(perm?)`, "oturum açmış kişi bunu yapabilir mi?" sorusunu `true` ya da `false` ile yanıtlar. Bir izni, `setAccess()`'e
verdiğin erişim durumuna karşı denetler. Reaktiftir: JSX, `computed` ya da etki içinde çağırırsan sonuç oturum açma,
kapatma ve izin değişikliklerini izler.

## Ne zaman kullanılır

- Kod ya da JSX içindeki koşul: `disabled={!can("users.edit")}`, `<If when={can("billing.view")}>…</If>`.
- Bir bloğu yedek içerikle göstermek ya da gizlemek: `<Can>` bileşeni daha okunaklıdır.
- Rol ya da oturum açma yöntemini de denetlemek veya **neden** başarısız olduğunu öğrenmek: `denied({ perm, role, method })`.
- Unutma: yalnızca arayüzü gizler; kararı sunucu verir.

## Nasıl çalışır

`perm` şunlardan biri olabilir:

- **string**: izin adı (`"users.edit"`); erişim durumunun `perms` listesinde varsa izin verilir;
- **dizi**: adlardan **herhangi biri** varsa izin verilir (`["posts.edit", "posts.admin"]`);
- **fonksiyon** `(access) => unknown`: tüm erişim durumuyla çağrılır; doğru değerli her sonuç izin verir ("yalnızca
  sahibi" gibi kurallar için: `(a) => a.user?.id === post.ownerId`);
- boş (`undefined`, `null`, `""`, `[]`): hiçbir şey istenmez, sonuç `true` olur.

Durumun `perms` listesinde `"*"` varsa her string ya da dizi denetimi geçer (fonksiyon yine de çalıştırılır). `can`
erişim sinyalini okuduğu için reaktif bir yerdeki çağrı `setAccess()` ile yeniden çalışır. Kendi başına oturum açmış
olmayı şart koşmaz: kimse oturum açmamışsa `perms` boştur, dolayısıyla adı verilen izinler başarısız olur.

## Parametreler

- `perm` — yukarıda anlatılan gereksinim. Varsayılan: yok (her zaman `true`).

## Dönüş değeri

`boolean`.

## Örnek

```tsx
import { setAccess, can } from "march/data";

setAccess({ user: { id: 1 }, perms: ["posts.edit"] });

export function PostActions(props: { post: { id: number; ownerId: number } }) {
  return (
    <div>
      <button disabled={!can("posts.edit")}>Edit</button>
      {/* a predicate gets the whole access state */}
      <button disabled={!can((a) => a.user?.id === props.post.ownerId)}>Delete</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- `can("x")`'i bileşenin başında bir kez çağırıp güncelleme beklemek: izlenen yerde (JSX) kullan.
- Dizi verip **hepsini** beklemek: dizi **herhangi biri** demektir.
- `can()`'i güvenlik sanmak.
