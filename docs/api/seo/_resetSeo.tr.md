`_resetSeo()` SEO modülünü açılış durumuna döndürür. Bir test yardımcısıdır (alt çizgi bunu söyler): uygulama kodu onu
asla çağırmaz.

## Ne zaman kullanılır

- Bir testin temizliğinde; bir testin `installSeo` seçenekleri, `useHead` kayıtları ve rota head'i sonrakine sızmasın
  diye.
- Uygulamada değil. Bir bileşenin head'ini durdurmak için bileşeni kaldır (ya da `useHead`'in döndürdüğü işlevi çağır).

## Nasıl çalışır

Modülün ortak durumunu temizler: saklanan seçenekleri (`installSeo`), her `useHead` kaydını, geçerli rotanın head'ini
ve yönlendiricinin head işleyicisini kaldırır (`setHeadHandler(null)`). Sonra sürüm sinyalini artırır; birleştirme
etkisi zaten çalışıyorsa yeniden çalışır ve boş bir head yazar. Etkiyi durdurmaz ve `_resetHead()`'i çağırmaz:
`document.head`'e yazılmış etiketler ve `applyHead`'in kayıtları temizlenmez; bir DOM testinde ikisini de çağır ve
belgeyi boşalt.

## Parametreler

Yok.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { afterEach, test, expect } from "vitest";
import { installSeo, useHead, headTags, _resetSeo, _resetHead } from "march/seo";

afterEach(() => {
  _resetSeo();
  _resetHead();
  document.head.innerHTML = "";
});

test("useHead adds a title", () => {
  installSeo({ titleTemplate: "%s · Shop" });
  useHead({ title: "Cart" });
  expect(headTags().find((t) => t.key === "title")).toMatchObject({ text: "Cart · Shop" });
});
```

## Sık yapılan hatalar

- `document.head`'i temizlemesini beklemek: March'ın durumunu sıfırlar, belgeyi değil.
- Uygulama çalışırken ortada çağırmak: rota, bir sonraki gezinmeye kadar head'ini bildirmez.
