`_resetRouter()` yönlendiriciyi açılış durumuna döndürür. Testler için vardır: bir test `createRouter()` çağırdıktan sonra
sonraki test, dinleyicileri, önbellekteki sayfaları ve eski adresi devralmak yerine temiz bir yönlendiriciyle
başlayabilir. Uygulama kodu için değildir.

## Ne zaman kullanılır

- Yönlendirici kullanan kodun testleri arasında (`afterEach(_resetRouter)`), DOM'lu bir test çalıştırıcısında.
- Uygulamada asla. Yönlendiriciyi değiştirmek için yeniden `createRouter()` çağır: eskiyi kendisi kapatır. Durdurmak için
  `createRouter()`'ın döndürdüğü `dispose()`'u kullan.

## Nasıl çalışır

Geçerli yönlendiriciyi kapatır (`popstate`, `hashchange` ve `beforeunload` dinleyicilerini kaldırır), onu unutur,
`beforeLeave` denetimlerini ve yüklenmiş sayfa modülleri önbelleğini boşaltır, süren gezinmeyi iptal eder; sinyalleri
`path() === "/"`, boş sorgu ve hash, eşleşme yok, "yavaş gezinme" bayrağı kapalı, bekleyen gezinme yok, açık modal yok ve
adlandırılmış outlet'ler boş olacak şekilde sıfırlar. Sonrasında `route()` `null`'dır ve yeni bir
yönlendirici kurulana dek `navigate()` "call createRouter() first" hatası verir.

Gerçek tarayıcı adresine ya da geçmişine dokunmaz, `setHeadHandler` / `setNavigationWrapper`'ı geri almaz. Bunlara bağlı testlerde yeniden ayarla.

## Örnek

```ts
import { afterEach, test, expect } from "vitest";
import { createRouter, navigate, route, _resetRouter, memoryHistory } from "march/router";

afterEach(_resetRouter);

test("navigates to a user", async () => {
  createRouter({ history: memoryHistory("/"), routes: { "/": { component: () => null }, "/users/:id": { component: () => null } } });
  await navigate("/users/42");
  expect(route()?.params.id).toBe("42");
});
```

## Sık yapılan hatalar

- Üretim kodunda yönlendiriciyi "yeniden başlatmak" için çağırmak: `createRouter()` ya da `dispose()` kullan.
- Testlerde gerçek tarayıcı geçmişini kullanıp `_resetRouter()`'ın onu sıfırlamasını beklemek: orada `memoryHistory()`
  kullan.
