`_resetHead()`, `applyHead`'e yazdıklarını unutturur. Bir test yardımcısıdır: baştaki alt çizgi, genel API'nin parçası
olmadığını belirtir.

## Ne zaman kullanılır

- Taze bir `document` (yeni jsdom ya da happy-dom sayfası) karşısında `applyHead` çağıran testler arasında, bir önceki
  testin kayıtları sonrakine sızmasın diye.
- Uygulama kodunda asla. Etiketleri kaldırmak için head girdilerini değiştir, sıfırlama yapma.

## Nasıl çalışır

`applyHead` iki modül düzeyi kayıt tutar: oluşturduğu ya da devraldığı etiketlerin (anahtara göre) haritası ve özgün
`<html lang>` değeri. `_resetHead()` ikisini de temizler. Belgeye **dokunmaz**: `<head>`'deki öğeler yerinde kalır, bu
yüzden belgeyi ayrıca sen sıfırla (ya da değiştir). Sıfırlamadan sonra `applyHead`, belgedeki bir etiketi hiç görmediği
bir etiket sayar.

## Parametreler

Yok.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { afterEach } from "vitest";
import { _resetHead, applyHead, resolveHead } from "march/seo";

afterEach(() => {
  _resetHead();                       // forget the bookkeeping
  document.head.innerHTML = "";       // and empty the document yourself
  document.documentElement.removeAttribute("lang");
});

// In a test: applyHead(resolveHead([{ title: "Hi" }]), { lang: "en" });
```

## Sık yapılan hatalar

- Belgeyi temizlemeden sıfırlamak: eski etiketler kalır ve sonraki `applyHead` onları statik HTML sayıp devralır.
- Bir uygulamada head'i "yenilemek" için kullanmak: `useHead` / rota head'ini kullan; testte tam sıfırlama için
  `_resetSeo` vardır.
