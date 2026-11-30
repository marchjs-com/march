`navigate(to, options?)` uygulamayı koddan başka bir sayfaya götürür: form kaydedildikten sonra, giriş yapınca,
zamanlayıcı dolunca. Tarayıcı geçmişine yeni bir kayıt yazar (Geri çalışır), eşleşen sayfayı gösterir ve gezinme
bitince tamamlanan bir söz (promise) döndürür.

## Ne zaman kullanılır

- Bir olay işleyicisinden ya da async fonksiyondan: **navigate()**.
- Kullanıcının tıkladığı işaretlemede: **Link**. Gerçek bir `<a>`'dır (yeni sekmede açılır, kopyalanabilir) ve sayfayı
  önceden indirir; `navigate()` tıklanacak bir bağlantı olmadığında içindir.
- Yalnızca sorgu metnini değiştirmek (`?tab=2`): `setQuery()` ya da `queryParam()`.

## Nasıl çalışır

`to` aynı kökenden bir yoldur; istersen `?query` ve `#hash` ekleyebilirsin. Üretilen `pages.d.ts` kuruluysa yalnızca
kayıtlı rotalar tip denetiminden geçer. Şemalı (`https:`, `mailto:`) ya da `//host` hedefi hata fırlatır; yönlendirici
uygulamanın dışına gidemez.

1. Yol şimdikinden farklıysa ve bir `beforeLeave` denetimi hayır derse hiçbir şey olmaz, söz tamamlanır.
2. Kaydırma konumu saklanır, sonra geçmiş kaydı eklenir (`replace: true` ise var olan kayıt değiştirilir).
3. Yönlendirmeler, koruyucular ve tembel sayfa yükleme çalışır; sayfa gösterilince söz tamamlanır (yükleme başarısız
   olup hata görünümü çıksa ya da bir koruyucu yönlendirse de).

Seçenekler:

- `replace` (varsayılan `false`): geçerli kaydı değiştirir. Yönlendirmeler ve Geri'nin az önce bırakılan adıma
  dönmemesi gereken akışlar (girişten sonra) için kullan.
- `state`: geçmiş kaydında saklanan nesne (yenilemeye ve Geri'ye dayanır); URL'nin parçası değildir.
- `force` (varsayılan `false`): `beforeLeave` denetimlerini atlar. `setQuery` bunu kullanır.
- `modal` (varsayılan `false`): sayfayı geçerli olanın üstünde `<Outlet name="modal" />` içinde açar; Geri kapatır.

## Örnek

```tsx
import { navigate } from "march/router";

async function save(draft: Draft) {
  const saved = await api.post("/posts", draft);
  // replace: Back from the new post should not return to the empty form
  await navigate(`/posts/${saved.id}`, { replace: true });
}

const openPhoto = (id: number) => navigate(`/photos/${id}`, { modal: true });
```

## Sık yapılan hatalar

- `createRouter()`'dan önce çağırmak: "call createRouter() first" hatası verir.
- Tam URL (`https://…`) vermek: hata fırlatır. Başka site için `window.location` ya da `<a href>` kullan.
- Sonraki satır yeni sayfaya ihtiyaç duyuyorsa beklememek. Yüklenemeyen sayfa için söz reddedilmez (hata görünümü
  çıkar); yalnızca yukarıdaki durumlarda hata fırlar.
- Yolu kaçışsız değerlerle elle kurmak: `fillPath("/users/:id", { id })` kullan.
