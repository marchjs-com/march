`Can`, children'ını **yalnızca oturum açmış kişi bir gereksinimi karşılıyorsa** gösterir: bir izin, bir rol ya da bir
oturum açma yöntemi. Karşılamıyorsa hiçbir şey çizilmez ya da verdiğin `fallback` gösterilir. Kişinin kullanamayacağı
düğmeleri, menü öğelerini ve panelleri gizlemenin yoludur; böylece ekran reddedilecek işlemler sunmaz.

## Ne zaman kullanılır

- Ekranın bir **parçasını** gizlemek ya da değiştirmek: silme düğmesi, yönetici menü girdisi, "Yükselt" uyarısı.
- Kod içindeki koşul (`disabled={!can("x")}`): `can()` fonksiyonu.
- Neyin eksik olduğunu açıklaması gereken **tüm bir ekran**: `Gate`; onun fallback'i nedeni alır.
- Unutma: yalnızca neyin gösterileceğine karar verir. Aynı kuralı sunucuda da uygula.

## Nasıl çalışır

`Can`, March'ın canlı bir bölgede çalıştırdığı bir fonksiyon döndürür. İçinde erişim durumunu okuyan
`denied({ perm, role, method })` çağrılır; bu yüzden `setAccess()` yeniden çağrılınca bölge yeniden çizilir. Hiç gereksinim
yoksa children her zaman gösterilir.

- Verilen tüm gereksinimler birlikte sağlanmalıdır: denetimler *oturum*, *yöntem*, *rol*, *izin* sırasıyla çalışır.
- En az bir gereksinim verildiğinde oturum **açmamış** kişi her zaman reddedilir.
- Reddedilirse `fallback` gösterilir. `fallback` parametresiz bir fonksiyonsa çağrılır ve sonucu gösterilir; değilse değer
  olduğu gibi kullanılır. Fallback yoksa hiçbir şey çizilmez.
- İzin varsa children gösterilir. Bölge reddedilmişten izinliye her döndüğünde yeniden oluşturulurlar.

## Prop'lar

- `perm` — bir izin adı, bir dizi (herhangi biri) ya da `(access) => unknown` koşulu; bkz. `can()`.
- `role` — bir rol adı ya da dizi (herhangi biri).
- `method` — bir oturum açma yöntemi adı (`"password"`, `"phone"`) ya da dizi (herhangi biri).
- `fallback` — reddedilince gösterilecek içerik: bir düğüm ya da onu döndüren parametresiz fonksiyon.
- `children` — izin verilince gösterilecek içerik.

## Örnek

```tsx
import { setAccess, Can } from "march/data";

setAccess({ user: { id: 1, name: "Ada" }, roles: ["editor"], perms: ["posts.edit"] });

export function PostToolbar() {
  return (
    <div>
      <Can perm="posts.edit"><button>Edit</button></Can>
      <Can role={["admin", "owner"]} fallback={<span class="m-muted">Admins only</span>}>
        <button>Delete</button>
      </Can>
    </div>
  );
}
```

## Sık yapılan hatalar

- Veriyi korumak için `Can` kullanmak: sunucu da denetlemeli.
- Parametreli fallback fonksiyonu: `Can` onu nedenle çağırmaz; bunun için `Gate` kullan.
- Birkaç prop'un "herhangi biri" demek olduğunu sanmak: `perm`, `role` ve `method`'un hepsi sağlanmalıdır.
